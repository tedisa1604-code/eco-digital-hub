import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { handler, requireUser, HttpError } from "@/lib/api";
import { audit } from "@/lib/audit";

type Ctx = { params: Promise<{ type: string }> };
// Prefix values that spreadsheet apps would treat as formulas (CSV injection).
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET = handler<Ctx>(async (_req, { params }) => {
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
  else throw new HttpError(404, "Unknown report");
  await audit(admin.id, "admin.export", "report", type, { rows: rows.length });
  const headers = rows.length ? Object.keys(rows[0]) : ["no_data"];
  const csv = "﻿" + [headers.map(cell).join(","), ...rows.map((r) => headers.map((h) => cell(r[h])).join(","))].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="eco-digital-hub-${type}-${new Date().toISOString().slice(0, 10)}.csv"` } });
});
