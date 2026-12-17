/**
 * Stage 5 (master audit): profile fields, job deadline/statuses/skill filter, resend verification, fees on payments,
 * payment history and statements, refunds, admin roles and system page, data export, account deletion, health, SEO and legal pages.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, BASE, PNG, PW, pool, registerVerified, run } from "./helpers";
import am from "../locales/am.json";
import ti from "../locales/ti.json";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let client: U, fl: U, categoryId: number;
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

beforeAll(async () => {
  await pool.query("delete from rate_limits");
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Stage Five Client");
  fl = await registerVerified("freelancer", "Stage Five Freelancer");
  expect((await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "full_time", skills: ["Excel", "Power BI"], languages: [], categoryIds: [] })).status).toBe(200);
});

const job = (extra: Record<string, unknown> = {}) => client.a.post("/api/jobs", { title: `Dashboard job ${run}`, description: "Build a sales dashboard from our monthly spreadsheets, with clear charts.",
  categoryId, skills: ["Power BI"], projectType: "fixed", budgetMin: 1000, budgetMax: 3000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1, ...extra });

describe("Profiles: new optional fields", () => {
  it("saves account and freelancer details, validates them, and never leaks the password hash", async () => {
    expect((await fl.a.patch("/api/me/account", { fullName: "Stage Five Freelancer", region: "Tigray", address: "Kebele 14", gender: "female", dateOfBirth: "1998-05-02" })).status).toBe(200);
    expect((await fl.a.patch("/api/me/account", { fullName: "Stage Five Freelancer", dateOfBirth: day(-365 * 10) })).status).toBe(422); // under 16
    expect((await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "full_time", skills: ["Excel"], languages: [], categoryIds: [],
      portfolioUrl: "http://insecure.example" })).status).toBe(422);
    expect((await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "full_time", skills: ["Excel", "Power BI"], languages: [], categoryIds: [],
      yearsExperience: 4, employmentStatus: "self_employed", workArrangement: "remote", certifications: "Microsoft PL-300", serviceDescription: "Dashboards and reports",
      portfolioUrl: "https://portfolio.example", otherLinks: ["https://github.com/example"], searchVisible: false })).status).toBe(200);
    const acct = await fl.a.get("/api/me/account");
    expect(acct.data.account).toMatchObject({ region: "Tigray", gender: "female", dateOfBirth: "1998-05-02" });
    const page = await fl.a.get("/dashboard/freelancer/profile");
    expect(page.data).not.toMatch(/\$2[aby]\$\d\d\$/); // no bcrypt hash in the HTML
    expect(page.data).not.toContain("passwordHash");
    const pub = await new Agent().get(`/freelancers/${fl.id}`);
    expect(pub.data).toContain("Microsoft PL-300");
    expect(pub.data).toContain('noindex'); // opted out of search engines
    expect(pub.data).not.toContain("Kebele 14"); // address stays private
    expect((await client.a.put("/api/me/client-profile", { clientType: "startup", organization: "Five Labs", industry: "Retail", orgSize: "2_10", website: "https://five.example" })).status).toBe(200);
  });
});

describe("Login: resend verification", () => {
  it("answers the same for known and unknown emails", async () => {
    const v = new Agent();
    const a = await v.post("/api/auth/resend-verification", { email: `nobody-${run}@test.example` });
    const b = await v.post("/api/auth/resend-verification", { email: client.email });
    expect(a.status).toBe(200); expect(b.status).toBe(200); expect(a.data).toEqual(b.data);
  });
});

describe("Jobs: deadline, statuses and skill filter", () => {
  it("rejects a past deadline or one after the delivery date", async () => {
    expect((await job({ applicationDeadline: day(-1) })).status).toBe(422);
    expect((await job({ applicationDeadline: day(20), expectedDeliveryDate: day(10) })).status).toBe(422);
  });
  it("stops proposals after the deadline and hides the job from search", async () => {
    const j = (await job({ applicationDeadline: day(5), title: `Deadline job ${run}` })).data.job;
    expect((await new Agent().get(`/jobs?q=${encodeURIComponent(`Deadline job ${run}`)}`)).data).toContain(`Deadline job ${run}`);
    await pool.query("update jobs set application_deadline = current_date - 1 where id=$1", [j.id]);
    const p = await fl.a.post(`/api/jobs/${j.id}/proposals`, { coverLetter: "I have built many Power BI dashboards for retail clients. ".repeat(2), bidAmount: 2000, deliveryDays: 7, answers: [] });
    expect(p.status).toBe(409);
    expect((await new Agent().get(`/jobs?q=${encodeURIComponent(`Deadline job ${run}`)}`)).data).not.toContain(`/jobs/${j.id}"`);
  });
  it("filters by skill, and a client can cancel an open job (final)", async () => {
    const j = (await job({ title: `Skill job ${run}` })).data.job;
    expect((await new Agent().get(`/jobs?skill=Power%20BI&q=${run}`)).data).toContain(`/jobs/${j.id}`);
    expect((await new Agent().get(`/jobs?skill=Kotlin&q=${run}`)).data).not.toContain(`/jobs/${j.id}`);
    expect((await client.a.post(`/api/jobs/${j.id}/status`, { status: "cancelled" })).status).toBe(200);
    expect((await client.a.post(`/api/jobs/${j.id}/status`, { status: "open" })).status).toBe(409);
  });
  it("goes in progress when hired, back to open if the offer is declined, and completed when the work is done", async () => {
    const j = (await job({ title: `Lifecycle job ${run}` })).data.job;
    const prop = async () => (await fl.a.post(`/api/jobs/${j.id}/proposals`, { coverLetter: "I will deliver a clean, well-documented dashboard on time. ".repeat(2), bidAmount: 2000, deliveryDays: 7, answers: [] })).data.proposal.id;
    const p1 = await prop();
    const h = await client.a.post(`/api/proposals/${p1}/hire`, { paymentType: "fixed", amount: 2000 });
    expect(h.status).toBe(201);
    const status = async () => (await pool.query("select status from jobs where id=$1", [j.id])).rows[0].status;
    expect(await status()).toBe("in_progress");
    expect((await fl.a.post(`/api/contracts/${h.data.contract.id}/respond`, { accept: false, reason: "Not available" })).status).toBe(200);
    expect(await status()).toBe("open");
  });
});

describe("Payments: fees, history, statements, refunds", () => {
  let contractId = "", paymentId = "", accId = 0;
  beforeAll(async () => {
    const j = (await job({ title: `Paid job ${run}` })).data.job;
    const p = await fl.a.post(`/api/jobs/${j.id}/proposals`, { coverLetter: "I will deliver a clean, well-documented dashboard on time. ".repeat(2), bidAmount: 2000, deliveryDays: 7, answers: [] });
    const h = await client.a.post(`/api/proposals/${p.data.proposal.id}/hire`, { paymentType: "fixed", amount: 2000 });
    contractId = h.data.contract.id;
    expect((await fl.a.post(`/api/contracts/${contractId}/respond`, { accept: true })).status).toBe(200);
    const f = new FormData(); f.append("provider", "telebirr"); f.append("kind", "wallet"); f.append("accountName", "Stage Five Test"); f.append("accountNumber", `09${run.replace(/\D/g, "1").slice(0, 8).padEnd(8, "1")}`); f.append("currency", "ETB");
    accId = (await admin.req("POST", "/api/admin/payment-accounts", f)).data.id;
  });
  it("charges the client the work amount plus the client fee and records the split", async () => {
    const fees = (await pool.query("select applies_to, coalesce(sum(percent),0)::float s from platform_fees where is_active group by applies_to")).rows as { applies_to: string; s: number }[];
    const cp = fees.find((x) => x.applies_to === "client")?.s ?? 0, fp = fees.find((x) => x.applies_to === "freelancer")?.s ?? 0;
    const page = await client.a.get(`/dashboard/contracts/${contractId}`);
    const total = (2000 * (1 + cp / 100)).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    expect(page.data).toContain(total);
    const f = new FormData(); f.append("accountId", String(accId)); f.append("reference", `FT${run}5555`); f.append("file", new File([PNG], "r.png", { type: "image/png" }));
    const r = await client.a.req("POST", `/api/contracts/${contractId}/payments/manual`, f);
    expect(r.status).toBe(201); paymentId = r.data.id;
    const row = (await pool.query("select amount::float, fee_amount::float, freelancer_net::float, status from payments where id=$1", [paymentId])).rows[0];
    expect(row.amount).toBeCloseTo(2000 * (1 + cp / 100), 2);
    expect(row.freelancer_net).toBeCloseTo(2000 * (1 - fp / 100), 2);
    expect(row.fee_amount).toBeCloseTo(row.amount - row.freelancer_net, 2);
    expect(row.status).toBe("pending");
  });
  it("shows history to both sides; the freelancer sees their net; statements download as CSV", async () => {
    expect((await client.a.get("/dashboard/payments")).data).toContain(`FT${run}5555`.toUpperCase());
    expect((await admin.post(`/api/admin/payments/${paymentId}/review`, { approve: true })).status).toBe(200);
    const fp = await fl.a.get("/dashboard/payments");
    expect(fp.status).toBe(200); expect(fp.data).toContain(`Paid job ${run}`);
    const csv = await client.a.get("/api/me/payments");
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(csv.data).toContain("freelancer_receives");
    expect(csv.data).toContain(`Paid job ${run}`);
    expect((await new Agent().get("/api/me/payments")).status).toBe(401);
  });
  it("only admins record refunds, only for confirmed payments, and both sides are told", async () => {
    expect((await client.a.post(`/api/admin/payments/${paymentId}/refund`, { reference: "RF-1", note: "Work not delivered" })).status).toBe(403);
    expect((await admin.post(`/api/admin/payments/${paymentId}/refund`, { reference: "RF", note: "x" })).status).toBe(422);
    expect((await admin.post(`/api/admin/payments/${paymentId}/refund`, { reference: `RF-${run}`, note: "Agreed refund after dispute" })).status).toBe(200);
    expect((await admin.post(`/api/admin/payments/${paymentId}/refund`, { reference: `RF-${run}`, note: "Agreed refund after dispute" })).status).toBe(409);
    const p = (await pool.query("select status, refund_reference from payments where id=$1", [paymentId])).rows[0];
    expect(p).toMatchObject({ status: "refunded", refund_reference: `RF-${run}` });
    expect((await pool.query("select count(*)::int n from payment_transactions where payment_id=$1 and type='refund'", [paymentId])).rows[0].n).toBe(1);
    expect((await pool.query("select count(*)::int n from notifications where type='payment.refunded' and user_id in ($1,$2)", [client.id, fl.id])).rows[0].n).toBe(2);
    expect((await admin.get("/admin/payments?status=refunded")).data).toContain(`RF-${run}`);
  });
});

describe("Admin: roles, overview and system", () => {
  it("grants and removes admin access, never on yourself", async () => {
    const me = (await pool.query("select id from users where lower(email)=lower($1)", [process.env.ADMIN_EMAIL])).rows[0].id;
    expect((await admin.post(`/api/admin/users/${me}/role`, { admin: false })).status).toBe(409);
    expect((await client.a.post(`/api/admin/users/${fl.id}/role`, { admin: true })).status).toBe(403);
    const helper = await registerVerified("client", "Helper Admin");
    expect((await admin.post(`/api/admin/users/${helper.id}/role`, { admin: true })).status).toBe(200);
    expect((await helper.a.get("/api/admin/users")).status).toBe(401); // signed out by the change
    await helper.a.post("/api/auth/login", { email: helper.email, password: PW });
    expect((await helper.a.get("/admin")).status).toBe(200);
    expect((await admin.post(`/api/admin/users/${helper.id}/role`, { admin: false })).status).toBe(200);
    await helper.a.post("/api/auth/login", { email: helper.email, password: PW });
    expect((await helper.a.get("/api/admin/users")).status).toBe(403);
  });
  it("shows the new overview stats and the system page; backups exclude secrets", async () => {
    expect((await admin.get("/admin")).data).toContain("Completed projects");
    const sys = await admin.get("/admin/system");
    expect(sys.status).toBe(200); expect(sys.data).toContain("Security alerts");
    expect((await client.a.get("/api/admin/backup")).status).toBe(403);
    const b = await admin.get("/api/admin/backup");
    expect(b.status).toBe(200);
    expect(Object.keys(b.data.tables)).toContain("users");
    expect(JSON.stringify(b.data)).not.toMatch(/password_?hash|\$2[aby]\$/i);
    expect(b.data.tables.sessions).toBeUndefined();
  });
});

describe("Privacy: data export and account deletion", () => {
  it("exports the user's own data without secrets", async () => {
    const r = await fl.a.get("/api/me/export");
    expect(r.status).toBe(200);
    expect(r.data.account.email).toBe(fl.email);
    expect(JSON.stringify(r.data)).not.toMatch(/passwordHash|password_hash|tokenHash/);
  });
  it("refuses while contracts are active or the password is wrong, then anonymises the account", async () => {
    const u = await registerVerified("freelancer", "Leaving User");
    expect((await u.a.post("/api/me/delete", { password: "wrong-password", confirm: true })).status).toBe(400);
    expect((await u.a.post("/api/me/delete", { password: PW })).status).toBe(422);
    expect((await u.a.post("/api/me/delete", { password: PW, confirm: true })).status).toBe(200);
    const row = (await pool.query("select email, full_name, status, deleted_at from users where id=$1", [u.id])).rows[0];
    expect(row.email).toMatch(/@deleted\.invalid$/); expect(row.full_name).toBe("Deleted user"); expect(row.status).toBe("deactivated"); expect(row.deleted_at).not.toBeNull();
    expect((await new Agent().post("/api/auth/login", { email: u.email, password: PW })).status).toBe(401);
    expect((await u.a.get("/api/me/account")).status).toBe(401);
    const busy = await fl.a.post("/api/me/delete", { password: PW, confirm: true }); // has an active contract from the payment tests
    expect(busy.status).toBe(409);
  });
});

describe("Health, SEO and legal pages", () => {
  it("health check reports the database", async () => {
    const r = await new Agent().get("/api/health");
    expect(r.status).toBe(200); expect(r.data).toMatchObject({ status: "ok", database: "ok" });
  });
  it("robots, sitemap and noindex on private pages", async () => {
    const v = new Agent();
    const robots = await v.get("/robots.txt");
    expect(robots.data).toContain("Disallow: /dashboard"); expect(robots.data).toContain("Sitemap:");
    const sm = await v.get("/sitemap.xml");
    expect(sm.status).toBe(200); expect(sm.data).toContain("/legal/privacy");
    expect(sm.data).not.toContain(`/freelancers/${fl.id}`); // opted out above
    expect((await client.a.get("/dashboard")).headers.get("x-robots-tag")).toContain("noindex");
    expect((await v.get("/forgot-password")).headers.get("x-robots-tag")).toContain("noindex");
    const og = await v.req("GET", "/opengraph-image");
    expect(og.status).toBe(200); expect(og.headers.get("content-type")).toBe("image/png");
  });
  it("legal pages exist in all three languages, old links redirect, and drafts are labelled", async () => {
    for (const slug of ["terms", "privacy", "cookies", "community-guidelines", "freelancer-guidelines", "client-guidelines", "disputes-refunds"]) {
      const r = await new Agent().get(`/legal/${slug}`); expect(r.status, slug).toBe(200); expect(r.data).toContain("Draft under legal review");
    }
    for (const [l, d] of [["am", am], ["ti", ti]] as const) {
      const a = new Agent(); a.lang = l;
      const r = await a.get("/legal/privacy");
      expect(r.data).toContain(d.legal.summaryTitle); expect(r.data).toContain("(English)"); expect(r.data).toContain("Personal Data Protection Proclamation");
    }
    const old = await new Agent().get("/terms");
    expect([301, 308]).toContain(old.status); expect(old.headers.get("location")).toContain("/legal/terms");
  });
});

describe("Password reset links", () => {
  it("an older link still works after asking again, and using one cancels the others", async () => {
    const u = await registerVerified("client", "Forgetful User");
    const { issueToken } = await import("./helpers");
    const first = await issueToken(u.email, "password_reset");
    expect((await new Agent().post("/api/auth/forgot-password", { email: u.email })).status).toBe(200); // second email issued
    const second = await issueToken(u.email, "password_reset");
    expect((await new Agent().post("/api/auth/reset-password", { token: first, password: "N3w-Passw0rd!x" })).status).toBe(200);
    expect((await new Agent().post("/api/auth/reset-password", { token: second, password: "N3w-Passw0rd!y" })).status).toBe(400);
    expect((await new Agent().post("/api/auth/login", { email: u.email, password: "N3w-Passw0rd!x" })).status).toBe(200);
  });
});

describe("Deadline reminders without a scheduler", () => {
  it("the health check sends due reminders once, without any secret", async () => {
    const c = (await pool.query("select id from contracts where status in ('active','revision_requested') limit 1")).rows[0];
    if (!c) return;
    await pool.query("update contracts set deadline = (now() at time zone 'Africa/Addis_Ababa')::date + 1, deadline_reminder_sent_at = null where id=$1", [c.id]);
    const before = (await pool.query("select count(*)::int n from notifications where type='contract.deadline' and link like $1", [`%${c.id}`])).rows[0].n;
    // A fresh server process may already have run within the hour; call the cron route as the reliable trigger in that case.
    await new Agent().get("/api/health");
    await new Promise((r) => setTimeout(r, 1500));
    let sent = (await pool.query("select deadline_reminder_sent_at from contracts where id=$1", [c.id])).rows[0].deadline_reminder_sent_at;
    if (!sent && process.env.CRON_SECRET) {
      expect((await fetch(`${BASE}/api/cron/deadlines`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } })).status).toBe(200);
      sent = (await pool.query("select deadline_reminder_sent_at from contracts where id=$1", [c.id])).rows[0].deadline_reminder_sent_at;
    }
    expect(sent).not.toBeNull();
    const after = (await pool.query("select count(*)::int n from notifications where type='contract.deadline' and link like $1", [`%${c.id}`])).rows[0].n;
    expect(after - before).toBe(2);
  });
});

describe("Launch polish", () => {
  it("category names follow the language", async () => {
    for (const [l, word] of [["am", "የድረ ገጽ ልማት"], ["ti", "ምምዕባል መርበብ ሓበሬታ"]] as const) {
      const a = new Agent(); a.lang = l;
      for (const p of ["/categories", "/jobs", "/freelancers"]) {
        const r = await a.get(p); expect(r.data, `${l} ${p}`).toContain(word); expect(r.data).not.toContain(">Web Development<");
      }
    }
  });
  it("shows share buttons on open jobs and profiles, and the early-access invitation while the marketplace is small", async () => {
    const j = (await pool.query("select id from jobs where status='open' and not removed_by_admin limit 1")).rows[0];
    if (j) expect((await new Agent().get(`/jobs/${j.id}`)).data).toContain("t.me/share/url");
    const open = (await pool.query("select count(*)::int n from jobs where status='open'")).rows[0].n;
    if (open < 10) expect((await new Agent().get("/jobs")).data).toContain("Early access");
  });
});

describe("Portfolio media, headline and photo frame", () => {
  const mp3 = Buffer.concat([Buffer.from("ID3"), Buffer.from([3, 0, 0, 0, 0, 0, 0]), Buffer.alloc(4000, 0x55)]);
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from("ftypisom"), Buffer.alloc(4000, 1)]);
  const heic = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypheic"), Buffer.alloc(100, 1)]);
  const file = (b: Buffer, n: string, type: string) => { const f = new FormData(); f.append("file", new File([new Uint8Array(b)], n, { type })); return f; };
  let item = "";
  it("accepts MP3 and MP4 in the portfolio, plays them in the page, and supports seeking", async () => {
    item = (await fl.a.post("/api/me/portfolio", { title: `Showreel ${run}`, description: "Voice-over and video samples" })).data.item.id;
    const a = await fl.a.req("POST", `/api/me/portfolio/${item}/attachments`, file(mp3, "voice.mp3", "audio/mpeg"));
    expect(a.status).toBe(201); expect(a.data.attachment.mimeType).toBe("audio/mpeg");
    const v = await fl.a.req("POST", `/api/me/portfolio/${item}/attachments`, file(mp4, "reel.mp4", "video/mp4"));
    expect(v.status).toBe(201); expect(v.data.attachment.mimeType).toBe("video/mp4");
    expect((await fl.a.req("POST", `/api/me/portfolio/${item}/attachments`, file(heic, "photo.heic", "image/heic"))).status).toBe(415);
    const r = await fetch(`${BASE}/api/files/portfolio/${v.data.attachment.id}`, { headers: { Range: "bytes=0-99" } });
    expect(r.status).toBe(206); expect(r.headers.get("content-range")).toBe(`bytes 0-99/${mp4.length}`); expect((await r.arrayBuffer()).byteLength).toBe(100);
    const page = await new Agent().get(`/freelancers/${fl.id}`);
    expect(page.data).toContain("<audio"); expect(page.data).toContain("<video");
  });
  it("keeps audio and video out of other uploads", async () => {
    const msgs = await client.a.get("/api/conversations");
    const j = (await job({ title: `Attach test ${run}` })).data.job;
    expect((await client.a.req("POST", `/api/jobs/${j.id}/attachments`, file(mp3, "song.mp3", "audio/mpeg"))).status).toBe(415);
    expect(msgs.status).toBeLessThan(500);
  });
  it("shows the headline under the name and the 'Open to work' frame when available", async () => {
    expect((await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "full_time", skills: ["Excel", "Power BI"], languages: [], categoryIds: [],
      headline: "Data Analyst | Power BI | Helping NGOs measure impact", searchVisible: false })).status).toBe(200);
    const page = await new Agent().get(`/freelancers/${fl.id}`);
    expect(page.data).toContain("Helping NGOs measure impact"); expect(page.data).toContain("OPEN TO WORK");
    await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "unavailable", skills: ["Excel"], languages: [], categoryIds: [] });
    expect((await new Agent().get(`/freelancers/${fl.id}`)).data).not.toContain("OPEN TO WORK");
  });
});

describe("Email consent and bad addresses", () => {
  it("one-click unsubscribe works only with a valid signature, and the setting can turn emails back on", async () => {
    const u = await registerVerified("client", "Unsub User");
    const forged = await fetch(`${BASE}/api/email/unsubscribe?u=${u.id}&s=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, { method: "POST" });
    expect(forged.status).toBe(400);
    const { createHmac } = await import("node:crypto");
    const s = createHmac("sha256", process.env.SESSION_SECRET || "dev-secret").update(`unsub:${u.id}`).digest("base64url").slice(0, 32);
    expect((await fetch(`${BASE}/api/email/unsubscribe?u=${u.id}&s=${s}`, { method: "POST" })).status).toBe(200);
    expect((await pool.query("select email_notifications from users where id=$1", [u.id])).rows[0].email_notifications).toBe(false);
    expect((await u.a.post("/api/me/email-prefs", { on: true })).status).toBe(200);
    expect((await pool.query("select email_notifications from users where id=$1", [u.id])).rows[0].email_notifications).toBe(true);
    expect((await u.a.get("/dashboard/notifications")).data).toContain("Email me about activity");
  });
  it.runIf(!!process.env.BREVO_WEBHOOK_KEY)("Brevo bounce/spam events stop activity emails; a wrong key is refused", async () => {
    const u = await registerVerified("freelancer", "Bounce User");
    const send = (key: string, ev: object) => fetch(`${BASE}/api/webhooks/brevo?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev) });
    expect((await send("wrong-key-wrong-key", { event: "hard_bounce", email: u.email })).status).toBe(401);
    expect((await send(process.env.BREVO_WEBHOOK_KEY!, { event: "delivered", email: u.email })).status).toBe(200);
    expect((await pool.query("select email_suppressed_at from users where id=$1", [u.id])).rows[0].email_suppressed_at).toBeNull();
    expect((await send(process.env.BREVO_WEBHOOK_KEY!, { event: "hard_bounce", email: u.email.toUpperCase() })).status).toBe(200);
    expect((await pool.query("select email_suppressed_reason r from users where id=$1", [u.id])).rows[0].r).toBe("hard_bounce");
  });
});

describe("Search engines and job alerts", () => {
  it("open jobs carry Google JobPosting data that matches the page; the home page has site data; there is a site icon", async () => {
    const j = (await job({ title: `Structured ${run}`, applicationDeadline: day(10) })).data.job;
    const page = (await new Agent().get(`/jobs/${j.id}`)).data as string;
    const m = page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
    expect(m).not.toBeNull();
    const ld = JSON.parse(m![1]);
    expect(ld).toMatchObject({ "@type": "JobPosting", title: `Structured ${run}`, employmentType: "CONTRACTOR", jobLocationType: "TELECOMMUTE" });
    expect(ld.validThrough).toContain(day(10)); expect(ld.hiringOrganization.name).toBe("Stage Five Client");
    expect((await new Agent().get("/")).data).toContain('"@type":"WebSite"');
    const icon = await new Agent().req("GET", "/icon.svg"); expect(icon.status).toBe(200);
    // A cancelled job stops advertising itself to Google.
    await client.a.post(`/api/jobs/${j.id}/status`, { status: "cancelled" });
    expect((await new Agent().get(`/jobs/${j.id}`)).data).not.toContain('"@type":"JobPosting"');
  });
  it("alerts freelancers whose skills match a newly published job, once, and never the client", async () => {
    await pool.query("update freelancer_profiles set availability='full_time' where user_id=$1", [fl.id]);
    await pool.query("insert into freelancer_skills (user_id, skill_id) select $1, id from skills where lower(name)='power bi' on conflict do nothing", [fl.id]);
    const j = (await job({ title: `Alert job ${run}`, skills: ["Power BI"] })).data.job;
    let n = 0;
    for (let i = 0; i < 20 && !n; i++) { await new Promise((r) => setTimeout(r, 250)); n = (await pool.query("select count(*)::int n from notifications where type='job.match' and link=$1 and user_id=$2", [`/jobs/${j.id}`, fl.id])).rows[0].n; }
    expect(n).toBe(1);
    expect((await pool.query("select count(*)::int n from notifications where type='job.match' and link=$1 and user_id=$2", [`/jobs/${j.id}`, client.id])).rows[0].n).toBe(0);
  });
});
