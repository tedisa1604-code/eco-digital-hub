/** Stage 2: contracts, work submissions, messaging, reviews, disputes, support — end to end. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, BASE, PW, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
let categoryId: number;
const admin = new Agent();
let client: U, fl: U, outsider: U;

async function jobWithProposal(title: string, type: "fixed" | "hourly" = "fixed") {
  const j = await client.a.post("/api/jobs", { title: `${title} ${run}`, description: "A complete description of the work needed for this contract test job.",
    categoryId, skills: ["Testing"], projectType: type, budgetMin: 100, budgetMax: 500, currency: "USD", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
  expect(j.status).toBe(201);
  const p = await fl.a.post(`/api/jobs/${j.data.job.id}/proposals`, { coverLetter: "I can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 300, deliveryDays: 10, answers: [] });
  expect(p.status).toBe(201);
  return { jobId: j.data.job.id as string, proposalId: p.data.proposal.id as string };
}

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Contract Client");
  fl = await registerVerified("freelancer", "Contract Freelancer");
  outsider = await registerVerified("freelancer", "Outsider");
  for (const u of [fl, outsider]) expect((await u.a.put("/api/me/freelancer-profile", { title: "Developer", rateCurrency: "USD", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [] })).status).toBe(200);
});

describe("Milestone contract: hire → accept → submit → revise → approve → complete → review", () => {
  let contractId: string; let jobId: string; let proposalId: string; let m1: string; let m2: string;

  it("validates the offer and hires from a proposal", async () => {
    ({ jobId, proposalId } = await jobWithProposal("Milestone build"));
    const bad = await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "milestone", amount: 300, milestones: [{ title: "Only part", amount: 100 }] });
    expect(bad.status).toBe(422); // milestones must sum to total
    expect((await fl.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "fixed", amount: 300 })).status).toBe(403);
    const r = await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "milestone", amount: 300, deadline: "2030-01-31",
      deliverables: "Design and build", terms: "Two revisions included",
      milestones: [{ title: "Design", amount: 100, dueDate: "2030-01-10" }, { title: "Build", amount: 200, dueDate: "2030-01-31" }] });
    expect(r.status).toBe(201);
    contractId = r.data.contract.id;
    expect((await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "fixed", amount: 300 })).status).toBe(409); // can't hire twice
    const job = await client.a.get(`/api/jobs/${jobId}`);
    expect(job.data.job.status).toBe("in_progress"); // 1 freelancer needed → stops taking proposals, work in progress
    const d = await fl.a.get(`/api/contracts/${contractId}`);
    expect(d.data.contract.status).toBe("pending_acceptance");
    [m1, m2] = d.data.milestones.map((m: any) => m.id);
    expect(d.data.conversationId).toBeTruthy();
  });

  it("keeps contracts private to the two parties and admins", async () => {
    expect((await outsider.a.get(`/api/contracts/${contractId}`)).status).toBe(404);
    expect((await outsider.a.post(`/api/contracts/${contractId}/respond`, { accept: true })).status).toBe(404);
    expect((await admin.get(`/api/contracts/${contractId}`)).status).toBe(200);
  });

  it("freelancer accepts; work can't be submitted before acceptance", async () => {
    const early = new FormData(); early.append("message", "Early work"); early.append("milestoneId", m1);
    expect((await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, early)).status).toBe(409);
    expect((await fl.a.post(`/api/contracts/${contractId}/respond`, { accept: true })).status).toBe(200);
    expect((await fl.a.get(`/api/contracts/${contractId}`)).data.contract.status).toBe("active");
  });

  it("submits milestone 1 with a file, client requests a revision, then approves", async () => {
    const f = new FormData(); f.append("message", "Design files attached"); f.append("milestoneId", m1);
    f.append("file", new Blob([Buffer.from("%PDF-1.4\n%design\n")], { type: "application/pdf" }), "design.pdf");
    const s1 = await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, f);
    expect(s1.status).toBe(201);
    const again = new FormData(); again.append("message", "Another one"); again.append("milestoneId", m2);
    expect((await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, again)).status).toBe(409); // one pending at a time
    const file = await fetch(`${BASE}/api/files/submission/${s1.data.submission.id}`, { headers: { Cookie: client.a.cookie } });
    expect(file.status).toBe(200);
    expect((await fetch(`${BASE}/api/files/submission/${s1.data.submission.id}`, { headers: { Cookie: outsider.a.cookie } })).status).toBe(404);
    expect((await client.a.post(`/api/contracts/${contractId}/submissions/${s1.data.submission.id}`, { approve: false })).status).toBe(422); // feedback required
    expect((await client.a.post(`/api/contracts/${contractId}/submissions/${s1.data.submission.id}`, { approve: false, feedback: "Please use the brand colours" })).status).toBe(200);
    expect((await fl.a.get(`/api/contracts/${contractId}`)).data.contract.status).toBe("revision_requested");
    const f2 = new FormData(); f2.append("message", "Updated with brand colours"); f2.append("milestoneId", m1);
    const s2 = await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, f2);
    expect(s2.status).toBe(201);
    const ap = await client.a.post(`/api/contracts/${contractId}/submissions/${s2.data.submission.id}`, { approve: true, feedback: "Great" });
    expect(ap.data.contractStatus).toBe("active"); // milestone 2 still open
  });

  it("approving the last milestone completes the contract", async () => {
    const f = new FormData(); f.append("message", "Site is built"); f.append("milestoneId", m2);
    const s = await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, f);
    const ap = await client.a.post(`/api/contracts/${contractId}/submissions/${s.data.submission.id}`, { approve: true });
    expect(ap.data.contractStatus).toBe("completed");
    const d = await client.a.get(`/api/contracts/${contractId}`);
    expect(d.data.milestones.every((m: any) => m.status === "approved")).toBe(true);
  });

  it("both sides review once; ratings appear on the profile; reviews can be reported and moderated", async () => {
    expect((await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 9, professionalism: 5, communication: 5, quality: 5, onTime: 5 })).status).toBe(422);
    // No verified payment yet → reviews stay closed.
    const noPay = await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 4, quality: 5, onTime: 5, comment: "Excellent work" });
    expect(noPay.status).toBe(409); expect(noPay.data.error).toMatch(/payment/i);
    // A payment that is only waiting for review doesn't count either.
    const c0 = (await pool.query("select client_id, amount, currency from contracts where id=$1", [contractId])).rows[0];
    await pool.query("insert into payments (contract_id, payer_id, amount, currency, provider, status) values ($1,$2,$3,$4,'manual','pending')", [contractId, c0.client_id, c0.amount, c0.currency]);
    expect((await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 4, quality: 5, onTime: 5 })).status).toBe(409);
    // Once verified (as an admin would), reviews open.
    await pool.query("update payments set status='completed', verified_at=now() where contract_id=$1", [contractId]);
    expect((await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 4, quality: 5, onTime: 5, comment: "Excellent work" })).status).toBe(201);
    expect((await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 1, professionalism: 1, communication: 1, quality: 1, onTime: 1 })).status).toBe(409);
    const fr = await fl.a.post(`/api/contracts/${contractId}/reviews`, { rating: 2, professionalism: 2, communication: 2, quality: 2, onTime: 2, comment: "Slow to reply" });
    expect(fr.status).toBe(201);
    expect((await outsider.a.post(`/api/contracts/${contractId}/reviews`, { rating: 1, professionalism: 1, communication: 1, quality: 1, onTime: 1 })).status).toBe(404);
    const prof = await new Agent().get(`/api/freelancers/${fl.id}`);
    expect(prof.data.completed).toBe(1);
    expect(prof.data.reviews[0].comment).toBe("Excellent work");
    expect((await outsider.a.post(`/api/reviews/${fr.data.review.id}/report`, { reason: "Not mine" })).status).toBe(404);
    expect((await client.a.post(`/api/reviews/${fr.data.review.id}/report`, { reason: "This is unfair and untrue" })).status).toBe(200);
    expect((await admin.get("/api/admin/reviews")).data.items.map((r: any) => r.id)).toContain(fr.data.review.id);
    expect((await admin.post(`/api/admin/reviews/${fr.data.review.id}`, { hidden: true })).status).toBe(200);
    const page = await fetch(`${BASE}/`); expect(page.status).toBe(200);
  });
});

describe("Hourly contract with hours, completion and cancellation rules", () => {
  it("logs hours within the weekly limit and is completed by the client", async () => {
    const { proposalId } = await jobWithProposal("Hourly support", "hourly");
    expect((await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "hourly", amount: 15 })).status).toBe(422); // weekly limit required
    const c = await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "hourly", amount: 15, weeklyHourLimit: 10 });
    const id = c.data.contract.id;
    await fl.a.post(`/api/contracts/${id}/respond`, { accept: true });
    const tooMany = new FormData(); tooMany.append("message", "Week 1 work"); tooMany.append("hours", "40");
    expect((await fl.a.req("POST", `/api/contracts/${id}/submissions`, tooMany)).status).toBe(422);
    const ok = new FormData(); ok.append("message", "Week 1 work"); ok.append("hours", "8.5");
    const s = await fl.a.req("POST", `/api/contracts/${id}/submissions`, ok);
    expect((await client.a.post(`/api/contracts/${id}/complete`)).status).toBe(409); // pending submission first
    expect((await client.a.post(`/api/contracts/${id}/submissions/${s.data.submission.id}`, { approve: true })).data.contractStatus).toBe("active");
    expect((await fl.a.post(`/api/contracts/${id}/complete`)).status).toBe(403);
    expect((await client.a.post(`/api/contracts/${id}/complete`)).status).toBe(200);
  });

  it("freelancer can decline an offer; client can withdraw one", async () => {
    const a = await jobWithProposal("Decline me");
    const c1 = await client.a.post(`/api/proposals/${a.proposalId}/hire`, { paymentType: "fixed", amount: 300 });
    expect((await fl.a.post(`/api/contracts/${c1.data.contract.id}/respond`, { accept: false, reason: "Busy" })).status).toBe(200);
    expect((await client.a.get(`/api/contracts/${c1.data.contract.id}`)).data.contract.status).toBe("cancelled");
    const b = await jobWithProposal("Withdraw me");
    const c2 = await client.a.post(`/api/proposals/${b.proposalId}/hire`, { paymentType: "fixed", amount: 300 });
    expect((await fl.a.post(`/api/contracts/${c2.data.contract.id}/cancel`, { reason: "No thanks" })).status).toBe(409);
    expect((await client.a.post(`/api/contracts/${c2.data.contract.id}/cancel`, { reason: "Changed plans" })).status).toBe(200);
  });
});

describe("Disputes", () => {
  it("a party opens a dispute; admin resolves it and sets the outcome", async () => {
    const { proposalId } = await jobWithProposal("Dispute case");
    const c = await client.a.post(`/api/proposals/${proposalId}/hire`, { paymentType: "fixed", amount: 300 });
    const id = c.data.contract.id;
    expect((await fl.a.post(`/api/contracts/${id}/disputes`, { reason: "This is a sufficiently long reason." })).status).toBe(409); // not active yet
    await fl.a.post(`/api/contracts/${id}/respond`, { accept: true });
    expect((await fl.a.post(`/api/contracts/${id}/disputes`, { reason: "too short" })).status).toBe(422);
    const d = await fl.a.post(`/api/contracts/${id}/disputes`, { reason: "The client changed the scope twice without agreeing to extra payment." });
    expect(d.status).toBe(201);
    expect((await client.a.post(`/api/contracts/${id}/cancel`, { reason: "Trying to escape" })).status).toBe(409); // locked while disputed
    expect((await client.a.get("/api/admin/disputes")).status).toBe(403);
    expect((await admin.post(`/api/admin/disputes/${d.data.dispute.id}`, { status: "resolved" })).status).toBe(422); // needs note + outcome
    expect((await admin.post(`/api/admin/disputes/${d.data.dispute.id}`, { status: "under_review" })).status).toBe(200);
    expect((await admin.post(`/api/admin/disputes/${d.data.dispute.id}`, { status: "resolved", resolution: "Scope reset to the original agreement.", contractOutcome: "active" })).status).toBe(200);
    expect((await client.a.get(`/api/contracts/${id}`)).data.contract.status).toBe("active");
    const n = await client.a.get("/api/notifications");
    expect(n.data.items.map((x: any) => x.type)).toContain("dispute.update");
  });
});

describe("Messaging", () => {
  let convId: string;
  it("clients start conversations; freelancers can't cold-message", async () => {
    expect((await fl.a.post("/api/conversations", { freelancerId: outsider.id, body: "hi" })).status).toBe(403);
    const r = await client.a.post("/api/conversations", { freelancerId: outsider.id, body: "Hello, are you available next week?" });
    expect(r.status).toBe(201);
    convId = r.data.conversation.id;
  });
  it("delivers messages with attachments, unread counts and read receipts", async () => {
    const list = await outsider.a.get("/api/conversations");
    const conv = list.data.items.find((c: any) => c.id === convId);
    expect(conv.unread).toBe(1);
    const reply = new FormData(); reply.append("body", "Yes! Here is my CV.");
    reply.append("file", new Blob([Buffer.from("%PDF-1.4\n%cv\n")], { type: "application/pdf" }), "cv.pdf");
    const sent = await outsider.a.req("POST", `/api/conversations/${convId}/messages`, reply);
    expect(sent.status).toBe(201);
    const msgs = await client.a.get(`/api/conversations/${convId}/messages`);
    expect(msgs.data.items).toHaveLength(2);
    const after = await client.a.get(`/api/conversations/${convId}/messages?after=${encodeURIComponent(msgs.data.items[0].createdAt)}`);
    expect(after.data.items).toHaveLength(1);
    const att = msgs.data.items.find((m: any) => m.hasAttachment);
    expect((await fetch(`${BASE}/api/files/message/${att.id}`, { headers: { Cookie: client.a.cookie } })).status).toBe(200);
    expect((await fetch(`${BASE}/api/files/message/${att.id}`, { headers: { Cookie: fl.a.cookie } })).status).toBe(404);
    const back = await outsider.a.get(`/api/conversations/${convId}/messages`);
    expect(back.data.read).toContain(sent.data.message.id); // client has read it
  });
  it("searches conversations and blocks outsiders", async () => {
    expect((await client.a.get("/api/conversations?q=available")).data.items.map((c: any) => c.id)).toContain(convId);
    expect((await client.a.get("/api/conversations?q=zzzznotthere")).data.items).toHaveLength(0);
    expect((await fl.a.get(`/api/conversations/${convId}/messages`)).status).toBe(404);
    const f = new FormData(); f.append("body", "sneaky");
    expect((await fl.a.req("POST", `/api/conversations/${convId}/messages`, f)).status).toBe(404);
  });
});

describe("Support, deadline reminders and pages", () => {
  it("support tickets reach admins and replies reach users", async () => {
    const t = await fl.a.post("/api/support", { subject: "Can't upload", body: "My portfolio upload keeps failing." });
    expect(t.status).toBe(201);
    expect((await admin.post(`/api/admin/support/${t.data.ticket.id}`, { status: "resolved", reply: "Please use a file under 10 MB." })).status).toBe(200);
    const mine = await fl.a.get("/api/support");
    expect(mine.data.items[0].adminReply).toContain("10 MB");
  });
  it("deadline reminder endpoint requires the cron secret", async () => {
    expect((await new Agent().get("/api/cron/deadlines")).status).toBe(401);
    const r = await fetch(`${BASE}/api/cron/deadlines`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(r.status).toBe(200);
  });
  it("all stage 2 pages render for the right roles", async () => {
    const page = async (a: Agent, p: string) => (await fetch(BASE + p, { headers: { Cookie: a.cookie }, redirect: "manual" })).status;
    const [{ id: cid }] = (await pool.query("select id from contracts where client_id=$1 limit 1", [client.id])).rows;
    const [{ id: conv }] = (await pool.query("select id from conversations where client_id=$1 limit 1", [client.id])).rows;
    for (const p of ["/dashboard/contracts", "/dashboard/contracts?tab=completed", `/dashboard/contracts/${cid}`, "/dashboard/messages", `/dashboard/messages/${conv}`, "/dashboard/reviews", "/dashboard/support"])
      expect(await page(client.a, p), p).toBe(200);
    for (const p of ["/dashboard/contracts", `/dashboard/contracts/${cid}`, "/dashboard/reviews", "/dashboard/support"]) expect(await page(fl.a, p), p).toBe(200);
    expect(await page(outsider.a, `/dashboard/contracts/${cid}`)).toBe(404);
    for (const p of ["/admin/contracts", "/admin/disputes", "/admin/reviews", "/admin/support"]) expect(await page(admin, p), p).toBe(200);
    void PW;
  });
});
