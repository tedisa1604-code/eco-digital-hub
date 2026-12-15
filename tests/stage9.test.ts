/** Phase 1 (audit): payouts, receipts, reports/blocks, moderators, two-factor sign-in, new-device alerts, payment-verified badge. */
import { describe, it, expect, beforeAll } from "vitest";
import { createHmac } from "node:crypto";
import { Agent, pool, registerVerified, run, PW } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let client: U, fl: U, categoryId: number, jobId: string, contractId: string, m1: string, m2: string, pay1: string;

// Same TOTP as the server (RFC 6238), to act as the "authenticator app".
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function totp(secret: string, at = Date.now()) {
  let bits = 0, value = 0; const out: number[] = [];
  for (const c of secret.replace(/\s/g, "")) { value = (value << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, "0");
}

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Phase One Client");
  fl = await registerVerified("freelancer", "Phase One Freelancer");
  await fl.a.put("/api/me/freelancer-profile", { title: "Developer", rateCurrency: "ETB", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [] });
  const j = await client.a.post("/api/jobs", { title: `Phase one job ${run}`, description: "A complete description of the work needed for the phase one test job.",
    categoryId, skills: ["Testing"], projectType: "fixed", budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
  jobId = j.data.job.id;
  const p = await fl.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "I can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 3000, deliveryDays: 10, answers: [] });
  const h = await client.a.post(`/api/proposals/${p.data.proposal.id}/hire`, { paymentType: "milestone", amount: 3000, deadline: "2027-02-21",
    milestones: [{ title: "Design", amount: 1000, dueDate: "2027-01-11" }, { title: "Build", amount: 2000, dueDate: "2027-02-21" }] });
  contractId = h.data.contract.id;
  await fl.a.post(`/api/contracts/${contractId}/respond`, { accept: true });
  const d = await client.a.get(`/api/contracts/${contractId}`);
  m1 = d.data.milestones[0].id; m2 = d.data.milestones[1].id;
  // Two confirmed payments (as the payment provider or an admin's bank check would leave them): 1000 + 3% and 2000 + 3%.
  const ins = async (mid: string, base: number) => (await pool.query(
    `insert into payments (contract_id, milestone_id, payer_id, amount, currency, provider, status, verified_at, fee_percent, fee_amount, freelancer_net)
     values ($1,$2,$3,$4,'ETB','manual','completed',now(),5,$5,$6) returning id`, [contractId, mid, client.id, (base * 1.03).toFixed(2), (base * 0.08).toFixed(2), (base * 0.95).toFixed(2)])).rows[0].id;
  pay1 = await ins(m1, 1000); await ins(m2, 2000);
  await pool.query("update milestones set status='approved' where id=$1", [m1]);
  await pool.query("update milestones set status='funded' where id=$1", [m2]);
});

describe("Payouts", () => {
  it("only approved work is withdrawable; requests are capped, single, and processed by admins with a reference", async () => {
    const bal = async () => (await fl.a.get("/api/me/withdrawals")).data.balances.ETB;
    expect(await bal()).toMatchObject({ available: 950, pending: 1900, inPayout: 0, paidOut: 0 });
    const bank = { method: "bank", bank: "Commercial Bank of Ethiopia", accountName: "Phase One Freelancer", accountNumber: "1000123456789" };
    expect((await fl.a.post("/api/me/withdrawals", { amount: 951, currency: "ETB", destination: bank })).status).toBe(422);
    expect((await fl.a.post("/api/me/withdrawals", { amount: 50, currency: "ETB", destination: bank })).status).toBe(422); // below minimum
    expect((await client.a.post("/api/me/withdrawals", { amount: 500, currency: "ETB", destination: bank })).status).toBe(403);
    const r = await fl.a.post("/api/me/withdrawals", { amount: 500, currency: "ETB", destination: bank });
    expect(r.status).toBe(201);
    expect((await fl.a.post("/api/me/withdrawals", { amount: 100, currency: "ETB", destination: bank })).status).toBe(409); // one open request
    expect(await bal()).toMatchObject({ available: 450, inPayout: 500 });
    const list = (await fl.a.get("/api/me/withdrawals")).data.withdrawals;
    expect(list[0].destination).toBe("Commercial Bank of Ethiopia •••• 6789"); // masked for the freelancer
    expect((await admin.get("/admin/payouts")).data).toContain("1000123456789"); // full details for the admin who sends it
    expect((await fl.a.post(`/api/admin/withdrawals/${r.data.id}`, { action: "paid", reference: "FT123" })).status).toBe(403);
    // Rejected → money back.
    expect((await admin.post(`/api/admin/withdrawals/${r.data.id}`, { action: "rejected", note: "Account name does not match" })).status).toBe(200);
    expect(await bal()).toMatchObject({ available: 950, inPayout: 0 });
    expect((await admin.post(`/api/admin/withdrawals/${r.data.id}`, { action: "paid", reference: "FT1" })).status).toBe(409);
    // Telebirr payout, sent.
    const r2 = await fl.a.post("/api/me/withdrawals", { amount: 950, currency: "ETB", destination: { method: "telebirr", accountName: "Phase One Freelancer", phone: "0911223344" } });
    expect(r2.status).toBe(201);
    expect((await admin.post(`/api/admin/withdrawals/${r2.data.id}`, { action: "paid", reference: "TB-998877" })).status).toBe(200);
    expect(await bal()).toMatchObject({ available: 0, paidOut: 950, pending: 1900 });
    const n = await pool.query("select body from notifications where user_id=$1 and type='withdrawal.paid'", [fl.id]);
    expect(n.rows[0].body).toContain("TB-998877");
    expect((await fl.a.get("/dashboard/payouts")).data).toContain("TB-998877");
  });

  it("receipts are open to the payer, the freelancer and admins only, each seeing their side", async () => {
    const c = await client.a.get(`/receipt/${pay1}`);
    expect(c.status).toBe(200);
    expect(c.data).toContain(`EDH-${pay1.slice(0, 8).toUpperCase()}`);
    expect(c.data).toContain("Total paid"); expect(c.data).not.toContain("Freelancer receives");
    const f = await fl.a.get(`/receipt/${pay1}`);
    expect(f.data).toContain("Freelancer receives"); expect(f.data).toMatch(/ETB\s?950/);
    expect((await admin.get(`/receipt/${pay1}`)).status).toBe(200);
    const stranger = await registerVerified("client", "Receipt Stranger");
    expect((await stranger.a.get(`/receipt/${pay1}`)).status).toBe(404);
    expect((await new Agent().get(`/receipt/${pay1}`)).status).toBe(307);
  });
});

describe("Payment-verified badge and trust page", () => {
  it("shows Payment verified only for clients with a confirmed payment, and explains badges", async () => {
    expect((await new Agent().get(`/jobs/${jobId}`)).data).toContain("Payment verified");
    const other = await registerVerified("client", "Unpaid Client");
    const j = await other.a.post("/api/jobs", { title: `Unpaid job ${run}`, description: "A complete description of the work needed for the unpaid test job.",
      categoryId, skills: ["Testing"], projectType: "fixed", budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
    expect((await new Agent().get(`/jobs/${j.data.job.id}`)).data).toContain("Payment not verified yet");
    const tp = await new Agent().get("/trust");
    expect(tp.status).toBe(200); expect(tp.data).toContain("What our badges mean");
  });
});

describe("Reports, blocking and moderators", () => {
  it("members report jobs, users and messages once; staff decide; the reporter hears back", async () => {
    const r = await fl.a.post("/api/reports", { targetType: "job", targetId: jobId, reason: "scam", details: "Asked me to pay a registration fee" });
    expect(r.status).toBe(201);
    expect((await fl.a.post("/api/reports", { targetType: "job", targetId: jobId, reason: "spam" })).data.duplicate).toBe(true);
    expect((await fl.a.post("/api/reports", { targetType: "user", targetId: fl.id, reason: "spam" })).status).toBe(422);
    expect((await new Agent().post("/api/reports", { targetType: "job", targetId: jobId, reason: "spam" })).status).toBe(401);
    // Moderator: granted by an admin, sees the queue, can't see payments.
    const mod = await registerVerified("client", "Mod Person");
    expect((await admin.post(`/api/admin/users/${mod.id}/role`, { role: "moderator", grant: true })).status).toBe(200);
    const ma = new Agent(); expect((await ma.post("/api/auth/login", { email: mod.email, password: PW })).status).toBe(200);
    const q = await ma.get("/admin/moderation");
    expect(q.status).toBe(200); expect(q.data).toContain("Asked me to pay a registration fee");
    expect((await ma.get("/admin/payments")).status).toBe(307);
    expect((await ma.get("/admin/payouts")).status).toBe(307);
    expect((await ma.get("/api/admin/users")).status).toBe(403);
    expect((await ma.get("/admin/jobs")).status).toBe(200);
    const id = (await pool.query("select id from reports where reporter_id=$1 and target_id=$2", [fl.id, jobId])).rows[0].id;
    expect((await fl.a.post(`/api/moderation/reports/${id}`, { status: "dismissed", note: "nope" })).status).toBe(403);
    expect((await ma.post(`/api/moderation/reports/${id}`, { status: "actioned", note: "Job removed; client warned" })).status).toBe(200);
    expect((await ma.post(`/api/moderation/reports/${id}`, { status: "dismissed", note: "again" })).status).toBe(409);
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='report.reviewed'", [fl.id])).rows[0].n).toBe(1);
    expect((await pool.query("select count(*)::int n from audit_logs where action='report.actioned' and entity_id=$1", [id])).rows[0].n).toBe(1);
  });

  it("blocking stops messages both ways until unblocked; message reports need you in the conversation", async () => {
    const conv = await client.a.post("/api/conversations", { freelancerId: fl.id, body: "Hello, quick question about the job." });
    expect(conv.status).toBe(201);
    const cid = conv.data.conversation.id;
    const send = (a: Agent, body: string) => { const f = new FormData(); f.set("body", body); return a.req("POST", `/api/conversations/${cid}/messages`, f); };
    expect((await send(fl.a, "Hi!")).status).toBe(201);
    const msgId = (await pool.query("select id from messages where conversation_id=$1 and sender_id=$2", [cid, client.id])).rows[0].id;
    const outsider = await registerVerified("freelancer", "Outsider Person");
    expect((await outsider.a.post("/api/reports", { targetType: "message", targetId: msgId, reason: "harassment" })).status).toBe(404);
    expect((await fl.a.post("/api/reports", { targetType: "message", targetId: msgId, reason: "harassment" })).status).toBe(201);
    expect((await fl.a.post("/api/blocks", { userId: client.id })).status).toBe(200);
    expect((await send(client.a, "Are you there?")).status).toBe(403);
    expect((await send(fl.a, "bye")).status).toBe(403);
    expect((await client.a.post("/api/conversations", { freelancerId: fl.id, body: "New thread attempt" })).status).toBe(403);
    expect((await fl.a.get(`/dashboard/messages/${cid}`)).data).toContain("You blocked this person");
    const adminId = (await pool.query("select id from users where lower(email)=lower($1)", [process.env.ADMIN_EMAIL])).rows[0].id;
    expect((await fl.a.post("/api/blocks", { userId: adminId })).status).toBe(409); // staff can't be blocked
    expect((await fl.a.req("DELETE", "/api/blocks", { userId: client.id })).status).toBe(200);
    expect((await send(client.a, "Back again")).status).toBe(201);
  });
});

describe("Two-factor sign-in and new-device alerts", () => {
  it("sets up with an authenticator code, then requires a code (or a single-use recovery code) to sign in", async () => {
    const u = await registerVerified("freelancer", "Two Factor User");
    const s = await u.a.post("/api/me/2fa", { action: "setup" });
    expect(s.status).toBe(200); expect(s.data.qr).toMatch(/^data:image\/png;base64,/);
    const secret = s.data.secret.replace(/\s/g, "");
    expect((await u.a.post("/api/me/2fa", { action: "enable", code: "000000" })).status).toBe(422);
    const en = await u.a.post("/api/me/2fa", { action: "enable", code: totp(secret) });
    expect(en.status).toBe(200); expect(en.data.recoveryCodes).toHaveLength(10);
    const stored = (await pool.query("select totp_secret, totp_recovery from users where id=$1", [u.id])).rows[0];
    expect(stored.totp_secret).toMatch(/^v1\./); expect(stored.totp_secret).not.toContain(secret); // encrypted at rest
    expect(JSON.stringify(stored.totp_recovery)).not.toContain(en.data.recoveryCodes[0]);   // hashed

    const b = new Agent();
    const step1 = await b.post("/api/auth/login", { email: u.email, password: PW });
    expect(step1.status).toBe(200); expect(step1.data.twoFactor).toBe(true);
    expect((await b.get("/api/auth/me")).data.user).toBeNull(); // no session yet
    expect((await b.post("/api/auth/login/2fa", { ticket: step1.data.ticket, code: "123456" })).status).toBe(401);
    expect((await b.post("/api/auth/login/2fa", { ticket: step1.data.ticket + "x", code: totp(secret) })).status).toBe(401);
    expect((await b.post("/api/auth/login/2fa", { ticket: step1.data.ticket, code: totp(secret) })).status).toBe(200);
    expect((await b.get("/api/auth/me")).data.user.id).toBe(u.id);
    // Recovery code: works once.
    const c = new Agent(); const t1 = (await c.post("/api/auth/login", { email: u.email, password: PW })).data.ticket;
    expect((await c.post("/api/auth/login/2fa", { ticket: t1, code: en.data.recoveryCodes[0] })).status).toBe(200);
    const d = new Agent(); const t2 = (await d.post("/api/auth/login", { email: u.email, password: PW })).data.ticket;
    expect((await d.post("/api/auth/login/2fa", { ticket: t2, code: en.data.recoveryCodes[0] })).status).toBe(401);
    // Turning off needs password and a current code.
    expect((await u.a.post("/api/me/2fa", { action: "disable", password: "wrong-password", code: totp(secret) })).status).toBe(422);
    expect((await u.a.post("/api/me/2fa", { action: "disable", password: PW, code: totp(secret) })).status).toBe(200);
    expect((await new Agent().post("/api/auth/login", { email: u.email, password: PW })).data.twoFactor).toBeUndefined();
  });

  it("alerts the owner when an account signs in from a new browser, not on repeat sign-ins", async () => {
    const u = await registerVerified("client", "Device Owner"); // first device: no alert
    const alerts = async () => (await pool.query("select count(*)::int n from notifications where user_id=$1 and type='security.new_device'", [u.id])).rows[0].n;
    const login = async (ua: string) => { const a = new Agent(); a.ua = ua; expect((await a.post("/api/auth/login", { email: u.email, password: PW })).status).toBe(200); };
    await login("Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36");
    const base = await alerts();
    await login("Mozilla/5.0 (Windows NT 10.0) Chrome/121.0 Safari/537.36"); // same browser, new version → no alert
    expect(await alerts()).toBe(base);
    await login("Mozilla/5.0 (Linux; Android 14) Firefox/125.0");
    expect(await alerts()).toBe(base + 1);
    const body = (await pool.query("select body from notifications where user_id=$1 and type='security.new_device' order by created_at desc limit 1", [u.id])).rows[0].body;
    expect(body).toContain("Firefox on Android");
  });
});
