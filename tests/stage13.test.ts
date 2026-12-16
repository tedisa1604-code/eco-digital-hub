/** Trust upgrades: blind reviews with replies and private feedback, Job Success Score / Top Rated, the hourly work diary, phone and ID checks. */
import { createHash } from "node:crypto";
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, BASE, PNG, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let client: U, fl: U, other: U, categoryId: number;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Addis_Ababa" }).format(new Date());
const daysAgo = (n: number) => { const d = new Date(`${today()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };

async function hire(type: "fixed" | "hourly", extra: Record<string, unknown> = {}) {
  const j = await client.a.post("/api/jobs", { title: `Trust ${type} ${run} ${Math.random().toString(36).slice(2, 6)}`, description: "A complete description of the work needed for this trust test job.",
    categoryId, skills: ["Testing"], projectType: type, budgetMin: 10, budgetMax: 500, currency: "USD", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
  expect(j.status).toBe(201);
  const p = await fl.a.post(`/api/jobs/${j.data.job.id}/proposals`, { coverLetter: "I can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 100, deliveryDays: 10, answers: [] });
  expect(p.status).toBe(201);
  const c = await client.a.post(`/api/proposals/${p.data.proposal.id}/hire`, { paymentType: type, amount: type === "hourly" ? 20 : 100, ...extra });
  expect(c.status).toBe(201);
  expect((await fl.a.post(`/api/contracts/${c.data.contract.id}/respond`, { accept: true })).status).toBe(200);
  return c.data.contract.id as string;
}

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Trust Client");
  fl = await registerVerified("freelancer", "Trust Freelancer");
  other = await registerVerified("freelancer", "Trust Other");
  expect((await fl.a.put("/api/me/freelancer-profile", { title: "Developer", rateCurrency: "USD", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [] })).status).toBe(200);
});

describe("Blind reviews, replies and private feedback", () => {
  let contractId: string;
  it("keeps the first review sealed until the other side reviews", async () => {
    contractId = await hire("fixed");
    const f = new FormData(); f.append("message", "All done, files attached");
    const s = await fl.a.req("POST", `/api/contracts/${contractId}/submissions`, f);
    expect((await client.a.post(`/api/contracts/${contractId}/submissions/${s.data.submission.id}`, { approve: true })).data.contractStatus).toBe("completed");
    await pool.query("insert into payments (contract_id, payer_id, amount, currency, provider, status, verified_at) values ($1,$2,100,'USD','manual','completed',now())", [contractId, client.id]);

    expect((await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 5, quality: 5, onTime: 5, comment: "Sealed praise", privateScore: 11 })).status).toBe(422);
    const r = await client.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 4, quality: 5, onTime: 5, comment: "Sealed praise", privateScore: 9, privateNote: "Would hire again" });
    expect(r.status).toBe(201);
    // The freelancer can't see it yet, nor can the public profile.
    const seen = await fl.a.get(`/api/contracts/${contractId}`);
    expect(seen.data.reviews.length).toBe(0);
    expect(seen.data.otherReviewed).toBe(true);
    expect((await new Agent().get(`/api/freelancers/${fl.id}`)).data.reviews.map((x: any) => x.comment)).not.toContain("Sealed praise");
    // No reply while sealed.
    expect((await fl.a.post(`/api/reviews/${r.data.review.id}/reply`, { reply: "Thanks!" })).status).toBe(409);

    expect((await fl.a.post(`/api/contracts/${contractId}/reviews`, { rating: 5, professionalism: 5, communication: 5, quality: 5, onTime: 5, comment: "Great client" })).status).toBe(201);
    const after = await fl.a.get(`/api/contracts/${contractId}`);
    const theirs = after.data.reviews.find((x: any) => x.comment === "Sealed praise");
    expect(theirs).toBeTruthy();
    expect(theirs.privateScore).toBeNull(); // private feedback never reaches the person reviewed
    expect(theirs.privateNote).toBeNull();
    expect((await admin.get(`/api/contracts/${contractId}`)).data.reviews.find((x: any) => x.comment === "Sealed praise").privateScore).toBe(9);
    expect((await new Agent().get(`/api/freelancers/${fl.id}`)).data.reviews.map((x: any) => x.comment)).toContain("Sealed praise");
  });

  it("shows a one-sided review after 14 days", async () => {
    const c2 = await hire("fixed");
    await pool.query("update contracts set status='completed', completed_at=now() - interval '15 days' where id=$1", [c2]);
    await pool.query("insert into reviews (contract_id, reviewer_id, reviewee_id, rating, professionalism, communication, quality, on_time, comment) values ($1,$2,$3,4,4,4,4,4,'Old one-sided review')", [c2, client.id, fl.id]);
    expect((await fl.a.get(`/api/contracts/${c2}`)).data.reviews.map((x: any) => x.comment)).toContain("Old one-sided review");
  });

  it("lets the reviewee reply once, publicly", async () => {
    const rid = (await pool.query("select id from reviews where contract_id=$1 and reviewer_id=$2", [contractId, client.id])).rows[0].id;
    expect((await other.a.post(`/api/reviews/${rid}/reply`, { reply: "Not mine to answer" })).status).toBe(404);
    expect((await fl.a.post(`/api/reviews/${rid}/reply`, { reply: "Thank you, it was a pleasure!" })).status).toBe(200);
    expect((await fl.a.post(`/api/reviews/${rid}/reply`, { reply: "Second try" })).status).toBe(409);
    const prof = await new Agent().get(`/api/freelancers/${fl.id}`);
    expect(prof.data.reviews.find((x: any) => x.comment === "Sealed praise").reply).toBe("Thank you, it was a pleasure!");
  });
});

describe("Job Success Score and Top Rated", () => {
  it("needs 3 finished contracts, counts poor and cancelled ones against, and Top Rated needs a verified ID", async () => {
    const rep = async () => (await new Agent().get(`/api/freelancers/${fl.id}`)).data.rep;
    // So far: 2 completed contracts (both well rated) → not enough for a score.
    expect((await rep()).jss).toBeNull();
    const mk = async (status: string, rating: number | null, privateScore: number | null = null) => {
      const { rows } = await pool.query(`insert into contracts (client_id, freelancer_id, title, amount, currency, payment_type, status, accepted_at, completed_at)
        values ($1,$2,'JSS seed',100,'USD','fixed',$3::contract_status, now() - interval '20 days', case when $4::text = 'completed' then now() - interval '15 days' else null end) returning id`, [client.id, fl.id, status, status]);
      if (rating) await pool.query("insert into reviews (contract_id, reviewer_id, reviewee_id, rating, professionalism, communication, quality, on_time, private_score) values ($1,$2,$3,$4,$4,$4,$4,$4,$5)", [rows[0].id, client.id, fl.id, rating, privateScore]);
    };
    await mk("completed", 5);
    let r = await rep();
    expect(r.jss).toBe(100); expect(r.topRated).toBe(false);
    await mk("completed", 5, 4); // good public rating but poor private score → not a success
    r = await rep(); expect(r.jss).toBe(75);
    await mk("cancelled", null); // cancelled after acceptance counts against
    r = await rep(); expect(r.jss).toBe(60);
    // Clean slate on these extra ones, then add enough great work: still not Top Rated without an ID check.
    await pool.query("delete from contracts where title='JSS seed' and freelancer_id=$1 and status='cancelled'", [fl.id]);
    await pool.query("delete from reviews where private_score=4 and reviewee_id=$1", [fl.id]);
    for (let i = 0; i < 3; i++) await mk("completed", 5);
    r = await rep();
    expect(r.jss).toBe(100); expect(r.completed).toBeGreaterThanOrEqual(5); expect(r.topRated).toBe(false);
    await pool.query("update users set id_verified_at=now() where id=$1", [fl.id]);
    r = await rep(); expect(r.topRated).toBe(true); expect(r.idVerified).toBe(true);
    const page = await fetch(`${BASE}/freelancers/${fl.id}`); const html = await page.text();
    expect(html).toContain("Top Rated"); expect(html).toContain("ID verified");
    await pool.query("update users set id_verified_at=null where id=$1", [fl.id]);
  });
});

describe("Hourly work diary", () => {
  let cid: string;
  it("logs time by hand within the rules and the weekly limit", async () => {
    cid = await hire("hourly", { weeklyHourLimit: 10 });
    expect((await client.a.post(`/api/contracts/${cid}/time`, { workDate: today(), hours: 1, memo: "Not mine" })).status).toBe(403);
    expect((await fl.a.post(`/api/contracts/${cid}/time`, { workDate: today(), hours: 1.1, memo: "Odd step" })).status).toBe(422);
    expect((await fl.a.post(`/api/contracts/${cid}/time`, { workDate: "2099-01-01", hours: 1, memo: "Future" })).status).toBe(422);
    expect((await fl.a.post(`/api/contracts/${cid}/time`, { workDate: daysAgo(20), hours: 1, memo: "Too old" })).status).toBe(422);
    const e1 = await fl.a.post(`/api/contracts/${cid}/time`, { workDate: today(), hours: 6, memo: "Built the API" });
    expect(e1.status).toBe(201);
    const over = await fl.a.post(`/api/contracts/${cid}/time`, { workDate: today(), hours: 4.25, memo: "Too much" });
    expect(over.status).toBe(422); expect(over.data.error).toMatch(/10 hours/);
    expect((await fl.a.post(`/api/contracts/${cid}/time`, { workDate: today(), hours: 2.5, memo: "Wrote tests" })).status).toBe(201);
    expect((await fl.a.patch(`/api/contracts/${cid}/time/${e1.data.entry.id}`, { hours: 5, memo: "Built the API endpoints" })).status).toBe(200);
    const d = await client.a.get(`/api/contracts/${cid}/time`);
    expect(d.status).toBe(200);
    expect(d.data.unsentMinutes).toBe(450);
    expect(d.data.weeks[0].entries.map((e: any) => e.memo)).toContain("Built the API endpoints");
    expect((await other.a.get(`/api/contracts/${cid}/time`)).status).toBe(404);
  });

  it("runs a server-side timer", async () => {
    expect((await fl.a.post(`/api/contracts/${cid}/time/timer`, { action: "stop" })).status).toBe(409);
    expect((await fl.a.post(`/api/contracts/${cid}/time/timer`, { action: "start", memo: "Fixing bugs" })).status).toBe(201);
    expect((await fl.a.post(`/api/contracts/${cid}/time/timer`, { action: "start" })).status).toBe(409);
    expect((await fl.a.get(`/api/contracts/${cid}/time`)).data.timer.memo).toBe("Fixing bugs");
    await pool.query("update time_timers set started_at = now() - interval '30 minutes' where contract_id=$1", [cid]);
    const stop = await fl.a.post(`/api/contracts/${cid}/time/timer`, { action: "stop" });
    expect(stop.status).toBe(200); expect(stop.data.minutes).toBe(30);
    const d = await fl.a.get(`/api/contracts/${cid}/time`);
    expect(d.data.timer).toBeNull(); expect(d.data.unsentMinutes).toBe(480);
  });

  it("sends diary hours with the submission, locks them, and frees them on a revision", async () => {
    const f = new FormData(); f.append("message", "This week's work"); f.append("fromDiary", "1");
    const s = await fl.a.req("POST", `/api/contracts/${cid}/submissions`, f);
    expect(s.status).toBe(201);
    const sub = (await pool.query("select hours from work_submissions where id=$1", [s.data.submission.id])).rows[0];
    expect(Number(sub.hours)).toBe(8);
    const entry = (await pool.query("select id from time_entries where contract_id=$1 limit 1", [cid])).rows[0].id;
    expect((await fl.a.del(`/api/contracts/${cid}/time/${entry}`)).status).toBe(409);
    expect((await client.a.post(`/api/contracts/${cid}/submissions/${s.data.submission.id}`, { approve: false, feedback: "Please split the API hours" })).status).toBe(200);
    expect((await fl.a.get(`/api/contracts/${cid}/time`)).data.unsentMinutes).toBe(480);
    expect((await fl.a.del(`/api/contracts/${cid}/time/${entry}`)).status).toBe(200);
    const page = await fetch(`${BASE}/dashboard/contracts/${cid}`, { headers: { Cookie: client.a.cookie } });
    expect(await page.text()).toContain("Work diary");
  });
});

describe("Phone check", () => {
  it("sends a code, limits wrong tries and verifies the number", async () => {
    expect((await fl.a.post("/api/me/phone/send", { phone: "12345" })).status).toBe(422);
    const sent = await fl.a.post("/api/me/phone/send", { phone: "0911 234 567" });
    expect(sent.status).toBe(200); expect(sent.data.phone).toBe("+251911234567");
    // The real code went by SMS (logged in tests); put a known one in its place.
    await pool.query("update phone_codes set code_hash=$2 where user_id=$1", [fl.id, createHash("sha256").update(`${fl.id}:123456`).digest("hex")]);
    expect((await fl.a.post("/api/me/phone/verify", { code: "000000" })).status).toBe(422);
    expect((await fl.a.post("/api/me/phone/verify", { code: "123456" })).status).toBe(200);
    const u = (await pool.query("select phone, phone_verified_at, phone_verified_number from users where id=$1", [fl.id])).rows[0];
    expect(u.phone).toBe("+251911234567"); expect(u.phone_verified_at).not.toBeNull();
    expect((await new Agent().get(`/api/freelancers/${fl.id}`)).data.rep.phoneVerified).toBe(true);
    // Changing the number in account settings removes the check.
    expect((await fl.a.patch("/api/me/account", { fullName: "Trust Freelancer", phone: "+251922000000", country: "Ethiopia", city: "Addis Ababa" })).status).toBe(200);
    expect((await pool.query("select phone_verified_at from users where id=$1", [fl.id])).rows[0].phone_verified_at).toBeNull();
  });

  it("locks the code after five wrong tries", async () => {
    expect((await other.a.post("/api/me/phone/send", { phone: "+251 911 000 111" })).status).toBe(200);
    for (let i = 0; i < 5; i++) expect((await other.a.post("/api/me/phone/verify", { code: "999999" })).status).toBe(422);
    expect((await other.a.post("/api/me/phone/verify", { code: "999999" })).status).toBe(410);
  });

  it("lets an administrator confirm a phone after calling", async () => {
    expect((await other.a.post(`/api/admin/users/${other.id}/phone`, { verified: true })).status).toBe(403);
    await pool.query("update users set phone='0933445566' where id=$1", [other.id]);
    expect((await admin.post(`/api/admin/users/${other.id}/phone`, { verified: true })).status).toBe(200);
    expect((await pool.query("select phone_verified_number from users where id=$1", [other.id])).rows[0].phone_verified_number).toBe("+251933445566");
  });
});

describe("ID check", () => {
  const upload = (a: Agent, withSelfie = true) => {
    const f = new FormData(); f.append("docType", "national_id"); f.append("nameOnDoc", "Trust Other");
    f.append("front", new Blob([PNG], { type: "image/png" }), "front.png");
    if (withSelfie) f.append("selfie", new Blob([PNG], { type: "image/png" }), "selfie.png");
    return a.req("POST", "/api/me/id-verification", f);
  };
  it("accepts an ID with a selfie, keeps the pictures private and deletes them after approval", async () => {
    expect((await upload(other.a, false)).status).toBe(422);
    const pdf = new FormData(); pdf.append("docType", "passport"); pdf.append("nameOnDoc", "Trust Other");
    pdf.append("front", new Blob([Buffer.from("%PDF-1.4\n%x\n")], { type: "application/pdf" }), "id.pdf"); pdf.append("selfie", new Blob([PNG], { type: "image/png" }), "s.png");
    expect((await other.a.req("POST", "/api/me/id-verification", pdf)).status).toBe(415); // pictures only
    const r = await upload(other.a);
    expect(r.status).toBe(201);
    expect((await upload(other.a)).status).toBe(409); // one pending at a time
    const id = r.data.verification.id;
    expect((await other.a.get("/api/me/id-verification")).data.verification.status).toBe("pending");
    // Only administrators can see the pictures.
    expect((await other.a.get(`/api/admin/id-verifications/${id}/file/front`)).status).toBe(403);
    const img = await fetch(`${BASE}/api/admin/id-verifications/${id}/file/front`, { headers: { Cookie: admin.cookie } });
    expect(img.status).toBe(200); expect(img.headers.get("cache-control")).toContain("no-store");
    expect((await admin.get("/api/admin/id-verifications")).data.pending.map((x: any) => x.id)).toContain(id);
    const keys = (await pool.query("select front_key, selfie_key from id_verifications where id=$1", [id])).rows[0];
    expect((await admin.post(`/api/admin/id-verifications/${id}`, { approve: false })).status).toBe(422); // reason required to reject
    expect((await admin.post(`/api/admin/id-verifications/${id}`, { approve: true })).status).toBe(200);
    const after = (await pool.query("select status, front_key, selfie_key from id_verifications where id=$1", [id])).rows[0];
    expect(after.status).toBe("approved"); expect(after.front_key).toBeNull(); expect(after.selfie_key).toBeNull();
    expect((await pool.query("select count(*)::int as n from stored_files where key = any($1)", [[keys.front_key, keys.selfie_key]])).rows[0].n).toBe(0);
    expect((await fetch(`${BASE}/api/admin/id-verifications/${id}/file/front`, { headers: { Cookie: admin.cookie } })).status).toBe(404);
    expect((await pool.query("select id_verified_at from users where id=$1", [other.id])).rows[0].id_verified_at).not.toBeNull();
    expect((await upload(other.a)).status).toBe(409); // already verified
  });

  it("sends the reason when an ID is rejected, and a new one can be sent", async () => {
    const r = await upload(fl.a);
    expect(r.status).toBe(201);
    expect((await admin.post(`/api/admin/id-verifications/${r.data.verification.id}`, { approve: false, reason: "The photo is too blurry" })).status).toBe(200);
    const v = (await fl.a.get("/api/me/id-verification")).data.verification;
    expect(v.status).toBe("rejected"); expect(v.rejectReason).toBe("The photo is too blurry");
    expect((await upload(fl.a)).status).toBe(201);
  });
});
