/**
 * Stage 3: Contact form, Pricing page, Ethiopian calendar dates, and Chapa payments.
 * Payments run against a fake Chapa API on port 3199 (start the app with CHAPA_API_BASE=http://localhost:3199/v1,
 * CHAPA_SECRET_KEY=CHASECK_TEST-fake and CHAPA_WEBHOOK_SECRET=whsec-test). No real money or real Chapa account is involved.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer, type Server } from "node:http";
import { createHmac } from "node:crypto";
import { Agent, BASE, PNG, pool, registerVerified, run } from "./helpers";
import am from "../locales/am.json";
import ti from "../locales/ti.json";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let client: U, fl: U, categoryId: number;

// ---- fake Chapa ----
const chapa: { verify: Record<string, { status: string; amount: string; currency: string }>; inits: any[] } = { verify: {}, inits: [] };
let server: Server;
const PAYMENTS_ON = process.env.TEST_CHAPA === "1";

beforeAll(async () => {
  server = createServer((req, res) => {
    let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
      res.setHeader("Content-Type", "application/json");
      if (req.headers.authorization !== "Bearer CHASECK_TEST-fake") { res.statusCode = 401; return res.end(JSON.stringify({ message: "Invalid API Key" })); }
      if (req.url === "/v1/transaction/initialize") {
        const b = JSON.parse(raw); chapa.inits.push(b);
        return res.end(JSON.stringify({ status: "success", data: { checkout_url: `https://checkout.chapa.co/checkout/payment/${b.tx_ref}` } }));
      }
      const m = req.url?.match(/^\/v1\/transaction\/verify\/(.+)$/);
      if (m) { const v = chapa.verify[decodeURIComponent(m[1])]; return res.end(JSON.stringify({ status: "success", data: v ? { ...v, tx_ref: m[1], reference: `APfake${m[1].slice(-6)}` } : { status: "pending" } })); }
      res.statusCode = 404; res.end("{}");
    });
  }).listen(3199);
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Paying Client");
  fl = await registerVerified("freelancer", "Paid Freelancer");
  expect((await fl.a.put("/api/me/freelancer-profile", { title: "Developer", rateCurrency: "ETB", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [] })).status).toBe(200);
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function activeMilestoneContract() {
  const j = await client.a.post("/api/jobs", { title: `Payment job ${run}`, description: "A complete description of the work needed for this payment test job.",
    categoryId, skills: ["Testing"], projectType: "fixed", budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
  const p = await fl.a.post(`/api/jobs/${j.data.job.id}/proposals`, { coverLetter: "I can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 3000, deliveryDays: 10, answers: [] });
  const h = await client.a.post(`/api/proposals/${p.data.proposal.id}/hire`, { paymentType: "milestone", amount: 3000, deadline: "2026-12-21",
    milestones: [{ title: "Design", amount: 1000, dueDate: "2026-09-11" }, { title: "Build", amount: 2000, dueDate: "2026-12-21" }] });
  expect(h.status).toBe(201);
  const id = h.data.contract.id as string;
  expect((await fl.a.post(`/api/contracts/${id}/respond`, { accept: true })).status).toBe(200);
  const d = await client.a.get(`/api/contracts/${id}`);
  return { id, m1: d.data.milestones[0].id as string, m2: d.data.milestones[1].id as string };
}

describe("Contact page", () => {
  it("renders in all three languages and is linked from the footer", async () => {
    for (const [l, title] of [["en", "Contact us"], ["am", am.contactPage.title], ["ti", ti.contactPage.title]] as const) {
      const a = new Agent(); a.lang = l;
      const r = await a.get("/contact");
      expect(r.status).toBe(200); expect(r.data).toContain(title);
      expect((await a.get("/")).data).toContain('href="/contact"');
    }
  });
  it("visitors can send a message; it is stored with their language and admins are notified", async () => {
    const a = new Agent(); a.lang = "am";
    const subject = `Partnership question ${run}`;
    const r = await a.post("/api/contact", { name: "Visitor Name", email: "Visitor@Example.com", subject, body: "We would like to talk about a partnership with your platform." });
    expect(r.status).toBe(201);
    const { rows } = await pool.query("select email, language, status, user_id from contact_messages where subject=$1", [subject]);
    expect(rows[0]).toMatchObject({ email: "visitor@example.com", language: "am", status: "open", user_id: null });
    const page = await admin.get("/admin/support");
    expect(page.data).toContain(subject);
    const n = await pool.query("select count(*)::int n from notifications where type='contact.new' and title like $1", [`%${subject}%`]);
    expect(n.rows[0].n).toBeGreaterThan(0);
  });
  it("rejects bots (honeypot) and bad input with translated messages", async () => {
    const a = new Agent(); a.lang = "ti";
    expect((await a.post("/api/contact", { name: "Bot", email: "bot@example.com", subject: "Hello there", body: "Buy cheap things now please", website: "http://spam" })).status).toBe(422);
    const bad = await a.post("/api/contact", { name: "X", email: "nope", subject: "Hi", body: "short" });
    expect(bad.status).toBe(422);
    expect(bad.data.details.email).toContain(ti.validation.email);
  });
  it("only admins can change a message's status", async () => {
    const { rows } = await pool.query("select id from contact_messages order by created_at desc limit 1");
    expect((await client.a.patch(`/api/admin/contact/${rows[0].id}`, { status: "resolved" })).status).toBe(403);
    expect((await admin.patch(`/api/admin/contact/${rows[0].id}`, { status: "resolved" })).status).toBe(200);
  });
  it("rate-limits repeated messages from one address", async () => {
    const a = new Agent(); let last = 0;
    for (let i = 0; i < 6; i++) last = (await a.post("/api/contact", { name: "Repeat Sender", email: "r@example.com", subject: `Repeat ${i}`, body: "Repeated message body text here." })).status;
    expect(last).toBe(429);
  });
});

describe("Pricing page", () => {
  it("shows the fees the admin has set, in each language", async () => {
    const fees = await pool.query("select coalesce(sum(percent),0)::float s from platform_fees where is_active and applies_to='freelancer'");
    for (const l of ["en", "am", "ti"]) {
      const a = new Agent(); a.lang = l;
      const r = await a.get("/pricing");
      expect(r.status).toBe(200);
      if (fees.rows[0].s > 0) expect(r.data).toContain(`${fees.rows[0].s}%`);
    }
    expect((await new Agent().get("/")).data).toContain('href="/pricing"');
  });
});

describe("Ethiopian calendar", () => {
  it("shows contract dates in the Ethiopian calendar for Amharic and Tigrinya, Gregorian for English", async () => {
    const { id } = await activeMilestoneContract();
    await client.a.patch("/api/me/language", { language: "am" });
    let r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("መስከረም 1፣ 2019 ዓ.ም."); // 11 Sept 2026 = Ethiopian New Year 2019
    expect(r.data).toContain("ታኅሣሥ 12፣ 2019 ዓ.ም."); // 21 Dec 2026
    await client.a.patch("/api/me/language", { language: "ti" });
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("ታሕሳስ 12፣ 2019 ዓ.ም.");
    expect((await client.a.patch("/api/me/language", { language: "om" })).status).toBe(200);
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("1 Fulbaana 2019"); // Oromo: Ethiopian calendar with Oromo month names
    expect(r.data).toContain("12 Muddee 2019");
    expect((await pool.query("select preferred_language from users where id=$1", [client.id])).rows[0].preferred_language).toBe("om");
    expect((await client.a.patch("/api/me/language", { language: "aa" })).status).toBe(200);
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("1 Maskaram 2019"); // Afar: Ethiopian calendar with Afar month names
    expect(r.data).toContain("This Afar translation is a first draft"); // Beta notice on dashboard pages
    expect((await client.a.patch("/api/me/language", { language: "ar" })).status).toBe(200);
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("21 ديسمبر 2026"); // Arabic: Gregorian calendar, Latin digits
    expect(r.data).toMatch(/<html[^>]*dir="rtl"/);
    expect((await client.a.patch("/api/me/language", { language: "so" })).status).toBe(200);
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("Diseembar 21, 2026"); // Somali: Gregorian calendar
    expect(r.data).toMatch(/<html[^>]*dir="ltr"/);
    await client.a.patch("/api/me/language", { language: "en" });
    r = await client.a.get(`/dashboard/contracts/${id}`);
    expect(r.data).toContain("21 December 2026");
  });
});

/** What the client is charged for a work amount: the work plus the active client service fee. */
async function withClientFee(base: number) {
  const pct = (await pool.query("select coalesce(sum(percent),0)::float s from platform_fees where is_active and applies_to='client'")).rows[0].s as number;
  return (Math.round(base * 100 + Math.round(base * pct)) / 100).toFixed(2);
}

