/** Multilingual behaviour: html lang, page text, saved preference, translated API errors, notifications in the recipient's language. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, PW, pool, registerVerified } from "./helpers";
import en from "../locales/en.json";
import am from "../locales/am.json";
import ti from "../locales/ti.json";
import om from "../locales/om.json";
import aa from "../locales/aa.json";
import ar from "../locales/ar.json";
import so from "../locales/so.json";

const M = { en, am, ti, om, aa, ar, so } as const;
/** React escapes apostrophes and ampersands in HTML; Oromo text uses apostrophes (e.g. "baay'ee"). */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
const langOf = (html: string) => html.match(/<html[^>]*\slang="([a-z]+)"/)?.[1];

describe("Public pages in each language", () => {
  for (const l of ["en", "am", "ti", "om", "aa", "ar", "so"] as const) {
    it(`renders the home page in ${l}`, async () => {
      const a = new Agent(); a.lang = l;
      const r = await a.get("/");
      expect(r.status).toBe(200);
      expect(langOf(r.data)).toBe(l);
      expect(r.data).toContain(esc(M[l].nav.findWork));
      expect(r.data).toContain(esc(M[l].home.faqTitle));
      for (const x of ["am", "ti", "om", "aa", "ar", "so"]) expect(r.data).toMatch(new RegExp(`hreflang="${x}" href="[^"]*\\?lang=${x}"`, "i"));
      expect(r.data).toMatch(/hreflang="en" href="[^"?]*"/i); // English is the plain address
    });
    it(`renders log in, sign up, jobs and talent pages in ${l}`, async () => {
      const a = new Agent(); a.lang = l;
      expect((await a.get("/login")).data).toContain(esc(M[l].auth.loginTitle));
      expect((await a.get("/register")).data).toContain(esc(M[l].auth.joinTitle));
      expect((await a.get("/jobs")).data).toContain(esc(M[l].jobs.filtersLabel));
      expect((await a.get("/freelancers")).data).toContain(esc(M[l].talent.filtersLabel));
    });
  }
  it("?lang= switches the page and sets the cookie for visitors", async () => {
    const a = new Agent();
    const r = await a.get("/?lang=ti");
    expect(langOf(r.data)).toBe("ti");
    expect(r.headers.get("set-cookie") ?? "").toContain("edh_lang=ti");
  });
  it("defaults to English and ignores unknown languages", async () => {
    const a = new Agent(); a.lang = "fr";
    expect(langOf((await a.get("/")).data)).toBe("en");
  });
});

describe("Saved language preference", () => {
  let u: Awaited<ReturnType<typeof registerVerified>>;
  beforeAll(async () => { u = await registerVerified("client", "Language Client"); });

  it("rejects languages that aren't supported", async () => {
    expect((await u.a.patch("/api/me/language", { language: "fr" })).status).toBe(422);
  });
  it("saves the choice to the profile and uses it on every page, even without the cookie", async () => {
    expect((await u.a.patch("/api/me/language", { language: "am" })).status).toBe(200);
    const { rows } = await pool.query("select preferred_language from users where id=$1", [u.id]);
    expect(rows[0].preferred_language).toBe("am");
    u.a.lang = ""; // e.g. a new browser: the profile setting wins
    const r = await u.a.get("/dashboard/client");
    expect(langOf(r.data)).toBe("am");
    expect(r.data).toContain(am.workspace.label);
  });
  it("restores the saved language when logging in on a new device", async () => {
    const b = new Agent(); b.lang = "en";
    const r = await b.post("/api/auth/login", { email: u.email, password: PW });
    expect(r.status).toBe(200);
    expect(r.headers.get("set-cookie") ?? "").toContain("edh_lang=am");
  });
  it("a visitor's language is stored when they sign up", async () => {
    const a = new Agent(); a.lang = "ti";
    const email = `lang-ti-${Date.now()}@test.example`;
    const r = await a.post("/api/auth/register", { role: "freelancer", fullName: "Tigrinya Visitor", email, password: PW, country: "Ethiopia", acceptTerms: true });
    expect(r.status).toBe(201);
    const { rows } = await pool.query("select preferred_language from users where lower(email)=lower($1)", [email]);
    expect(rows[0].preferred_language).toBe("ti");
  });
  it("switching language keeps the user's own content unchanged", async () => {
    const j = await u.a.post("/api/jobs", { title: "Logo for a coffee shop – ቡና", description: "Original description written by the client, kept exactly as typed.",
      categoryId: (await pool.query("select id from categories limit 1")).rows[0].id, skills: ["Design"], projectType: "fixed", budgetMin: 100, budgetMax: 200,
      currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: false, freelancersNeeded: 1 });
    expect(j.status).toBe(201);
    for (const l of ["ti", "en", "am"]) {
      await u.a.patch("/api/me/language", { language: l });
      const page = await u.a.get(`/jobs/${j.data.job.id}`);
      expect(page.data).toContain("Logo for a coffee shop – ቡና");
      expect(page.data).toContain("Original description written by the client, kept exactly as typed.");
    }
  });
});

