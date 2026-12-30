/** Cookie message: shown until a choice is made, and the optional invite cookie follows that choice. */
import { describe, expect, it } from "vitest";
import { Agent, PW, pool, registerVerified, run } from "./helpers";

const cookiesOf = (r: { headers: Headers }) => r.headers.getSetCookie().join("\n");

describe("Cookie choice", () => {
  it("asks new visitors and stops asking after a choice", async () => {
    expect((await new Agent().get("/")).data).toContain('class="edh-consent');
    for (const c of ["all", "essential"]) { const a = new Agent(); a.cookie = `edh_consent=${c}`; expect((await a.get("/")).data).not.toContain('class="edh-consent'); }
  });
  it("saves the invite code only on accept, and removes it on 'only necessary'", async () => {
    const yes = cookiesOf(await new Agent().post("/api/consent", { choice: "all", ref: "ABCD2345" }));
    expect(yes).toContain("edh_consent=all"); expect(yes).toContain("edh_ref=ABCD2345");
    const a = new Agent(); a.cookie = "edh_ref=ABCD2345";
    const no = cookiesOf(await a.post("/api/consent", { choice: "essential", ref: "ABCD2345" }));
    expect(no).toContain("edh_consent=essential"); expect(no).toMatch(/edh_ref=;/);
  });
  it("rejects other values", async () => { expect((await new Agent().post("/api/consent", { choice: "maybe" })).status).toBe(422); });
  it("credits the inviter from the sign-up link even without the cookie", async () => {
    const inviter = await registerVerified("client", "Link Inviter");
    const code = ((await inviter.a.get("/dashboard/invite")).data as string).match(/register\?ref=([A-Z0-9]{8})/)![1];
    const email = `link-${run}@test.example`;
    const r = await new Agent().post("/api/auth/register", { role: "client", fullName: "Link Friend", email, password: PW, country: "Ethiopia", acceptTerms: true, ref: code });
    expect(r.status).toBe(201);
    expect((await pool.query("select referred_by from users where id=$1", [r.data.id])).rows[0].referred_by).toBe(inviter.id);
  });
});
