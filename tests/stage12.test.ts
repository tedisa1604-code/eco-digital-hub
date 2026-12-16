/** Phase 4 hardening: request size limits, safe links, translated validation on the new Zod, agency list, sitemap, 404 title. */
import http from "node:http";
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, BASE, PNG, pool, registerVerified, run } from "./helpers";

type U = Awaited<ReturnType<typeof registerVerified>>;
let fl: U;
beforeAll(async () => { fl = await registerVerified("freelancer", "Hardening Tester"); });

describe("Request size limits", () => {
  it("rejects a JSON body over 1 MB with 413 and still accepts normal ones", async () => {
    const big = await new Agent().post("/api/auth/login", { email: `big-${run}@example.com`, password: "x".repeat(1_100_000) });
    expect(big.status).toBe(413);
    const normal = await new Agent().post("/api/auth/login", { email: `nobody-${run}@example.com`, password: "wrong-password" });
    expect(normal.status).toBe(401);
  });

  it("rejects a streamed JSON body over 1 MB even without a Content-Length header", async () => {
    // Chunked upload on its own connection: the server stops reading at the limit and answers 413.
    const status = await new Promise<number>((resolve, reject) => {
      const u = new URL(`${BASE}/api/auth/login`);
      const r = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: "POST", agent: false, headers: { Origin: BASE, "Content-Type": "application/json", "Transfer-Encoding": "chunked" } },
        (res) => { resolve(res.statusCode ?? 0); res.resume(); r.destroy(); });
      r.on("error", (e) => { if ((e as NodeJS.ErrnoException).code !== "ECONNRESET" && (e as NodeJS.ErrnoException).code !== "EPIPE") reject(e); });
      r.write('{"email":"a@b.co","password":"');
      const chunk = "x".repeat(64 * 1024);
      for (let i = 0; i < 20; i++) r.write(chunk);
      r.end('"}');
    });
    expect(status).toBe(413);
  });

  it("rejects an upload whose declared size is over the media limit, and still accepts a small image", async () => {
    const fd = new FormData(); fd.set("file", new Blob([PNG], { type: "image/png" }), "a.png");
    expect((await fl.a.req("POST", "/api/me/avatar", fd)).status).toBe(200);
    // Declares 40 MB but sends nothing: the server must answer from the header alone, without waiting to read it.
    const status = await new Promise<number>((resolve, reject) => {
      const u = new URL(`${BASE}/api/me/avatar`);
      const r = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: "POST", agent: false, headers: { Origin: BASE, Cookie: fl.a.cookie, "Content-Type": "multipart/form-data; boundary=x", "Content-Length": String(40 * 1024 * 1024) } },
        (res) => { resolve(res.statusCode ?? 0); r.destroy(); });
      r.on("error", (e) => { if (!(e as NodeJS.ErrnoException).code?.startsWith("ECONNRESET")) reject(e); });
      r.flushHeaders();
    });
    expect(status).toBe(413);
  });
});

describe("Links and validation", () => {
  it("only accepts http(s) portfolio links", async () => {
    for (const url of ["javascript:alert(1)", "data:text/html,hi", "mailto:a@b.co"]) {
      const r = await fl.a.post("/api/me/portfolio", { title: "Bad link", url });
      expect(r.status).toBe(422);
    }
    expect((await fl.a.post("/api/me/portfolio", { title: "Good link", url: "https://example.com/work" })).status).toBe(201);
  });

  it("keeps validation messages translated", async () => {
    const am = new Agent(); am.lang = "am";
    const r = await am.post("/api/auth/register", { email: "not-an-email", password: "x", fullName: "", role: "client", acceptTerms: false });
    expect(r.status).toBe(422);
    const msgs = Object.values(r.data.details as Record<string, string[]>).flat().join(" ");
    expect(msgs).toMatch(/[ሀ-፿]/); // Ethiopic script
    const en = await new Agent().post("/api/auth/register", { email: "not-an-email", password: "x", fullName: "", role: "client", acceptTerms: false });
    expect(JSON.stringify(en.data.details)).toMatch(/valid email/i);
    expect(JSON.stringify(en.data.details)).toMatch(/accept the terms/i);
  });
});

