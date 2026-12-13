/**
 * End-to-end API journeys against a running server (TEST_BASE_URL, default http://localhost:3100)
 * and the same database (DATABASE_URL). Run with `npm run test:e2e` (see README).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Pool } from "pg";
import { createHash, randomBytes } from "node:crypto";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const run = randomBytes(4).toString("hex");
const PW = "Str0ngPassw0rd!";

class Agent {
  cookie = "";
  ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  constructor(public origin = BASE) {}
  async req(method: string, path: string, body?: unknown, extra: RequestInit = {}) {
    const isForm = body instanceof FormData;
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(isForm || body === undefined ? {} : { "Content-Type": "application/json" }), Origin: this.origin, "X-Forwarded-For": this.ip, ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body), ...extra,
    });
    const set = res.headers.get("set-cookie");
    if (set) { const m = set.match(/edh_session=([^;]*)/); if (m) this.cookie = m[1] ? `edh_session=${m[1]}` : ""; }
    const ct = res.headers.get("content-type") ?? "";
    const data = ct.includes("json") ? await res.json() : await res.text();
    return { status: res.status, data: data as any, headers: res.headers };
  }
  get = (p: string) => this.req("GET", p);
  post = (p: string, b?: unknown) => this.req("POST", p, b ?? {});
  patch = (p: string, b: unknown) => this.req("PATCH", p, b);
  put = (p: string, b: unknown) => this.req("PUT", p, b);
  del = (p: string) => this.req("DELETE", p);
}

async function issueToken(email: string, type: "email_verification" | "password_reset") {
  const token = randomBytes(32).toString("base64url");
  const { rows } = await pool.query("select id from users where lower(email)=lower($1)", [email]);
  await pool.query("insert into auth_tokens (user_id, type, token_hash, expires_at) values ($1,$2,$3, now() + interval '1 hour')",
    [rows[0].id, type, createHash("sha256").update(token).digest("hex")]);
  return token;
}
async function registerVerified(role: "client" | "freelancer", name: string) {
  const a = new Agent(); const email = `${role}-${run}-${randomBytes(2).toString("hex")}@test.example`;
  const r = await a.post("/api/auth/register", { role, fullName: name, email, password: PW, country: "Ethiopia", city: "Addis Ababa", acceptTerms: true });
  expect(r.status).toBe(201);
  expect((await a.post("/api/auth/verify-email", { token: await issueToken(email, "email_verification") })).status).toBe(200);
  return { a, email, id: r.data.id as string };
}

const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000a49444154789c6300010000050001" + "0d0a2db40000000049454e44ae426082", "hex");
let categoryId: number;
const admin = new Agent();

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  const r = await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  expect(r.status).toBe(200);
});
afterAll(() => pool.end());

describe("Security", () => {
  it("rejects unauthenticated access to private APIs", async () => {
    const a = new Agent();
    expect((await a.get("/api/me/account")).status).toBe(401);
    expect((await a.get("/api/admin/users")).status).toBe(401);
    expect((await a.get("/api/notifications")).status).toBe(401);
  });
  it("blocks cross-site state-changing requests (CSRF)", async () => {
    const evil = new Agent("https://evil.example");
    const r = await evil.post("/api/auth/login", { email: "x@y.z", password: "x" });
    expect(r.status).toBe(403);
  });
  it("validates registration input server-side", async () => {
    const a = new Agent();
    const r = await a.post("/api/auth/register", { role: "client", fullName: "A", email: "not-an-email", password: "short", acceptTerms: false });
    expect(r.status).toBe(422);
    expect(Object.keys(r.data.details)).toEqual(expect.arrayContaining(["fullName", "email", "password", "acceptTerms"]));
    const r2 = await a.post("/api/auth/register", { role: "admin", fullName: "Sneaky", email: `s-${run}@test.example`, password: PW, acceptTerms: true });
    expect(r2.status).toBe(422); // cannot self-register as admin
  });
  it("rejects duplicate emails and wrong passwords", async () => {
    const { email } = await registerVerified("client", "Dup Test");
    const a = new Agent();
    expect((await a.post("/api/auth/register", { role: "client", fullName: "Dup", email: email.toUpperCase(), password: PW, acceptTerms: true })).status).toBe(409);
    expect((await a.post("/api/auth/login", { email, password: "WrongPassw0rd!" })).status).toBe(401);
  });
  it("rate-limits repeated failed logins for one account", async () => {
    const { email } = await registerVerified("client", "Rate Limit");
    const a = new Agent(); const codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await a.post("/api/auth/login", { email, password: "WrongPassw0rd!" })).status);
    expect(codes).toContain(429);
  });
  it("stores passwords only as bcrypt hashes and never returns them", async () => {
    const { a, email } = await registerVerified("freelancer", "Hash Check");
    const { rows } = await pool.query("select password_hash from users where email=$1", [email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify((await a.get("/api/me/account")).data)).not.toContain("password");
  });
  it("rejects uploads whose content isn't an allowed type", async () => {
    const { a } = await registerVerified("freelancer", "Upload Test");
    const bad = new FormData(); bad.append("file", new Blob(["<script>alert(1)</script>"], { type: "image/png" }), "evil.png");
    expect((await a.req("POST", "/api/me/avatar", bad)).status).toBe(415);
    const good = new FormData(); good.append("file", new Blob([PNG], { type: "image/png" }), "me.png");
    const r = await a.req("POST", "/api/me/avatar", good);
    expect(r.status).toBe(200);
    const img = await fetch(BASE + r.data.avatarUrl);
    expect(img.headers.get("content-type")).toBe("image/png");
    expect(img.headers.get("x-content-type-options")).toBe("nosniff");
  });
  it("sends security headers", async () => {
    const r = await fetch(BASE + "/");
    expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(r.headers.get("x-frame-options")).toBe("DENY");
  });
  it("redirects signed-out users away from dashboards", async () => {
    const r = await fetch(BASE + "/dashboard/client", { redirect: "manual" });
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toContain("/login");
  });
  it("resets a password with a one-time token and signs out old sessions", async () => {
    const { a, email } = await registerVerified("client", "Reset Me");
    expect((await new Agent().post("/api/auth/forgot-password", { email: `nobody-${run}@test.example` })).status).toBe(200); // no enumeration
    const token = await issueToken(email, "password_reset");
    const anon = new Agent();
    expect((await anon.post("/api/auth/reset-password", { token, password: "N3wPassword!!" })).status).toBe(200);
    expect((await anon.post("/api/auth/reset-password", { token, password: "N3wPassword!!" })).status).toBe(400); // single use
    expect((await a.get("/api/me/account")).status).toBe(401); // old session revoked
    expect((await new Agent().post("/api/auth/login", { email, password: "N3wPassword!!" })).status).toBe(200);
  });
});

describe("Client, freelancer and admin journeys", () => {
  let client: Awaited<ReturnType<typeof registerVerified>>;
  let fl: Awaited<ReturnType<typeof registerVerified>>;
  let other: Awaited<ReturnType<typeof registerVerified>>;
  let jobId: string, proposalId: string;

  it("client: unverified clients cannot post jobs", async () => {
    const a = new Agent();
    await a.post("/api/auth/register", { role: "client", fullName: "Unverified", email: `uv-${run}@test.example`, password: PW, acceptTerms: true });
    const r = await a.post("/api/jobs", { title: "Should fail" });
    expect(r.status).toBe(403);
  });

  it("client: registers, completes profile and posts a job", async () => {
    client = await registerVerified("client", "Selam Client");
    expect((await client.a.put("/api/me/client-profile", { clientType: "ngo", organization: "Green Org", hiringNeeds: "Websites" })).status).toBe(200);
    const bad = await client.a.post("/api/jobs", { title: "x", description: "short", categoryId, skills: [], projectType: "fixed",
      budgetMin: 500, budgetMax: 100, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month" });
    expect(bad.status).toBe(422);
    const r = await client.a.post("/api/jobs", {
      title: `NGO website rebuild ${run}`, description: "We need a modern, accessible WordPress website for our environmental NGO with Amharic and English content.",
      categoryId, skills: ["WordPress", "SEO", `Skill${run}`], projectType: "fixed", budgetMin: 20000, budgetMax: 45000, currency: "ETB",
      experienceLevel: "intermediate", duration: "1_3_months", screeningQuestions: ["Share a WordPress site you built."], publish: true,
    });
    expect(r.status).toBe(201);
    expect(r.data.job.status).toBe("open");
    jobId = r.data.job.id;
    const att = new FormData(); att.append("file", new Blob([Buffer.from("%PDF-1.4\n%test\n")], { type: "application/pdf" }), "brief.pdf");
    expect((await client.a.req("POST", `/api/jobs/${jobId}/attachments`, att)).status).toBe(201);
  });

  it("search: finds the job by keyword, category and budget filters", async () => {
    const a = new Agent();
    const byWord = await a.get(`/api/jobs?q=${encodeURIComponent("accessible WordPress NGO")}`);
    expect(byWord.data.items.map((j: any) => j.id)).toContain(jobId);
    const byFilters = await a.get(`/api/jobs?category=${categoryId}&currency=ETB&minBudget=30000&type=fixed&experience=intermediate`);
    expect(byFilters.data.items.map((j: any) => j.id)).toContain(jobId);
    const excluded = await a.get(`/api/jobs?currency=USD`);
    expect(excluded.data.items.map((j: any) => j.id)).not.toContain(jobId);
  });

  it("freelancer: completes profile, adds portfolio, saves the job and submits a proposal", async () => {
    fl = await registerVerified("freelancer", "Dawit Freelancer");
    const noTitle = await fl.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "x".repeat(60), bidAmount: 30000, deliveryDays: 30, answers: ["a"] });
    expect(noTitle.status).toBe(409); // must have a profile title first
    expect((await fl.a.put("/api/me/freelancer-profile", { title: "WordPress developer", bio: "I build sites.", languages: ["Amharic", "English"],
      hourlyRate: 20, rateCurrency: "USD", availability: "part_time", skills: ["WordPress", "PHP"], categoryIds: [categoryId] })).status).toBe(200);
    const pf = await fl.a.post("/api/me/portfolio", { title: "Coffee co-op site", description: "WordPress site", url: "https://example.com" });
    expect(pf.status).toBe(201);
    expect((await fl.a.post(`/api/jobs/${jobId}/save`)).status).toBe(200);
    const missingAnswer = await fl.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "I have built many NGO sites. ".repeat(4), bidAmount: 30000, deliveryDays: 30, answers: [""] });
    expect(missingAnswer.status).toBe(422);
    const r = await fl.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "I have built many NGO sites. ".repeat(4), bidAmount: 30000, deliveryDays: 30,
      answers: ["https://example.com"], portfolioIds: [pf.data.item.id] });
    expect(r.status).toBe(201);
    proposalId = r.data.proposal.id;
    expect((await fl.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "Again ".repeat(20), bidAmount: 1, deliveryDays: 1, answers: ["x"] })).status).toBe(409);
    expect((await fl.a.patch(`/api/proposals/${proposalId}`, { bidAmount: 28000 })).status).toBe(200);
  });

  it("access control: other users can't see or act on the proposal", async () => {
    other = await registerVerified("freelancer", "Other Freelancer");
    expect((await other.a.get(`/api/proposals/${proposalId}`)).status).toBe(404);
    expect((await other.a.get(`/api/jobs/${jobId}/proposals`)).status).toBe(403);
    expect((await other.a.post(`/api/jobs/${jobId}/status`, { status: "closed" })).status).toBe(403);
    expect((await client.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "x".repeat(60), bidAmount: 5, deliveryDays: 1 })).status).toBe(403);
    expect((await fl.a.patch(`/api/proposals/${proposalId}`, { status: "shortlisted" })).status).toBe(422); // freelancers can't set status
    const { rows } = await pool.query("select status from proposals where id=$1", [proposalId]);
    expect(rows[0].status).toBe("submitted");
  });

  it("client: receives the proposal, views it, shortlists and invites to interview", async () => {
    const list = await client.a.get(`/api/jobs/${jobId}/proposals`);
    expect(list.status).toBe(200);
    expect(list.data.items[0].bidAmount).toBe("28000.00");
    const view = await client.a.get(`/api/proposals/${proposalId}`);
    expect(view.data.proposal.status).toBe("viewed");
    expect(view.data.portfolio).toHaveLength(1);
    expect((await client.a.patch(`/api/proposals/${proposalId}`, { status: "shortlisted" })).status).toBe(200);
    expect((await client.a.patch(`/api/proposals/${proposalId}`, { status: "interviewing" })).status).toBe(200);
    expect((await client.a.post(`/api/freelancers/${fl.id}/shortlist`)).status).toBe(200);
    expect((await client.a.post(`/api/jobs/${jobId}/invite`, { freelancerId: other.id, message: "Please apply" })).status).toBe(201);
    expect((await client.a.post(`/api/jobs/${jobId}/invite`, { freelancerId: other.id })).status).toBe(409);
  });

  it("notifications: freelancer sees interview invitation and can mark read", async () => {
    const n = await fl.a.get("/api/notifications");
    expect(n.data.items.map((x: any) => x.type)).toEqual(expect.arrayContaining(["proposal.shortlisted", "proposal.interviewing"]));
    expect(n.data.unread).toBeGreaterThan(0);
    await fl.a.post("/api/notifications", {});
    expect((await fl.a.get("/api/notifications")).data.unread).toBe(0);
    const c = await client.a.get("/api/notifications");
    expect(c.data.items.map((x: any) => x.type)).toContain("proposal.new");
  });

  it("freelancer search: finds the freelancer by skill and rate", async () => {
    const r = await new Agent().get(`/api/freelancers?skill=WordPress&currency=USD&maxRate=25`);
    expect(r.data.items.map((f: any) => f.id)).toContain(fl.id);
    expect((await new Agent().get(`/api/freelancers/${fl.id}`)).data.portfolio).toHaveLength(1);
  });

  it("freelancer: can withdraw a proposal; job lifecycle: pause, reopen, close", async () => {
    const r = await other.a.put("/api/me/freelancer-profile", { title: "Designer", rateCurrency: "ETB", availability: "full_time", skills: [], languages: [], categoryIds: [] });
    expect(r.status).toBe(200);
    const p = await other.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "Happy to help with your site. ".repeat(3), bidAmount: 25000, deliveryDays: 20, answers: ["n/a"] });
    expect(p.status).toBe(201);
    expect((await other.a.post(`/api/proposals/${p.data.proposal.id}/withdraw`)).status).toBe(200);
    expect((await client.a.post(`/api/jobs/${jobId}/status`, { status: "paused" })).status).toBe(200);
    expect((await other.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "y".repeat(60), bidAmount: 1, deliveryDays: 1, answers: ["x"] })).status).toBe(409);
    expect((await client.a.post(`/api/jobs/${jobId}/status`, { status: "open" })).status).toBe(200);
    expect((await client.a.del(`/api/jobs/${jobId}`)).status).toBe(409); // published jobs are closed, not deleted
  });

  it("admin: views users, verifies the freelancer, suspends and reactivates", async () => {
    expect((await client.a.get("/api/admin/users")).status).toBe(403);
    const users = await admin.get(`/api/admin/users?q=${encodeURIComponent(fl.email)}`);
    expect(users.data.items[0].id).toBe(fl.id);
    expect((await admin.post(`/api/admin/users/${fl.id}/verify`, { approve: true })).status).toBe(200);
    expect((await new Agent().get(`/api/freelancers/${fl.id}`)).data.profile.verifiedAt).toBeTruthy();
    expect((await admin.patch(`/api/admin/users/${fl.id}`, { status: "suspended", reason: "test" })).status).toBe(200);
    expect((await fl.a.get("/api/me/account")).status).toBe(401); // sessions revoked
    expect((await new Agent().post("/api/auth/login", { email: fl.email, password: PW })).status).toBe(403);
    expect((await admin.patch(`/api/admin/users/${fl.id}`, { status: "active" })).status).toBe(200);
  });

  it("admin: removes a fraudulent job, which disappears publicly, then restores it", async () => {
    expect((await admin.post(`/api/admin/jobs/${jobId}`, { removed: true, reason: "Suspected fraud" })).status).toBe(200);
    expect((await new Agent().get(`/api/jobs/${jobId}`)).status).toBe(404);
    expect((await new Agent().get(`/api/jobs?q=${encodeURIComponent("accessible WordPress NGO")}`)).data.items.map((j: any) => j.id)).not.toContain(jobId);
    expect((await client.a.get(`/api/jobs/${jobId}`)).status).toBe(200); // owner still sees it
    expect((await admin.post(`/api/admin/jobs/${jobId}`, { removed: false, reason: "Cleared" })).status).toBe(200);
  });

  it("admin: manages categories and fees, exports reports, and every action is audited", async () => {
    const c = await admin.post("/api/admin/categories", { name: `Test Category ${run}` });
    expect(c.status).toBe(201);
    expect((await admin.patch(`/api/admin/categories/${c.data.item.id}`, { isActive: false })).status).toBe(200);
    const fee = (await pool.query("select id from platform_fees order by id limit 1")).rows[0].id;
    expect((await admin.patch(`/api/admin/fees/${fee}`, { percent: 12.5 })).status).toBe(200);
    expect((await admin.patch(`/api/admin/fees/${fee}`, { percent: 90 })).status).toBe(422);
    await admin.patch(`/api/admin/fees/${fee}`, { percent: 10 });
    const csv = await admin.get("/api/admin/export/users");
    expect(csv.status).toBe(200);
    expect(csv.headers.get("content-type")).toContain("text/csv");
    expect(csv.data).toContain(fl.email);
    expect((await client.a.get("/api/admin/export/users")).status).toBe(403);
    const audit = await admin.get("/api/admin/audit");
    const actions = audit.data.items.map((x: any) => x.action);
    expect(actions).toEqual(expect.arrayContaining(["admin.export", "admin.fee_updated", "admin.job_removed", "admin.user_suspended", "admin.freelancer_verified", "proposal.submitted"]));
  });

  it("pages: key screens render for each role", async () => {
    for (const p of ["/", "/jobs", `/jobs/${jobId}`, "/freelancers", `/freelancers/${fl.id}`, "/categories", "/login", "/register"])
      expect((await fetch(BASE + p)).status, p).toBe(200);
    const page = async (a: Agent, p: string) => (await fetch(BASE + p, { headers: { Cookie: a.cookie }, redirect: "manual" })).status;
    for (const p of ["/dashboard/client", "/dashboard/client/jobs", `/dashboard/client/jobs/${jobId}`, "/dashboard/client/jobs/new", "/dashboard/client/profile", "/dashboard/client/shortlist"])
      expect(await page(client.a, p), p).toBe(200);
    for (const p of ["/admin", "/admin/users", "/admin/jobs", "/admin/categories", "/admin/fees", "/admin/reports", "/admin/audit"])
      expect(await page(admin, p), p).toBe(200);
    expect(await page(client.a, "/admin")).toBe(307); // role mismatch → redirected
    const f2 = new Agent(); await f2.post("/api/auth/login", { email: fl.email, password: PW });
    for (const p of ["/dashboard/freelancer", "/dashboard/freelancer/proposals", "/dashboard/freelancer/saved", "/dashboard/freelancer/portfolio", "/dashboard/freelancer/profile", "/dashboard/notifications", "/dashboard/security"])
      expect(await page(f2, p), p).toBe(200);
  });
});
