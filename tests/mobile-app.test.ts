/** Phone app view for signed-in people: tab bar, job feed tabs, "open to work" switch and app start page. */
import { beforeAll, describe, expect, it } from "vitest";
import { Agent, BASE, pool, registerVerified } from "./helpers";

type Member = Awaited<ReturnType<typeof registerVerified>>;
let f: Member, c: Member;
beforeAll(async () => {
  [f, c] = await Promise.all([registerVerified("freelancer", "App Freelancer"), registerVerified("client", "App Client")]);
});

describe("Phone app view", () => {
  it("shows the tab bar to freelancers and clients, on the dashboard and on job pages", async () => {
    const fr = (await f.a.get("/dashboard/freelancer")).data as string;
    expect(fr).toContain("app-dark");
    for (const h of ["/dashboard/freelancer/proposals", "/dashboard/contracts", "/dashboard/messages", "/dashboard/notifications"]) expect(fr).toContain(`href="${h}"`);
    expect((await c.a.get("/dashboard/client")).data).toContain("app-dark");
    expect((await f.a.get("/jobs")).data).toContain("app-dark");
  });
  it("leaves the public site unchanged for visitors", async () => {
    for (const p of ["/", "/jobs", "/freelancers"]) expect((await new Agent().get(p)).data).not.toContain("app-dark");
  });
  it("shows only the freelancer's own pending invitations in the invitations tab", async () => {
    const title = `Invited job ${Date.now()}`;
    const { rows: [cat] } = await pool.query("select id from categories limit 1");
    const { rows: [job] } = await pool.query(
      `insert into jobs (client_id, category_id, title, description, project_type, budget_min, budget_max, currency, experience_level, duration, status, published_at)
       values ($1,$2,$3,'A job used to test invitations.','fixed',1000,2000,'ETB','entry','lt_1_month','open',now()) returning id`, [c.id, cat.id, title]);
    expect((await f.a.get("/dashboard/freelancer?tab=invited")).data).not.toContain(title);
    await pool.query("insert into invitations (job_id, freelancer_id, client_id) values ($1,$2,$3)", [job.id, f.id, c.id]);
    expect((await f.a.get("/dashboard/freelancer?tab=invited")).data).toContain(title);
  });
  it("switches availability without touching the rest of the profile", async () => {
    await pool.query("insert into freelancer_profiles (user_id, title, availability) values ($1,'Translator','part_time') on conflict (user_id) do update set title='Translator', availability='part_time'", [f.id]);
    expect((await f.a.patch("/api/me/freelancer-profile", { availability: "unavailable" })).status).toBe(200);
    const { rows } = await pool.query("select title, availability from freelancer_profiles where user_id=$1", [f.id]);
    expect(rows[0]).toEqual({ title: "Translator", availability: "unavailable" });
    expect((await f.a.patch("/api/me/freelancer-profile", { availability: "sometimes" })).status).toBe(422);
    expect((await c.a.patch("/api/me/freelancer-profile", { availability: "full_time" })).status).toBe(403);
  });
  it("opens the installed app on the dashboard when signed in, and on the home page when not", async () => {
    const r = await f.a.get("/?source=app");
    expect(r.status).toBe(307);
    expect(new URL(r.headers.get("location")!, BASE).pathname).toBe("/dashboard");
    expect((await new Agent().get("/?source=app")).status).toBe(200);
  });
});
