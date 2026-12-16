/** Phase 2 (audit): work location + filters, featured jobs, interview scheduling, admin analytics and Excel export. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
const admin = new Agent();
let client: U, fl: U, categoryId: number;
const job = (a: Agent, extra: Record<string, unknown>) => a.post("/api/jobs", { title: `Location job ${run} ${Math.random().toString(36).slice(2, 6)}`,
  description: "A complete description of the work needed for the location test job.", categoryId, skills: ["Testing"], projectType: "fixed",
  budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1, ...extra });

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
  expect((await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })).status).toBe(200);
  client = await registerVerified("client", "Phase Two Client");
  fl = await registerVerified("freelancer", "Phase Two Freelancer");
  await fl.a.put("/api/me/freelancer-profile", { title: "Developer", rateCurrency: "ETB", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [] });
});

describe("Work location", () => {
  it("on-site jobs need a city; search filters by arrangement and city; Google data matches", async () => {
    expect((await job(client.a, { workArrangement: "onsite" })).status).toBe(422);
    const on = await job(client.a, { workArrangement: "onsite", workCity: `Mekelle${run}`, workCountry: "Ethiopia" });
    expect(on.status).toBe(201);
    const remote = await job(client.a, {});
    expect((await pool.query("select work_arrangement, work_city from jobs where id=$1", [remote.data.job.id])).rows[0]).toEqual({ work_arrangement: "remote", work_city: null });
    const list = (await new Agent().get(`/jobs?work=onsite&city=Mekelle${run}`)).data as string;
    expect(list).toContain(on.data.job.id); expect(list).not.toContain(remote.data.job.id);
    expect((await new Agent().get(`/jobs?work=remote`)).data).not.toContain(on.data.job.id);
    const page = (await new Agent().get(`/jobs/${on.data.job.id}`)).data as string;
    expect(page).toContain(`Mekelle${run}, Ethiopia`);
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)![1]);
    expect(ld.jobLocation.address.addressLocality).toBe(`Mekelle${run}`); expect(ld.jobLocationType).toBeUndefined();
    // Editing to remote clears the city.
    const edit = await client.a.patch(`/api/jobs/${on.data.job.id}`, { title: "Now remote job title", description: "A complete description of the work needed for the location test job.", categoryId, skills: ["Testing"], projectType: "fixed",
      budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", freelancersNeeded: 1, workArrangement: "remote", workCity: "Ignored" });
    expect(edit.status).toBe(200);
    expect((await pool.query("select work_arrangement, work_city from jobs where id=$1", [on.data.job.id])).rows[0]).toEqual({ work_arrangement: "remote", work_city: null });
  });
});

describe("Featured jobs", () => {
  it("only admins feature open jobs; featured jobs come first and are marked", async () => {
    const j = (await job(client.a, {})).data.job.id;
    expect((await client.a.post(`/api/admin/jobs/${j}/feature`, { days: 7 })).status).toBe(403);
    expect((await admin.post(`/api/admin/jobs/${j}/feature`, { days: 7 })).status).toBe(200);
    const first = ((await new Agent().get("/jobs")).data as string).match(/href="\/jobs\/([0-9a-f-]{36})"/)![1];
    const featuredIds = (await pool.query("select id from jobs where featured_until > now()")).rows.map((r) => r.id);
    expect(featuredIds).toContain(first);
    expect((await new Agent().get("/jobs")).data).toContain("Featured");
    expect((await admin.post(`/api/admin/jobs/${j}/feature`, { days: 0 })).status).toBe(200);
    await client.a.post(`/api/jobs/${j}/status`, { status: "closed" });
    expect((await admin.post(`/api/admin/jobs/${j}/feature`, { days: 7 })).status).toBe(409);
  });
});

describe("Interviews", () => {
  it("client schedules (Ethiopia time); freelancer confirms; calendar file; reminders once; access limited to the two people", async () => {
    const j = (await job(client.a, {})).data.job.id;
    const p = (await fl.a.post(`/api/jobs/${j}/proposals`, { coverLetter: "I can deliver this quickly and to a high standard. ".repeat(2), bidAmount: 3000, deliveryDays: 10, answers: [] })).data.proposal.id;
    const local = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Addis_Ababa", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(Date.now() + ms)).replace(" ", "T");
    const at = local(60 * 60_000); // in 1 hour
    expect((await fl.a.post(`/api/proposals/${p}/interviews`, { scheduledAt: at, meetingType: "phone", meetingDetails: "+251911000000" })).status).toBe(403);
    expect((await client.a.post(`/api/proposals/${p}/interviews`, { scheduledAt: local(60_000), meetingType: "phone", meetingDetails: "+251911000000" })).status).toBe(422); // too soon
    expect((await client.a.post(`/api/proposals/${p}/interviews`, { scheduledAt: at, meetingType: "video", meetingDetails: "not a link" })).status).toBe(422);
    const r = await client.a.post(`/api/proposals/${p}/interviews`, { scheduledAt: at, durationMinutes: 45, meetingType: "video", meetingDetails: "https://meet.google.com/abc-defg-hij", notes: "Bring your portfolio" });
    expect(r.status).toBe(201);
    const id = r.data.interview.id;
    const row = (await pool.query("select scheduled_at, status, response from interviews where id=$1", [id])).rows[0];
    expect(Math.abs(new Date(row.scheduled_at).getTime() - (Date.now() + 3600_000))).toBeLessThan(120_000); // EAT interpreted correctly
    expect((await pool.query("select status from proposals where id=$1", [p])).rows[0].status).toBe("interviewing");
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='interview.invited'", [fl.id])).rows[0].n).toBe(1);
    expect((await fl.a.get("/dashboard/interviews")).data).toContain("https://meet.google.com/abc-defg-hij");
    expect((await client.a.post(`/api/interviews/${id}`, { action: "accept" })).status).toBe(403);
    expect((await fl.a.post(`/api/interviews/${id}`, { action: "decline" })).status).toBe(422); // needs a note
    expect((await fl.a.post(`/api/interviews/${id}`, { action: "accept" })).status).toBe(200);
    const cal = await fl.a.req("GET", `/api/interviews/${id}/ics`);
    expect(cal.status).toBe(200); expect(cal.headers.get("content-type")).toContain("text/calendar"); expect(cal.data).toContain("BEGIN:VEVENT");
    const stranger = await registerVerified("freelancer", "Interview Stranger");
    expect((await stranger.a.req("GET", `/api/interviews/${id}/ics`)).status).toBe(404);
    expect((await stranger.a.post(`/api/interviews/${id}`, { action: "cancel" })).status).toBe(404);
    // Reminder: the hourly runner sends once for interviews starting within 2 hours.
    await pool.query("update interviews set reminder_sent_at=null where id=$1", [id]);
    await fetch(`${process.env.TEST_BASE_URL ?? "http://localhost:3100"}/api/cron/deadlines`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
    const rem = async () => (await pool.query("select count(*)::int n from notifications where type='interview.reminder' and user_id in ($1,$2)", [client.id, fl.id])).rows[0].n;
    expect(await rem()).toBe(2);
    await fetch(`${process.env.TEST_BASE_URL ?? "http://localhost:3100"}/api/cron/deadlines`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(await rem()).toBe(2);
    expect((await client.a.post(`/api/interviews/${id}`, { action: "cancel", note: "Something came up" })).status).toBe(200);
    expect((await client.a.post(`/api/interviews/${id}`, { action: "complete" })).status).toBe(409);
  });
});

describe("Admin analytics and Excel", () => {
  it("shows monthly charts with a table view and real figures; exports real Excel files to admins only", async () => {
    const page = (await admin.get("/admin")).data as string;
    expect(page).toContain("Monthly activity (last 12 months)"); expect(page).toContain("Show the numbers as a table"); expect(page).toContain("Payouts waiting");
    for (const type of ["payments", "payouts", "disputes", "users"]) {
      const r = await fetch(`${process.env.TEST_BASE_URL ?? "http://localhost:3100"}/api/admin/export/${type}?format=xlsx`, { headers: { Cookie: admin.cookie, Origin: admin.origin } });
      expect(r.status).toBe(200);
      expect(r.headers.get("content-type")).toContain("spreadsheetml");
      const buf = Buffer.from(await r.arrayBuffer());
      expect(buf.subarray(0, 2).toString()).toBe("PK"); // a real .xlsx (zip) file
    }
    expect((await client.a.req("GET", "/api/admin/export/payments?format=xlsx")).status).toBe(403);
  });
});
