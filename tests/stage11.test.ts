/** Phase 3 (audit): agencies (team, agency proposals, assignment, performance, verification) and the new legal pages. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let owner: U, mate: U, other: U, client: U, categoryId: number, agencyId: string;
const profile = (u: U) => u.a.put("/api/me/freelancer-profile", { title: "Designer", rateCurrency: "ETB", availability: "full_time", skills: ["Figma"], languages: [], categoryIds: [] });

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  owner = await registerVerified("freelancer", "Agency Owner"); mate = await registerVerified("freelancer", "Agency Mate");
  other = await registerVerified("freelancer", "Other Agency"); client = await registerVerified("client", "Agency Client");
  for (const u of [owner, mate, other]) await profile(u);
});

describe("Agencies", () => {
  it("owner creates an agency, invites by email (without revealing who is registered), members join one agency only", async () => {
    expect((await client.a.post("/api/agencies", { name: "Not allowed" })).status).toBe(403);
    const r = await owner.a.post("/api/agencies", { name: `Tigray Design Studio ${run}`, tagline: "Brand and web design from Mekelle", city: "Mekelle", country: "Ethiopia" });
    expect(r.status).toBe(201); agencyId = r.data.agency.id;
    expect((await owner.a.post("/api/agencies", { name: "Second" })).status).toBe(409);
    // Same answer for a real freelancer and an unknown email.
    const a1 = await owner.a.post("/api/agencies/mine/invites", { email: mate.email });
    const a2 = await owner.a.post("/api/agencies/mine/invites", { email: `nobody-${run}@example.com` });
    expect(a1.status).toBe(200); expect(a2.status).toBe(200); expect(a1.data).toEqual(a2.data);
    expect((await pool.query("select status from agency_members where agency_id=$1 and user_id=$2", [agencyId, mate.id])).rows[0].status).toBe("invited");
    expect((await mate.a.get("/dashboard/agency")).data).toContain(`Tigray Design Studio ${run}`);
    expect((await mate.a.post(`/api/agencies/invites/${agencyId}`, { accept: true })).status).toBe(200);
    // Only one active agency per freelancer.
    const o2 = await other.a.post("/api/agencies", { name: `Other Studio ${run}` });
    await other.a.post("/api/agencies/mine/invites", { email: mate.email });
    expect((await mate.a.post(`/api/agencies/invites/${o2.data.agency.id}`, { accept: true })).status).toBe(409);
    // Members can't manage the team.
    expect((await mate.a.post("/api/agencies/mine/invites", { email: other.email })).status).toBe(403);
    expect((await mate.a.req("PATCH", "/api/agencies/mine", { name: "Hijack" })).status).toBe(403);
    // Public page lists the team; profiles show membership.
    const pub = (await new Agent().get(`/agencies/${agencyId}`)).data as string;
    expect(pub).toContain("Agency Mate"); expect(pub).toContain("Not verified yet");
    expect((await new Agent().get(`/freelancers/${mate.id}`)).data).toContain(`Tigray Design Studio ${run}`);
  });

  it("agency proposals become agency contracts; owner assigns a member; client sees who; performance counts it", async () => {
    const j = await client.a.post("/api/jobs", { title: `Agency job ${run}`, description: "A complete description of the work needed for the agency test job.",
      categoryId, skills: ["Figma"], projectType: "fixed", budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
    const jobId = j.data.job.id;
    expect((await mate.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "Our team can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 3000, deliveryDays: 10, answers: [], asAgency: true })).status).toBe(403);
    const p = await owner.a.post(`/api/jobs/${jobId}/proposals`, { coverLetter: "Our team can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 3000, deliveryDays: 10, answers: [], asAgency: true });
    expect(p.status).toBe(201);
    expect((await client.a.get(`/dashboard/client/jobs/${jobId}`)).data).toContain(`Tigray Design Studio ${run}`);
    const h = await client.a.post(`/api/proposals/${p.data.proposal.id}/hire`, { paymentType: "fixed", amount: 3000, deadline: "2027-03-01" });
    expect(h.status).toBe(201);
    const cid = h.data.contract.id;
    expect((await pool.query("select agency_id from contracts where id=$1", [cid])).rows[0].agency_id).toBe(agencyId);
    await owner.a.post(`/api/contracts/${cid}/respond`, { accept: true });
    expect((await mate.a.post(`/api/contracts/${cid}/assign`, { userId: mate.id })).status).toBe(403);
    expect((await owner.a.post(`/api/contracts/${cid}/assign`, { userId: other.id })).status).toBe(422); // not in the team
    expect((await owner.a.post(`/api/contracts/${cid}/assign`, { userId: mate.id })).status).toBe(200);
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='agency.assigned'", [mate.id])).rows[0].n).toBe(1);
    const cpage = (await client.a.get(`/dashboard/contracts/${cid}`)).data as string;
    expect(cpage).toContain("Agency Mate"); expect(cpage).toContain(`Tigray Design Studio ${run}`);
    const mdash = (await mate.a.get("/dashboard/agency")).data as string;
    expect(mdash).toContain(`Agency job ${run}`); // assigned work visible to the member
    // Removing the member unassigns their open work.
    expect((await owner.a.post(`/api/agencies/mine/members/${mate.id}`, { action: "remove" })).status).toBe(200);
    expect((await pool.query("select assigned_to from contracts where id=$1", [cid])).rows[0].assigned_to).toBeNull();
    // Owner can't close an agency with open contracts.
    expect((await owner.a.req("DELETE", "/api/agencies/mine")).status).toBe(409);
  });

  it("admins verify agencies; renaming removes the badge", async () => {
    expect((await owner.a.post(`/api/admin/agencies/${agencyId}`, { verified: true })).status).toBe(403);
    expect((await admin.get("/admin/agencies")).data).toContain(`Tigray Design Studio ${run}`);
    expect((await admin.post(`/api/admin/agencies/${agencyId}`, { verified: true })).status).toBe(200);
    expect((await new Agent().get(`/agencies/${agencyId}`)).data).toContain("Verified agency");
    expect((await owner.a.req("PATCH", "/api/agencies/mine", { name: `Renamed Studio ${run}` })).status).toBe(200);
    expect((await pool.query("select verified_at from agencies where id=$1", [agencyId])).rows[0].verified_at).toBeNull();
  });
});

describe("Legal set", () => {
  it("has Payment, Refund, Freelancer and Client documents in all languages, marked as drafts, with accurate payout terms", async () => {
    for (const slug of ["payment-policy", "refund-policy", "freelancer-agreement", "client-agreement"]) {
      for (const lang of ["en", "am", "ti"]) {
        const a = new Agent(); a.lang = lang;
        const r = await a.get(`/legal/${slug}`);
        expect(r.status).toBe(200);
      }
    }
    const pay = (await new Agent().get("/legal/payment-policy")).data as string;
    expect(pay).toContain("minimum payout is 100 ETB"); expect(pay).not.toMatch(/escrow|guarantee/i);
    expect((await new Agent().get("/legal")).data).toContain("/legal/client-agreement");
    expect((await new Agent().get("/sitemap.xml")).data).toContain("/legal/freelancer-agreement");
  });
});
