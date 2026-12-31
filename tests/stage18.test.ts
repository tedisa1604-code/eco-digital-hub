/** "Finish your profile" reminders: who gets them, when, how often, and in which language. */
import { describe, it, expect, beforeAll } from "vitest";
import { pool, registerVerified, BASE } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
let empty: U, full: U, young: U, off: U, unverified: U, client: U;
const cron = async () => { const r = await fetch(`${BASE}/api/cron/deadlines`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } }); expect(r.status).toBe(200); };
const got = async (u: U) => (await pool.query("select title, body, link from notifications where user_id=$1 and type='profile.reminder' order by created_at", [u.id])).rows;
const back = (col: string, days: string, ids: string[]) => pool.query(`update users set ${col} = now() - $1::interval where id = any($2)`, [days, ids]);

beforeAll(async () => {
  [empty, full, young, off, unverified] = [await registerVerified("freelancer", "Hana Tesfaye"), await registerVerified("freelancer", "Full Profile"), await registerVerified("freelancer", "New Today"), await registerVerified("freelancer", "Not Available"), await registerVerified("freelancer", "No Email Yet")];
  client = await registerVerified("client", "A Client");
  const mine = [empty, full, young, off, unverified, client].map((u) => u.id);
  await pool.query("update users set profile_reminders = 2 where not (id = any($1))", [mine]); // leave accounts of other tests alone
  const cat = (await pool.query("select id from categories limit 1")).rows[0].id;
  const p = { title: "Video editor", bio: "I edit wedding, music and business videos for clients in Ethiopia and abroad.", rateCurrency: "ETB", availability: "full_time", skills: ["Video Editing", "Premiere Pro", "Color Grading"], languages: [], categoryIds: [cat] };
  expect((await full.a.put("/api/me/freelancer-profile", p)).status).toBe(200);
  await pool.query("update users set avatar_url='/x.png' where id=$1", [full.id]);
  expect((await off.a.put("/api/me/freelancer-profile", { ...p, bio: "", availability: "unavailable" })).status).toBe(200);
  await pool.query("update users set email_verified_at=null where id=$1", [unverified.id]);
  await pool.query("update users set preferred_language='en' where id = any($1)", [mine]);
  await back("created_at", "25 hours", [empty, full, off, unverified, client].map((u) => u.id));
});

describe("Finish-your-profile reminders", () => {
  it("go once, a day after joining, only to freelancers with something missing", async () => {
    await Promise.all([cron(), cron(), cron()]); // even several runs at once
    const [r, ...more] = await got(empty);
    expect(more).toHaveLength(0);
    expect(r).toEqual({ title: "Finish your profile so clients can find you", link: "/dashboard/freelancer/profile",
      body: "Hi Hana, clients look at your profile before they hire. Yours still needs:\n• Professional title\n• Biography (50+ characters)\n• At least 3 skills\n• Profile picture\nIt takes about 5 minutes." });
    for (const u of [full, young, off, unverified, client]) expect(await got(u)).toHaveLength(0);
  });
  it("go a second and last time 4 days later, listing only what is still missing, in the member's language", async () => {
    await back("profile_reminded_at", "3 days", [empty.id]); await cron(); expect(await got(empty)).toHaveLength(1);
    await pool.query("update users set preferred_language='am', avatar_url='/x.png' where id=$1", [empty.id]);
    await back("profile_reminded_at", "97 hours", [empty.id]); await cron();
    const l = await got(empty); expect(l).toHaveLength(2);
    expect(l[1].title).toBe("ፕሮፋይልዎ ገና አልተጠናቀቀም"); expect(l[1].body).toContain("ሰላም Hana"); expect(l[1].body.match(/•/g)).toHaveLength(3); expect(l[1].body).not.toMatch(/\$|completion|\{/);
    await back("profile_reminded_at", "60 days", [empty.id]); await cron(); expect(await got(empty)).toHaveLength(2);
  });
  it("stop when the profile is finished in between", async () => {
    await pool.query("update users set avatar_url=null where id=$1", [full.id]); await cron(); expect(await got(full)).toHaveLength(1);
    await pool.query("update users set avatar_url='/x.png' where id=$1", [full.id]);
    await back("profile_reminded_at", "10 days", [full.id]); await cron(); expect(await got(full)).toHaveLength(1);
  });
});
