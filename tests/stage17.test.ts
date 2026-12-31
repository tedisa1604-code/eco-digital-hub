/** Ready-made services: publishing, ordering, moderation and privacy; suggested freelancers for a job. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
let client: U, client2: U, fl: U, fresh: U, cat: number, id: string;
const TITLE = `I will design a logo ${run}`;
const svc = (o = {}) => ({ title: TITLE, description: "Two logo ideas, the final files in PNG, SVG and PDF, and the colors used.", categoryId: cat, price: 2000, currency: "ETB", deliveryDays: 5, revisions: 2, ...o });
const order = (u: U, o = {}) => u.a.post(`/api/services/${id}/order`, { brief: "A logo for my coffee shop in Mekelle, green and gold.", price: 2000, currency: "ETB", ...o });
const page = async (p: string, a = new Agent()) => String((await a.get(p)).data).replace(/<!-- -->/g, "");
const prof = (skills: string[]) => ({ title: "Logo designer", rateCurrency: "ETB", availability: "full_time", skills, languages: [], categoryIds: [cat] });

beforeAll(async () => {
  cat = (await pool.query("select id from categories where slug='graphic-design'")).rows[0].id;
  client = await registerVerified("client", "Service Client"); client2 = await registerVerified("client", "Second Client");
  fl = await registerVerified("freelancer", "Service Seller"); fresh = await registerVerified("freelancer", "Empty Profile");
  expect((await fl.a.put("/api/me/freelancer-profile", prof(["Logo Design", "Branding"]))).status).toBe(200);
});

describe("Publishing a service", () => {
  it("needs a freelancer with a profile, clean text and sensible numbers", async () => {
    expect((await client.a.post("/api/me/services", svc())).status).toBe(403);
    expect((await fresh.a.post("/api/me/services", svc())).status).toBe(409);
    for (const bad of [{ price: 0 }, { price: -5 }, { deliveryDays: 0 }, { deliveryDays: 400 }, { revisions: 50 }, { title: "x" }, { currency: "EUR" }, { categoryId: 999999 }, { description: "Call me on 0911 22 33 44 and I will make your logo today." }])
      expect((await fl.a.post("/api/me/services", svc(bad))).status, JSON.stringify(bad)).toBe(422);
    const r = await fl.a.post("/api/me/services", svc()); expect(r.status).toBe(201); id = r.data.id;
  });
  it("shows it in the list, search, its page, the profile, the home page and the sitemap", async () => {
    for (const p of [`/services?q=${run}`, `/services?category=${cat}&sort=price_low`, `/services/${id}`, `/freelancers/${fl.id}`, "/"]) expect(await page(p), p).toContain(TITLE);
    expect(await page(`/services/${id}`)).toContain("ETB 2,060"); // with the client's 3% fee
    expect(await page("/sitemap.xml")).toContain(`/services/${id}`);
    expect(await page("/services?q=%25%25%25nothing")).toContain("No services here yet");
  });
  it("hides it while paused or removed, and only its owner can change it", async () => {
    expect((await fresh.a.patch(`/api/me/services/${id}`, { isActive: false })).status).toBe(404);
    expect((await fresh.a.del?.(`/api/me/services/${id}`) ?? await fresh.a.req("DELETE", `/api/me/services/${id}`)).status).toBe(404);
    expect((await fl.a.patch(`/api/me/services/${id}`, { isActive: false })).status).toBe(200);
    expect((await new Agent().get(`/services/${id}`)).status).toBe(404); expect((await fl.a.get(`/services/${id}`)).status).toBe(200);
    expect((await order(client)).status).toBe(404);
    await fl.a.patch(`/api/me/services/${id}`, { isActive: true });
    await pool.query("delete from rate_limits where key like 'login:%'"); // the other tests share this admin account
    const admin = new Agent(); await admin.post("/api/auth/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    expect((await fl.a.patch(`/api/admin/services/${id}`, { removed: true })).status).toBe(403);
    expect((await admin.patch(`/api/admin/services/${id}`, { removed: true })).status).toBe(200);
    expect(await page(`/services?q=${run}`)).not.toContain(TITLE);
    expect((await fl.a.patch(`/api/me/services/${id}`, { isActive: true })).status).toBe(200); // resuming doesn't undo the removal
    expect((await order(client)).status).toBe(404);
    expect((await admin.patch(`/api/admin/services/${id}`, { removed: false })).status).toBe(200);
  });
});

describe("Ordering", () => {
  let cid: string;
  it("refuses visitors, freelancers, phone numbers, short notes and an outdated price", async () => {
    expect((await new Agent().post(`/api/services/${id}/order`, { brief: "x" })).status).toBe(401);
    expect((await order(fl)).status).toBe(403);
    expect((await order(client, { brief: "Please call me on 0911 22 33 44 about it" })).status).toBe(422);
    expect((await order(client, { brief: "logo" })).status).toBe(422);
    expect((await order(client, { price: 1 })).status).toBe(409);
    expect((await order(client, { currency: "USD" })).status).toBe(409);
  });
  it("becomes a contract offer at the service's price, once at a time, and tells the freelancer", async () => {
    const r = await order(client); expect(r.status).toBe(201); cid = r.data.contract.id;
    expect((await order(client)).status).toBe(409); expect((await order(client2)).status).toBe(201);
    const c = (await pool.query("select *, deadline::text d from contracts where id=$1", [cid])).rows[0];
    expect(c).toMatchObject({ status: "pending_acceptance", amount: "2000.00", currency: "ETB", payment_type: "fixed", revisions: 2, service_id: id, job_id: null });
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and link=$2", [fl.id, `/dashboard/contracts/${cid}`])).rows[0].n).toBe(1);
    expect(await page(`/dashboard/contracts/${cid}`, client.a)).toContain("coffee shop in Mekelle");
  });
  it("starts the delivery days when the freelancer accepts, keeps the agreed price, and the client can then pay", async () => {
    await pool.query("update contracts set created_at = created_at - interval '3 days', deadline = deadline - 3 where id=$1", [cid]); // answered three days later
    await fl.a.patch(`/api/me/services/${id}`, svc({ price: 9000, deliveryDays: 30 }));
    expect((await fl.a.post(`/api/contracts/${cid}/respond`, { accept: true })).status).toBe(200);
    const c = (await pool.query("select amount, status, deadline::text d, ((now() at time zone 'Africa/Addis_Ababa')::date + 5)::text want from contracts where id=$1", [cid])).rows[0];
    expect(c).toMatchObject({ amount: "2000.00", status: "active", d: c.want });
    expect(await page(`/dashboard/contracts/${cid}`, client.a)).toContain("ETB 2,060");
  });
  it("keeps contracts when the service is deleted", async () => {
    expect((await fl.a.req("DELETE", `/api/me/services/${id}`)).status).toBe(200);
    expect((await pool.query("select service_id, title from contracts where id=$1", [cid])).rows[0]).toEqual({ service_id: null, title: TITLE });
  });
});

describe("Suggested freelancers", () => {
  it("shows the client people who fit the job until they are invited", async () => {
    const skill = `Rare skill ${run}`;
    await fl.a.put("/api/me/freelancer-profile", prof([skill, "Logo Design"]));
    const j = await client.a.post("/api/jobs", { title: "Logo for a cafe", description: "We need a simple logo for a new cafe, with the source files.", categoryId: cat, skills: [skill, "Logo Design"], projectType: "fixed",
      budgetMin: 1000, budgetMax: 3000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1, screeningQuestions: [] });
    const p = `/dashboard/client/jobs/${j.data.job.id}`, html = await page(p, client.a);
    const box = html.slice(html.indexOf('id="sg-h"'), html.indexOf('id="pe-h"'));
    expect(box).toContain(fl.id); expect(box).toContain("2 matching skills"); expect(box).not.toContain(fresh.id);
    expect(box.indexOf(fl.id)).toBeLessThan(box.indexOf("</li>")); // best match first
    expect((await client.a.post(`/api/jobs/${j.data.job.id}/invite`, { freelancerId: fl.id })).status).toBe(201);
    expect((await page(p, client.a)).split('id="pe-h"')[0]).not.toContain(fl.id);
  });
});
