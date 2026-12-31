/** Letting the database rest: the keep-awake visit, Render's own checks and the night pause. */
import { describe, it, expect } from "vitest";
import { nightInEthiopia } from "../src/lib/night";
const B = process.env.APP_URL ?? "http://localhost:3100";
describe("Keeping the site awake without waking the database", () => {
  it("answers the keep-awake visit and Render's checks; visitors still get the home page", async () => {
    expect(await (await fetch(`${B}/api/ping`)).json()).toEqual({ status: "ok" });
    expect(await (await fetch(B, { headers: { "User-Agent": "Render/1.0" } })).text()).toBe("ok");
    expect(await (await fetch(B)).text()).toContain("I want to hire");
  });
  it("pauses from midnight to 6 am in Ethiopia", () => {
    const at = (utc: string) => nightInEthiopia(new Date(`2027-01-05T${utc}:00Z`));
    expect([at("20:59"), at("21:00"), at("02:59"), at("03:00"), at("12:00")]).toEqual([false, true, true, false, false]);
  });
});