describe.runIf(PAYMENTS_ON)("Chapa payments (fake Chapa API)", () => {
  let c: Awaited<ReturnType<typeof activeMilestoneContract>>; let tx1 = ""; let t1 = ""; let t2 = "";
  beforeAll(async () => { c = await activeMilestoneContract(); t1 = await withClientFee(1000); t2 = await withClientFee(2000); });

  it("only the contract's client can start a checkout, for an unpaid item", async () => {
    expect((await fl.a.post(`/api/contracts/${c.id}/payments`, { milestoneId: c.m1 })).status).toBe(403);
    const other = await registerVerified("client", "Other Client");
    expect((await other.a.post(`/api/contracts/${c.id}/payments`, { milestoneId: c.m1 })).status).toBe(404);
    const r = await client.a.post(`/api/contracts/${c.id}/payments`, { milestoneId: c.m1 });
    expect(r.status).toBe(201);
    expect(r.data.checkoutUrl).toMatch(/^https:\/\/checkout\.chapa\.co\//);
    tx1 = r.data.txRef;
    const init = chapa.inits.at(-1);
    expect(init).toMatchObject({ amount: t1, currency: "ETB", tx_ref: tx1 });
    expect(init.return_url).toContain(`/dashboard/contracts/${c.id}?payment=${tx1}`);
  });
  it("does not mark anything paid while Chapa says pending, or when the amount doesn't match", async () => {
    let page = await client.a.get(`/dashboard/contracts/${c.id}?payment=${tx1}`);
    expect(page.data).toContain("Chapa"); // pending message
    let st = await pool.query("select status from payments where provider_ref=$1", [tx1]);
    expect(st.rows[0].status).toBe("pending");
    chapa.verify[tx1] = { status: "success", amount: "10.00", currency: "ETB" }; // tampered amount
    await client.a.get(`/dashboard/contracts/${c.id}?payment=${tx1}`);
    st = await pool.query("select status from payments where provider_ref=$1", [tx1]);
    expect(st.rows[0].status).toBe("pending");
    expect((await pool.query("select status from milestones where id=$1", [c.m1])).rows[0].status).toBe("pending");
  });
  it("marks the milestone funded once Chapa confirms the exact amount, once only", async () => {
    chapa.verify[tx1] = { status: "success", amount: t1, currency: "ETB" };
    const page = await client.a.get(`/dashboard/contracts/${c.id}?payment=${tx1}`);
    expect(page.status).toBe(200);
    expect((await pool.query("select status, verified_at from payments where provider_ref=$1", [tx1])).rows[0].status).toBe("completed");
    expect((await pool.query("select status from milestones where id=$1", [c.m1])).rows[0].status).toBe("funded");
    await client.a.get(`/dashboard/contracts/${c.id}?payment=${tx1}`); // repeat: no duplicates
    expect((await pool.query("select count(*)::int n from payment_transactions t join payments p on p.id=t.payment_id where p.provider_ref=$1", [tx1])).rows[0].n).toBe(1);
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='payment.received'", [fl.id])).rows[0].n).toBe(1);
    expect((await client.a.post(`/api/contracts/${c.id}/payments`, { milestoneId: c.m1 })).status).toBe(409); // already paid
    const list = await fl.a.get(`/api/contracts/${c.id}/payments`);
    expect(list.data.items).toHaveLength(1);
  });
  it("rejects webhooks with a bad signature and confirms via Chapa on a valid one", async () => {
    const r = await client.a.post(`/api/contracts/${c.id}/payments`, { milestoneId: c.m2 });
    const tx2 = r.data.txRef as string;
    chapa.verify[tx2] = { status: "success", amount: t2, currency: "ETB" };
    const body = JSON.stringify({ event: "charge.success", tx_ref: tx2, status: "success", amount: t2, currency: "ETB" });
    const bad = await fetch(`${BASE}/api/webhooks/chapa`, { method: "POST", headers: { "Content-Type": "application/json", "x-chapa-signature": "deadbeef" }, body });
    expect(bad.status).toBe(401);
    expect((await pool.query("select status from payments where provider_ref=$1", [tx2])).rows[0].status).toBe("pending");
    const sig = createHmac("sha256", "whsec-test").update(body).digest("hex");
    const ok = await fetch(`${BASE}/api/webhooks/chapa`, { method: "POST", headers: { "Content-Type": "application/json", "x-chapa-signature": sig }, body });
    expect(ok.status).toBe(200);
    expect((await pool.query("select status from payments where provider_ref=$1", [tx2])).rows[0].status).toBe("completed");
    expect((await pool.query("select status from milestones where id=$1", [c.m2])).rows[0].status).toBe("funded");
  });
  it("a payment the webhook reports as successful is still checked with Chapa", async () => {
    const fake = "edh-doesnotexist1";
    const body = JSON.stringify({ event: "charge.success", tx_ref: fake, status: "success" });
    const sig = createHmac("sha256", "whsec-test").update(body).digest("hex");
    const res = await fetch(`${BASE}/api/webhooks/chapa`, { method: "POST", headers: { "Content-Type": "application/json", "x-chapa-signature": sig }, body });
    expect((await res.json()).result).toBe("unknown");
  });
  it("a funded milestone stays funded when the client asks for a revision", async () => {
    const f = new FormData(); f.append("message", "Design delivered for review"); f.append("milestoneId", c.m1);
    expect((await fl.a.req("POST", `/api/contracts/${c.id}/submissions`, f)).status).toBe(201);
    const s = await pool.query("select id from work_submissions where milestone_id=$1", [c.m1]);
    expect((await client.a.post(`/api/contracts/${c.id}/submissions/${s.rows[0].id}`, { approve: false, feedback: "Please change the colours" })).status).toBe(200);
    expect((await pool.query("select status from milestones where id=$1", [c.m1])).rows[0].status).toBe("funded");
  });
});

describe("Manual payments: bank / telebirr transfer with receipt, checked by an admin", () => {
  let c: Awaited<ReturnType<typeof activeMilestoneContract>>; let accId = 0; let usdAcc = 0; let first = ""; let second = "";
  const receipt = (name = "receipt.png") => new File([PNG], name, { type: "image/png" });
  const submit = (u: U, body: Record<string, string>, file: File = receipt()) => {
    const f = new FormData(); for (const [k, v] of Object.entries(body)) f.append(k, v); f.append("file", file);
    return u.a.req("POST", `/api/contracts/${c.id}/payments/manual`, f);
  };
  beforeAll(async () => { c = await activeMilestoneContract(); });

  it("only admins can add receiving accounts; logos are served publicly", async () => {
    const f = () => { const x = new FormData(); x.append("provider", "telebirr"); x.append("kind", "wallet"); x.append("accountName", "Eco Digital Hub PLC");
      x.append("accountNumber", "0911000000"); x.append("currency", "ETB"); x.append("sortOrder", "1"); x.append("logo", receipt("telebirr.png")); return x; };
    expect((await client.a.req("POST", "/api/admin/payment-accounts", f())).status).toBe(403);
    const bad = f(); bad.set("accountNumber", "<script>"); expect((await admin.req("POST", "/api/admin/payment-accounts", bad)).status).toBe(422);
    const r = await admin.req("POST", "/api/admin/payment-accounts", f()); expect(r.status).toBe(201); accId = r.data.id;
    const logo = await fetch(`${BASE}/api/payment-accounts/${accId}/logo`); expect(logo.status).toBe(200); expect(logo.headers.get("content-type")).toBe("image/png");
    const u = new FormData(); u.append("provider", "Commercial Bank of Ethiopia"); u.append("kind", "bank"); u.append("accountName", "Eco Digital Hub PLC"); u.append("accountNumber", "1000123456789"); u.append("currency", "USD");
    usdAcc = (await admin.req("POST", "/api/admin/payment-accounts", u)).data.id;
  });
  it("shows the client the accounts in the contract's currency, with the transfer form", async () => {
    const page = await client.a.get(`/dashboard/contracts/${c.id}`);
    expect(page.data).toContain("0911000000");
    expect(page.data).not.toContain("1000123456789"); // USD account isn't offered for an ETB contract
    expect((await fl.a.get(`/dashboard/contracts/${c.id}`)).data).not.toContain('name="reference"');
  });
  it("validates the submission", async () => {
    expect((await submit(fl, { milestoneId: c.m1, accountId: String(accId), reference: "FT123456" })).status).toBe(403);
    expect((await submit(client, { milestoneId: c.m1, accountId: String(usdAcc), reference: "FT123456" })).status).toBe(422);
    expect((await submit(client, { milestoneId: c.m1, accountId: String(accId), reference: "<>" })).status).toBe(422);
    expect((await submit(client, { milestoneId: c.m1, accountId: String(accId), reference: "FT123456" }, new File([Buffer.from("PK\x03\x04zipzip")], "a.zip"))).status).toBe(415);
  });
  it("records the receipt as waiting; nothing counts as paid yet; it can't be paid twice meanwhile", async () => {
    const r = await submit(client, { milestoneId: c.m1, accountId: String(accId), reference: "ft-9988776655" });
    expect(r.status).toBe(201); first = r.data.id;
    const row = (await pool.query("select status, payer_reference, provider from payments where id=$1", [first])).rows[0];
    expect(row).toMatchObject({ status: "pending", payer_reference: "FT-9988776655", provider: "manual" });
    expect((await pool.query("select status from milestones where id=$1", [c.m1])).rows[0].status).toBe("pending");
    expect((await submit(client, { milestoneId: c.m1, accountId: String(accId), reference: "FT-OTHER-1" })).status).toBe(409);
    expect((await submit(client, { milestoneId: c.m2, accountId: String(accId), reference: "FT-9988776655" })).status).toBe(409); // same receipt reused
    expect((await pool.query("select count(*)::int n from notifications where type='payment.review'")).rows[0].n).toBeGreaterThan(0);
    if (process.env.TEST_STORAGE_DB === "1") expect((await pool.query("select count(*)::int n from stored_files where key like 'payment-proofs/%'")).rows[0].n).toBeGreaterThan(0);
  });
  it("keeps the receipt private to the client and admins", async () => {
    expect((await client.a.get(`/api/payments/${first}/proof`)).status).toBe(200);
    expect((await admin.get(`/api/payments/${first}/proof`)).status).toBe(200);
    expect((await fl.a.get(`/api/payments/${first}/proof`)).status).toBe(404);
    expect((await admin.get("/admin/payments")).data).toContain("FT-9988776655");
  });
  it("admin can reject with a reason; the client is told and can submit again", async () => {
    expect((await client.a.post(`/api/admin/payments/${first}/review`, { approve: true })).status).toBe(403);
    expect((await admin.post(`/api/admin/payments/${first}/review`, { approve: false })).status).toBe(422);
    expect((await admin.post(`/api/admin/payments/${first}/review`, { approve: false, note: "No transfer with this number arrived." })).status).toBe(200);
    expect((await pool.query("select status, review_note from payments where id=$1", [first])).rows[0].status).toBe("failed");
    expect((await client.a.get(`/dashboard/contracts/${c.id}`)).data).toContain("No transfer with this number arrived.");
    const r = await submit(client, { milestoneId: c.m1, accountId: String(accId), reference: "FT-1122334455" });
    expect(r.status).toBe(201); second = r.data.id;
  });
  it("admin approval funds the milestone once and tells both sides", async () => {
    expect((await admin.post(`/api/admin/payments/${second}/review`, { approve: true })).status).toBe(200);
    expect((await pool.query("select status, reviewed_by from payments where id=$1", [second])).rows[0].status).toBe("completed");
    expect((await pool.query("select status from milestones where id=$1", [c.m1])).rows[0].status).toBe("funded");
    expect((await admin.post(`/api/admin/payments/${second}/review`, { approve: true })).status).toBe(409);
    expect((await pool.query("select count(*)::int n from payment_transactions where payment_id=$1", [second])).rows[0].n).toBe(1);
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='payment.received'", [fl.id])).rows[0].n).toBeGreaterThan(0);
    expect((await fl.a.get(`/dashboard/contracts/${c.id}`)).data).toContain("telebirr");
  });
  it("hidden accounts are no longer offered", async () => {
    const f = new FormData(); f.append("isActive", "false");
    expect((await admin.req("PATCH", `/api/admin/payment-accounts/${accId}`, f)).status).toBe(200);
    expect((await submit(client, { milestoneId: c.m2, accountId: String(accId), reference: "FT-5566778899" })).status).toBe(422);
    const on = new FormData(); on.append("isActive", "true"); await admin.req("PATCH", `/api/admin/payment-accounts/${accId}`, on);
  });
});
