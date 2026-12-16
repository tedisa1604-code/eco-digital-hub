import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";
import ExcelJS from "exceljs";
import { alias } from "drizzle-orm/pg-core";

type Ctx = { params: Promise<{ type: string }> };
// Prefix values that spreadsheet apps would treat as formulas (CSV injection).
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET = handler<Ctx>(async (req, { params }) => {
  const admin = await requireUser({ roles: ["admin"] });
  const type = (await params).type;
  let rows: Record<string, unknown>[];
  if (type === "users") rows = await db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.fullName,
    role: schema.users.primaryRole, status: schema.users.status, country: schema.users.country, verified_email: schema.users.emailVerifiedAt,
    created: schema.users.createdAt }).from(schema.users).orderBy(desc(schema.users.createdAt));
  else if (type === "jobs") rows = await db.select({ id: schema.jobs.id, title: schema.jobs.title, status: schema.jobs.status,
    type: schema.jobs.projectType, budget_min: schema.jobs.budgetMin, budget_max: schema.jobs.budgetMax, currency: schema.jobs.currency,
    client: schema.users.email, created: schema.jobs.createdAt }).from(schema.jobs).innerJoin(schema.users, eq(schema.users.id, schema.jobs.clientId)).orderBy(desc(schema.jobs.createdAt));
  else if (type === "proposals") rows = await db.select({ id: schema.proposals.id, job: schema.jobs.title, freelancer: schema.users.email,
    bid: schema.proposals.bidAmount, currency: schema.proposals.currency, status: schema.proposals.status, created: schema.proposals.createdAt })
    .from(schema.proposals).innerJoin(schema.jobs, eq(schema.jobs.id, schema.proposals.jobId)).innerJoin(schema.users, eq(schema.users.id, schema.proposals.freelancerId));
  else if (type === "payments") rows = await db.select({ id: schema.payments.id, amount_paid: schema.payments.amount, currency: schema.payments.currency,
    platform_fee: schema.payments.feeAmount, freelancer_receives: schema.payments.freelancerNet, provider: schema.payments.provider,
    status: schema.payments.status, transaction_ref: schema.payments.payerReference, provider_ref: schema.payments.providerRef,
    confirmed: schema.payments.verifiedAt, refunded: schema.payments.refundedAt, refund_ref: schema.payments.refundReference, created: schema.payments.createdAt })
    .from(schema.payments).orderBy(desc(schema.payments.createdAt));
  else if (type === "contracts") rows = await db.select({ id: schema.contracts.id, title: schema.contracts.title, type: schema.contracts.paymentType,
    amount: schema.contracts.amount, currency: schema.contracts.currency, status: schema.contracts.status, start: schema.contracts.startDate,
    deadline: schema.contracts.deadline, completed: schema.contracts.completedAt, created: schema.contracts.createdAt }).from(schema.contracts).orderBy(desc(schema.contracts.createdAt));
  else if (type === "payouts") {
    const fl = alias(schema.users, "fl");
    rows = await db.select({ id: schema.withdrawals.id, freelancer: fl.email, amount: schema.withdrawals.amount, currency: schema.withdrawals.currency,
      method: schema.withdrawals.method, status: schema.withdrawals.status, payout_ref: schema.withdrawals.payoutReference, note: schema.withdrawals.adminNote,
      requested: schema.withdrawals.createdAt, sent: schema.withdrawals.paidAt }).from(schema.withdrawals).innerJoin(fl, eq(fl.id, schema.withdrawals.freelancerId)).orderBy(desc(schema.withdrawals.createdAt));
  } else if (type === "disputes") rows = await db.select({ id: schema.disputes.id, contract: schema.contracts.title, status: schema.disputes.status,
    reason: schema.disputes.reason, opened: schema.disputes.createdAt }).from(schema.disputes).innerJoin(schema.contracts, eq(schema.contracts.id, schema.disputes.contractId)).orderBy(desc(schema.disputes.createdAt));
  else throw new HttpError(404, "Unknown report");
  const xlsx = new URL(req.url).searchParams.get("format") === "xlsx";
  await audit(admin.id, "admin.export", "report", type, { rows: rows.length, format: xlsx ? "xlsx" : "csv" });
  const name = `eco-digital-hub-${type}-${new Date().toISOString().slice(0, 10)}`;
  if (xlsx) {
    // Excel: real numbers and dates (not text), a frozen bold header row, and a filter on every column.
    const wb = new ExcelJS.Workbook(); wb.creator = "Eco Digital Hub"; wb.created = new Date();
    const ws = wb.addWorksheet(type.slice(0, 31));
    const cols = rows.length ? Object.keys(rows[0]) : ["no_data"];
    ws.columns = cols.map((c) => ({ header: c.replace(/_/g, " "), key: c, width: Math.min(45, Math.max(12, c.length + 4)) }));
    const numeric = (k: string) => /amount|fee|receives|budget|bid|net/.test(k);
    for (const r of rows) ws.addRow(Object.fromEntries(cols.map((c) => {
      const v = r[c];
      if (v == null) return [c, null];
      if (v instanceof Date) return [c, v];
      if (numeric(c) && v !== "" && !Number.isNaN(Number(v))) return [c, Number(v)];
      const sv = String(v); return [c, /^[=+\-@]/.test(sv) ? "'" + sv : sv]; // never let a cell become a formula
    })));
    ws.getRow(1).font = { bold: true }; ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
    cols.forEach((c, i) => { if (numeric(c)) ws.getColumn(i + 1).numFmt = "#,##0.00"; if (/created|confirmed|refunded|requested|sent|opened|completed|verified|start|deadline/.test(c)) ws.getColumn(i + 1).numFmt = "yyyy-mm-dd hh:mm"; });
    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf as ArrayBuffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`, "Cache-Control": "private, no-store" } });
  }
  const headers = rows.length ? Object.keys(rows[0]) : ["no_data"];
  const csv = "﻿" + [headers.map(cell).join(","), ...rows.map((r) => headers.map((h) => cell(r[h])).join(","))].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${name}.csv"` } });
});
