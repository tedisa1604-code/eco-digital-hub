/**
 * Stage 7 (mobile app): installable app (manifest, icons, service worker, offline page, app page) and phone push notifications.
 * Push tests need TEST_PUSH=1 and the server started with NODE_EXTRA_CA_CERTS=/tmp/pushmock/cert.pem (a local HTTPS "push service").
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createServer, type Server } from "node:https";
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { Agent, BASE, pool, registerVerified, run } from "./helpers";

describe("Installable app", () => {
  it("serves a valid manifest with installable icons and shortcuts", async () => {
    const r = await new Agent().get("/manifest.webmanifest");
    expect(r.status).toBe(200);
    const m = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
    expect(m).toMatchObject({ name: "Eco Digital Hub", display: "standalone", start_url: "/?source=app", theme_color: "#087C69" });
    for (const size of ["192x192", "512x512"]) {
      expect(m.icons.some((i: { sizes: string; purpose: string }) => i.sizes === size && i.purpose === "any")).toBe(true);
      expect(m.icons.some((i: { sizes: string; purpose: string }) => i.sizes === size && i.purpose === "maskable")).toBe(true);
    }
    for (const i of [...m.icons, ...m.screenshots]) expect((await new Agent().req("GET", i.src)).status).toBe(200);
    expect(m.shortcuts.length).toBeGreaterThanOrEqual(3);
  });
  it("serves the service worker uncached, plus the offline and app pages; pages link the manifest", async () => {
    const sw = await new Agent().req("GET", "/sw.js");
    expect(sw.status).toBe(200);
    expect(sw.headers.get("cache-control")).toContain("no-cache");
    expect(sw.data).toContain("showNotification");
    expect((await new Agent().get("/offline")).status).toBe(200);
    const app = await new Agent().get("/app");
    expect(app.status).toBe(200); expect(app.data).toContain("Install");
    const home = await new Agent().get("/");
    expect(home.data).toContain('rel="manifest"'); expect(home.data).toContain("apple-touch-icon");
    expect(home.data).toContain('href="/app"');
  });
  it("gives iPhone visitors their own install steps first, and keeps the iPhone status bar clear of the page", async () => {
    const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    const order = (html: string) => html.indexOf("How to install on iPhone</h2>") - html.indexOf("How to install on Android</h2>");
    const iphone = await fetch(`${BASE}/app`, { headers: { "user-agent": ua } }).then((r) => r.text());
    const other = (await new Agent().get("/app")).data as string;
    for (const html of [iphone, other]) { expect(html).toContain("How to install on iPhone</h2>"); expect(html).toContain("How to install on Android</h2>"); }
    expect(order(iphone)).toBeLessThan(0);
    expect(order(other)).toBeGreaterThan(0);
    expect(iphone).toContain('name="apple-mobile-web-app-status-bar-style" content="default"');
  });
});

const PUSH = process.env.TEST_PUSH === "1" && existsSync("/tmp/pushmock/cert.pem");
describe.skipIf(!PUSH)("Phone notifications", () => {
  let server: Server; const got: { path: string; headers: Record<string, unknown>; bytes: number }[] = [];
  let user: Awaited<ReturnType<typeof registerVerified>>;
  const device = () => ({ p256dh: (() => { const e = createECDH("prime256v1"); e.generateKeys(); return e.getPublicKey().toString("base64url"); })(), auth: randomBytes(16).toString("base64url") });

  beforeAll(async () => {
    server = createServer({ key: readFileSync("/tmp/pushmock/key.pem"), cert: readFileSync("/tmp/pushmock/cert.pem") }, (req, res) => {
      let n = 0; req.on("data", (c) => (n += c.length));
      req.on("end", () => { got.push({ path: req.url ?? "", headers: req.headers, bytes: n }); res.statusCode = req.url?.includes("gone") ? 410 : 201; res.end(); });
    });
    await new Promise<void>((r) => server.listen(3198, r));
    user = await registerVerified("freelancer", "Push Tester");
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));
  const wait = async (f: () => boolean) => { for (let i = 0; i < 40 && !f(); i++) await new Promise((r) => setTimeout(r, 150)); };

  it("gives out a public key, requires sign-in, and validates subscriptions", async () => {
    const k = await new Agent().get("/api/push");
    expect(k.status).toBe(200); expect(k.data.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect((await new Agent().get("/api/push")).data.publicKey).toBe(k.data.publicKey); // stable
    expect((await new Agent().post("/api/push", { endpoint: "https://localhost:3198/x", keys: device() })).status).toBe(401);
    expect((await user.a.post("/api/push", { endpoint: "http://localhost:3198/x", keys: device() })).status).toBe(422);
    const row = (await pool.query("select value from app_settings where key='vapid'")).rows[0];
    if (row) expect(JSON.parse(row.value).privateKey).toBeTruthy(); // stored server-side only
    expect(JSON.stringify(k.data)).not.toContain("privateKey");
  });

  it("subscribing sends an encrypted, signed welcome; later notifications reach the phone; dead devices are removed", async () => {
    const ep = `https://localhost:3198/dev-${run}`;
    expect((await user.a.post("/api/push", { endpoint: ep, keys: device() })).status).toBe(200);
    await wait(() => got.some((g) => g.path === `/dev-${run}`));
    const welcome = got.find((g) => g.path === `/dev-${run}`)!;
    expect(String(welcome.headers.authorization)).toMatch(/^vapid t=.+, k=.+/);
    expect(welcome.headers["content-encoding"]).toBe("aes128gcm");
    expect(welcome.bytes).toBeGreaterThan(50);

    // A real activity: a client publishes a job matching this freelancer's skill -> job-match notification -> phone.
    expect((await user.a.put("/api/me/freelancer-profile", { title: "Mobile developer", rateCurrency: "ETB", availability: "full_time", skills: ["Flutter"], languages: [], categoryIds: [] })).status).toBe(200);
    const before = got.filter((g) => g.path === `/dev-${run}`).length;
    const client = await registerVerified("client", "Push Client");
    const categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
    expect((await client.a.post("/api/jobs", { title: `Flutter app ${run}`, description: "Build a small Flutter app for our shop with a product list and orders.",
      categoryId, skills: ["Flutter"], projectType: "fixed", budgetMin: 1000, budgetMax: 3000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 })).status).toBe(201);
    await wait(() => got.filter((g) => g.path === `/dev-${run}`).length > before);
    expect(got.filter((g) => g.path === `/dev-${run}`).length).toBeGreaterThan(before);

    // A device the push service says is gone (410) is forgotten.
    const dead = `https://localhost:3198/gone-${run}`;
    expect((await user.a.post("/api/push", { endpoint: dead, keys: device() })).status).toBe(200);
    await wait(() => got.some((g) => g.path === `/gone-${run}`));
    for (let i = 0; i < 20; i++) { if (!(await pool.query("select 1 from push_subscriptions where endpoint=$1", [dead])).rowCount) break; await new Promise((r) => setTimeout(r, 150)); }
    expect((await pool.query("select 1 from push_subscriptions where endpoint=$1", [dead])).rowCount).toBe(0);

    // Turning it off removes the device; others can't remove someone else's device.
    const other = await registerVerified("client", "Push Other");
    await other.a.req("DELETE", "/api/push", { endpoint: ep });
    expect((await pool.query("select 1 from push_subscriptions where endpoint=$1", [ep])).rowCount).toBe(1);
    expect((await user.a.req("DELETE", "/api/push", { endpoint: ep })).status).toBe(200);
    expect((await pool.query("select 1 from push_subscriptions where endpoint=$1", [ep])).rowCount).toBe(0);
  });
});
