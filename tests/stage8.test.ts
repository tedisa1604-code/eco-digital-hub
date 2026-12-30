/** Stage 8: invite links, profile/job view counts, earnings and spending summaries. */
import { describe, it, expect } from "vitest";
import { Agent, BASE, pool, registerVerified, run, PW, issueToken } from "./helpers";

describe("Invite friends", () => {
  it("gives each member a stable code, remembers ?ref= visits, credits confirmed signups and notifies the inviter", async () => {
    const inviter = await registerVerified("freelancer", "Inviter Person");
    const page = await inviter.a.get("/dashboard/invite");
    expect(page.status).toBe(200);
    const code = (page.data as string).match(/register\?ref=([A-Z0-9]{8})/)![1];
    expect((await inviter.a.get("/dashboard/invite")).data).toContain(`ref=${code}`); // stable

    // The invite cookie is optional: nothing is saved until the visitor accepts cookies, then it lasts 30 days.
    expect((await new Agent().req("GET", `/register?ref=${code}`)).headers.get("set-cookie") ?? "").not.toContain("edh_ref");
    const accepted = new Agent(); accepted.cookie = "edh_consent=all";
    const visit = await accepted.req("GET", `/register?ref=${code}`);
    expect(visit.headers.get("set-cookie")).toMatch(new RegExp(`edh_ref=${code}.*Max-Age=2592000`, "i"));

    // Friend registers carrying the cookie.
    const friend = new Agent(); friend.cookie = `edh_ref=${code}`;
    const email = `friend-${run}@test.example`;
    const r = await friend.post("/api/auth/register", { role: "client", fullName: "Friend Example", email, password: PW, country: "Ethiopia", city: "Mekelle", acceptTerms: true });
    expect(r.status).toBe(201);
    expect((await pool.query("select referred_by from users where id=$1", [r.data.id])).rows[0].referred_by).toBe(inviter.id);
    let p = (await inviter.a.get("/dashboard/invite")).data as string;
    expect(p).toContain("Friend E.");            // first name + initial only
    expect(p).not.toContain("Friend Example");
    expect(p).toContain("Waiting for email confirmation");
    // Not counted, and no notification, until the email is confirmed.
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='referral.joined'", [inviter.id])).rows[0].n).toBe(0);
    expect((await friend.post("/api/auth/verify-email", { token: await issueToken(email, "email_verification") })).status).toBe(200);
    expect((await pool.query("select count(*)::int n from notifications where user_id=$1 and type='referral.joined'", [inviter.id])).rows[0].n).toBe(1);
    // Earlier local test runs this month leave other inviters on the top-10 board; clear them (local test database only).
    await pool.query("update users set referred_by = null where referred_by is not null and referred_by <> $1", [inviter.id]);
    p = (await inviter.a.get("/dashboard/invite")).data as string;
    expect(p).toMatch(/Inviter P\.[\s\S]*\(you\)/); // on this month's leaderboard

    // Bogus or unknown codes are ignored.
    const odd = new Agent(); odd.cookie = "edh_ref=NOPE0000";
    const r2 = await odd.post("/api/auth/register", { role: "client", fullName: "No Ref", email: `noref-${run}@test.example`, password: PW, country: "Ethiopia", city: "Adama", acceptTerms: true });
    expect((await pool.query("select referred_by from users where id=$1", [r2.data.id])).rows[0].referred_by).toBeNull();
  });
});

describe("View counts", () => {
  it("counts each visitor once a day, ignores the owner and bots, and shows the count only to the owner", async () => {
    const fl = await registerVerified("freelancer", "Viewed Freelancer");
    await fl.a.put("/api/me/freelancer-profile", { title: "Data analyst", rateCurrency: "ETB", availability: "full_time", skills: ["Excel"], languages: [], categoryIds: [] });
    const count = async () => (await pool.query("select coalesce(sum(views),0)::int n from entity_views where entity_type='freelancer' and entity_id=$1", [fl.id])).rows[0].n;
    const v1 = new Agent(); v1.ip = "10.9.8.7";
    await v1.get(`/freelancers/${fl.id}`); await v1.get(`/freelancers/${fl.id}`); // same visitor twice
    expect(await count()).toBe(1);
    const v2 = new Agent(); v2.ip = "10.9.8.8"; await v2.get(`/freelancers/${fl.id}`);
    expect(await count()).toBe(2);
    await fl.a.get(`/freelancers/${fl.id}`); // owner
    expect(await count()).toBe(2);
    const bot = await fetch(`${BASE}/freelancers/${fl.id}`, { headers: { "User-Agent": "Googlebot/2.1", "X-Forwarded-For": "10.1.1.1" } });
    expect(bot.status).toBe(200);
    expect(await count()).toBe(2);
    const dash = (await fl.a.get("/dashboard/freelancer")).data as string;
    expect(dash).toContain("Profile views");
    expect(dash).toMatch(/>2<\/span> <span[^>]*>in the last 7 days/);
  });
});