describe("Messages from the server", () => {
  it("translates API errors for the visitor's language", async () => {
    for (const l of ["en", "am", "ti", "om", "aa", "ar", "so"] as const) {
      const a = new Agent(); a.lang = l;
      const r = await a.post("/api/auth/login", { email: `nobody-${l}-${Date.now()}@test.example`, password: "WrongPassw0rd!" });
      expect(r.status).toBe(401);
      expect(r.data.error).toBe(M[l].errors["Incorrect email or password"]);
    }
  });
  it("translates form validation messages", async () => {
    const a = new Agent(); a.lang = "am";
    const r = await a.post("/api/auth/register", { role: "client", fullName: "", email: "not-an-email", password: "short", acceptTerms: false });
    expect(r.status).toBe(422);
    expect(r.data.error).toBe(am.errors["Validation failed"]);
    expect(r.data.details.email).toContain(am.validation.email);
    expect(r.data.details.password).toContain(am.errors["At least 10 characters"]);
  });
  it("translates messages that contain values", async () => {
    const u = await registerVerified("client", "Dyn Client"); u.a.lang = "ti";
    await u.a.patch("/api/me/language", { language: "ti" });
    const j = await u.a.post("/api/jobs", { title: "Status change test job", description: "A complete description for the status change test.",
      categoryId: (await pool.query("select id from categories limit 1")).rows[0].id, skills: ["Design"], projectType: "fixed", budgetMin: 100, budgetMax: 200,
      currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: false, freelancersNeeded: 1 });
    const r = await u.a.post(`/api/jobs/${j.data.job.id}/status`, { status: "paused" });
    expect(r.status).toBe(409);
    expect(r.data.error).toContain(ti.labels.jobStatus.draft);
    expect(r.data.error).toContain(ti.labels.jobStatus.paused);
  });
  it("writes notifications in the recipient's language, not the sender's", async () => {
    const client = await registerVerified("client", "English Client");
    const fl = await registerVerified("freelancer", "Amharic Freelancer");
    await fl.a.patch("/api/me/language", { language: "am" });
    await fl.a.put("/api/me/freelancer-profile", { title: "Designer", rateCurrency: "ETB", availability: "full_time", skills: ["Design"], languages: [], categoryIds: [] });
    const j = await client.a.post("/api/jobs", { title: "Notification language job", description: "A complete description for the notification language test.",
      categoryId: (await pool.query("select id from categories limit 1")).rows[0].id, skills: ["Design"], projectType: "fixed", budgetMin: 100, budgetMax: 200,
      currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
    expect((await client.a.post(`/api/jobs/${j.data.job.id}/invite`, { freelancerId: fl.id })).status).toBe(201);
    const { rows } = await pool.query("select title, body from notifications where user_id=$1 order by created_at desc limit 1", [fl.id]);
    expect(rows[0].title).toBe(am.notif.inviteTitle.replace("{title}", "Notification language job"));
    expect(rows[0].body).toBe(am.notif.inviteBody.replace("{name}", "English Client"));
  });
});