describe("Proposal edits", () => {
  it("editing only the cover letter keeps the screening answers", async () => {
    const client = await registerVerified("client", "Edit Test Client");
    await fl.a.put("/api/me/freelancer-profile", { title: "Designer", rateCurrency: "ETB", availability: "full_time", skills: ["Figma"], languages: [], categoryIds: [] });
    const categoryId = (await pool.query("select id from categories where slug='web-development'")).rows[0].id;
    const j = await client.a.post("/api/jobs", { title: `Edit test job ${run}`, description: "A complete description of the work needed for the edit test job.",
      categoryId, skills: ["Figma"], projectType: "fixed", budgetMin: 1000, budgetMax: 5000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month",
      publish: true, screeningQuestions: ["Which tools do you use?"] });
    expect(j.status).toBe(201);
    const letter = "I design clean, accessible websites and can start this week. ".repeat(2);
    const p = await fl.a.post(`/api/jobs/${j.data.job.id}/proposals`, { coverLetter: letter, bidAmount: 3000, deliveryDays: 10, answers: ["Figma and Webflow"] });
    expect(p.status).toBe(201);
    const id = p.data.proposal.id;
    expect((await fl.a.patch(`/api/proposals/${id}`, { coverLetter: letter + "Updated." })).status).toBe(200);
    const row = (await pool.query("select answers, cover_letter from proposals where id=$1", [id])).rows[0];
    expect(row.answers).toEqual(["Figma and Webflow"]);
    expect(row.cover_letter).toMatch(/Updated\.$/);
  });
});

describe("Agency list, sitemap and 404", () => {
  it("lists agencies publicly and includes them in the sitemap", async () => {
    const r = await fl.a.post("/api/agencies", { name: `Hardening Studio ${run}`, city: "Mekelle", country: "Ethiopia" });
    expect(r.status).toBe(201);
    const page = await new Agent().get("/agencies");
    expect(page.status).toBe(200);
    expect(page.data).toContain(`Hardening Studio ${run}`);
    const sm = (await new Agent().get("/sitemap.xml")).data as string;
    expect(sm).toContain("/agencies</loc>");
    expect(sm).toContain(`/agencies/${r.data.agency.id}`);
    expect((await new Agent().get("/")).data).toContain('href="/agencies"');
  });

  it("missing pages say 'Page not found' and are not indexed", async () => {
    const r = await new Agent().get(`/no-such-page-${run}`);
    expect(r.status).toBe(404);
    expect(r.data).toMatch(/<title>Page not found/);
    expect(r.data).toMatch(/noindex/);
  });
});

describe("Notifications page", () => {
  it("shows unread and read notifications in separate, labelled groups and marks one as read", async () => {
    await pool.query("delete from notifications where user_id=$1", [fl.id]);
    const ids = (await pool.query(`insert into notifications (user_id, type, title, body) values ($1,'test','Unread one ${run}','x'),($1,'test','Old one ${run}','y') returning id`, [fl.id])).rows.map((r) => r.id as string);
    await pool.query("update notifications set read_at=now() where id=$1", [ids[1]]);
    let html = (await fl.a.get("/dashboard/notifications")).data as string;
    const unreadAt = html.indexOf("Unread (1)"), readAt = html.indexOf(">Read<");
    expect(unreadAt).toBeGreaterThan(-1); expect(readAt).toBeGreaterThan(unreadAt);
    expect(html.indexOf(`Unread one ${run}`)).toBeLessThan(readAt);
    expect(html.indexOf(`Old one ${run}`)).toBeGreaterThan(readAt);
    expect(html).toContain(">New<");
    expect((await fl.a.post("/api/notifications", { ids: [ids[0]] })).status).toBe(200);
    html = (await fl.a.get("/dashboard/notifications")).data as string;
    expect(html).toContain("Unread (0)");
    expect(html).toContain("You&#x27;re all caught up.");
  });
});

describe("Beta languages", () => {
  it("shows the Beta notice and the (Beta) label for Afar only", async () => {
    const aa = new Agent(); aa.lang = "aa";
    const html = (await aa.get("/")).data as string;
    expect(html).toContain('lang="aa"');
    expect(html).toContain("This Afar translation is a first draft");
    expect(html).toContain('href="/contact"');
    const en = (await new Agent().get("/")).data as string;
    expect(en).not.toContain("This Afar translation is a first draft");
    expect((await new Agent().get("/dashboard/settings")).status).toBeLessThan(500);
  });
});
