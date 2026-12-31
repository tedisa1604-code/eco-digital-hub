/** Skill list and picker order; phone numbers refused in member messages. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, pool, registerVerified, run } from "./helpers";
import { ALL_SKILLS, SKILL_ALIASES, SKILL_CATALOG } from "../src/lib/skills-catalog";
import { slugify } from "../src/lib/slug";

type U = Awaited<ReturnType<typeof registerVerified>>;
let client: U, fl: U;
const names = async (qs: string) => (await new Agent().get(`/api/skills?${qs}`)).data.items.map((i: { name: string }) => i.name) as string[];
beforeAll(async () => {
  client = await registerVerified("client", "Guard Client"); fl = await registerVerified("freelancer", "Guard Freelancer");
});

describe("Skills", () => {
  it("has a clean list: every site category covered, no commas, no clashing names", async () => {
    expect(ALL_SKILLS.length).toBeGreaterThan(600);
    for (const s of ALL_SKILLS) { expect(s).not.toContain(","); expect(s.length).toBeLessThanOrEqual(80); expect(slugify(s), s).not.toBe(""); }
    expect(new Set(ALL_SKILLS.map(slugify)).size).toBe(ALL_SKILLS.length);
    for (const a of Object.keys(SKILL_ALIASES)) expect(ALL_SKILLS, a).toContain(a);
    const { rows } = await pool.query("select lower(name) n from skills");
    const have = new Set(rows.map((r) => r.n));
    expect(ALL_SKILLS.filter((s) => !have.has(s.toLowerCase()))).toEqual([]);
    const cats = (await pool.query("select name from categories where slug = any($1)", [Object.keys(SKILL_CATALOG).map((c) => c.toLowerCase().replace(/[^a-z0-9]+/g, "-"))])).rows;
    expect(cats).toHaveLength(Object.keys(SKILL_CATALOG).length);
  });
  it("offers skills before typing, starting with the chosen category", async () => {
    expect((await names("q=")).length).toBeGreaterThan(20);
    const { rows: [c] } = await pool.query("select id from categories where name='Accounting and Finance'");
    expect((await names(`category=${c.id}`))[0]).toBe("Accounting");
    expect((await names("category=abc,-1,99999999999"))[0]).toBe("Graphic Design");
  });
  it("puts the best match first", async () => {
    for (const [q, first] of [["react", "React"], ["java", "Java"], ["js", "JavaScript"], ["nodejs", "Node.js"], ["photosh", "Adobe Photoshop"], ["excel", "Excel"], ["c++", "C++"], ["r", "R"], ["ui ux", "UI/UX Design"], ["wordpr", "WordPress"], ["amharic trans", "Amharic Transcription"]])
      expect((await names(`q=${encodeURIComponent(q)}`))[0], q).toBe(first);
  });
  it("lists members' own skills after the site's", async () => {
    await pool.query("insert into skills (name, slug) values ($1,$2)", [`Excel ${run}`, `excel-${run}`]);
    const n = await names("q=excel");
    const own = n.indexOf(`Excel ${run}`);
    expect(n[0]).toBe("Excel"); expect(own).toBeGreaterThan(0);
    expect(n.slice(own).filter((x) => ALL_SKILLS.includes(x))).toEqual([]);
  });
  it("saves names with dots and symbols, and finds the freelancer by them", async () => {
    const skills = ["Node.js", "Next.js", "C++", "C#", "wordpress", `Own skill ${run}`];
    expect((await fl.a.put("/api/me/freelancer-profile", { title: "Guard developer", rateCurrency: "ETB", availability: "full_time", skills, languages: [], categoryIds: [] })).status).toBe(200);
    const { rows } = await pool.query("select s.name from freelancer_skills f join skills s on s.id=f.skill_id where f.user_id=$1", [fl.id]);
    expect(rows.map((r) => r.name).sort()).toEqual(["C#", "C++", "Next.js", "Node.js", `Own skill ${run}`, "WordPress"].sort());
    expect((await new Agent().get("/freelancers?skill=Node.js&sort=newest")).data).toContain("Guard Freelancer");
  });
});

describe("Phone numbers in messages", () => {
  let cid: string;
  const send = (a: Agent, body: string, file?: string) => { const f = new FormData(); f.set("body", body); if (file) f.set("file", new Blob([Buffer.from("%PDF-1.4\n%x\n")], { type: "application/pdf" }), file); return a.req("POST", `/api/conversations/${cid}/messages`, f); };
  it("refuses them when a client starts a chat", async () => {
    const no = await client.a.post("/api/conversations", { freelancerId: fl.id, body: "Hi, call me on 0911 22 33 44" });
    expect(no.status).toBe(422); expect(no.data.error).toContain("phone numbers can't be shared");
    const yes = await client.a.post("/api/conversations", { freelancerId: fl.id, body: "Hi, my budget is 50,000 ETB until 2026-12-31." });
    expect(yes.status).toBe(201); cid = yes.data.conversation.id;
  });
  it("refuses them from both sides, in file names and in pieces, and stores nothing", async () => {
    for (const u of [client, fl]) for (const b of ["0911223344", "+251 911 22 33 44", "zero nine one one two two three three four four", "wa.me/251911223344"]) expect((await send(u.a, b)).status, b).toBe(422);
    expect((await send(fl.a, "see file", "0911223344.pdf")).status).toBe(422);
    expect((await send(fl.a, "0911")).status).toBe(201);
    expect((await send(fl.a, "223344")).status).toBe(422);
    expect((await client.a.post("/api/conversations", { freelancerId: fl.id, body: "+251911223344" })).status).toBe(422);
    expect((await pool.query("select count(*)::int n from messages where conversation_id=$1", [cid])).rows[0].n).toBe(2);
  });
  it("lets normal messages and files through and explains in the member's language", async () => {
    expect((await send(client.a, "Meeting 31/12/2026 at 10:48, price 15000 ETB", "IMG_20261231_104800.pdf")).status).toBe(201);
    fl.a.lang = "am"; await fl.a.patch("/api/me/language", { language: "am" });
    expect((await send(fl.a, "0911223344")).data.error).toMatch(/ስልክ ቁጥር/);
  });
});

describe("Phone numbers in jobs, invitations and proposals", () => {
  const NUM = "Please call me on 0911 22 33 44 about this";
  let categoryId: number, jobId: string;
  const job = (o = {}) => ({ title: "Design a cafe menu", description: "We need a two page menu, budget 15,000 ETB, ready by 2027-01-31.", categoryId, skills: ["Menu Design"], projectType: "fixed",
    budgetMin: 1000, budgetMax: 15000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1, screeningQuestions: ["Which tools do you use?"], ...o });
  const letter = "I have designed menus for 12 cafes since 2020 and can start on 2027-01-05. ";
  beforeAll(async () => { categoryId = (await pool.query("select id from categories where slug='graphic-design'")).rows[0].id; });

  it("refuses them in new, edited and drafted jobs, marking the field", async () => {
    const bad = await client.a.post("/api/jobs", job({ description: `${NUM}, we need a two page menu.` }));
    expect(bad.status).toBe(422); expect(bad.data.error).toContain("Phone numbers can't be shared here"); expect(Object.keys(bad.data.details)).toEqual(["description"]);
    for (const o of [{ title: "Menu 0911223344" }, { screeningQuestions: [NUM] }, { skills: ["0911223344"] }, { publish: false, description: `${NUM}, we need a two page menu.` }]) expect((await client.a.post("/api/jobs", job(o))).status).toBe(422);
    const ok = await client.a.post("/api/jobs", job()); expect(ok.status).toBe(201); jobId = ok.data.job.id;
    expect((await client.a.patch(`/api/jobs/${jobId}`, job({ title: "Menu +251911223344" }))).status).toBe(422);
    expect((await client.a.patch(`/api/jobs/${jobId}`, job({ title: "Design a cafe menu now" }))).status).toBe(200);
  });
  it("refuses to publish an old draft that has one, and files named after one", async () => {
    const d = await client.a.post("/api/jobs", job({ publish: false })); expect(d.status).toBe(201);
    await pool.query("update jobs set description=$2 where id=$1", [d.data.job.id, NUM]);
    expect((await client.a.post(`/api/jobs/${d.data.job.id}/status`, { status: "open" })).status).toBe(422);
    const f = new FormData(); f.set("file", new Blob([Buffer.from("%PDF-1.4\n%x\n")], { type: "application/pdf" }), "0911223344.pdf");
    expect((await client.a.req("POST", `/api/jobs/${jobId}/attachments`, f)).status).toBe(422);
  });
  it("refuses them in invitations, and a clean one still goes out", async () => {
    expect((await client.a.post(`/api/jobs/${jobId}/invite`, { freelancerId: fl.id, message: NUM })).status).toBe(422);
    expect((await client.a.post(`/api/jobs/${jobId}/invite`, { freelancerId: fl.id, message: "Your work fits this job." })).status).toBe(201);
  });
  it("refuses them in proposals, answers and edits", async () => {
    const p = (o = {}) => ({ coverLetter: letter, bidAmount: 9000, deliveryDays: 14, answers: ["Figma and Illustrator"], portfolioIds: [], ...o });
    expect((await fl.a.post(`/api/jobs/${jobId}/proposals`, p({ coverLetter: letter + NUM }))).status).toBe(422);
    expect((await fl.a.post(`/api/jobs/${jobId}/proposals`, p({ answers: ["+251 911 223 344"] }))).status).toBe(422);
    const ok = await fl.a.post(`/api/jobs/${jobId}/proposals`, p()); expect(ok.status).toBe(201);
    expect((await fl.a.patch(`/api/proposals/${ok.data.proposal.id}`, { coverLetter: letter + NUM })).status).toBe(422);
    expect((await fl.a.patch(`/api/proposals/${ok.data.proposal.id}`, { coverLetter: letter + "Thank you." })).status).toBe(200);
  });
});

describe("Phone numbers in profiles", () => {
  const NUM = "Reach me on 0911 22 33 44";
  const prof = (o = {}) => ({ title: "Video editor", bio: "I have edited films since 2018.", experience: "02/2019 - 2021 Editor, Fana. 2021-2024 Freelance.", rateCurrency: "ETB", availability: "full_time", skills: ["Video Editing"], languages: ["English"], categoryIds: [], ...o });
  it("refuses them in every public text and link, and keeps CV dates", async () => {
    expect((await fl.a.put("/api/me/freelancer-profile", prof())).status).toBe(200);
    for (const k of ["title", "bio", "experience", "education", "certifications", "serviceDescription", "headline"]) {
      const r = await fl.a.put("/api/me/freelancer-profile", prof({ [k]: NUM })); expect(r.status, k).toBe(422); expect(Object.keys(r.data.details)).toEqual([k]);
    }
    expect((await fl.a.put("/api/me/freelancer-profile", prof({ portfolioUrl: "https://wa.me/251911223344" }))).status).toBe(422);
    expect((await fl.a.post("/api/me/portfolio", { title: "Film", description: NUM })).status).toBe(422);
    const item = await fl.a.post("/api/me/portfolio", { title: "Film", description: "A short film from 2024." }); expect(item.status).toBe(201);
    expect((await fl.a.patch(`/api/me/portfolio/${item.data.item.id}`, { title: "Film", description: NUM })).status).toBe(422);
    expect((await client.a.put("/api/me/client-profile", { clientType: "company", description: NUM })).status).toBe(422);
    expect((await fl.a.patch("/api/me/account", { fullName: "Guard 0911223344" })).status).toBe(422);
    // The private phone field still works.
    expect((await fl.a.patch("/api/me/account", { fullName: "Guard Freelancer", phone: "0911223344" })).status).toBe(200);
  });
});

describe("Share buttons", () => {
  it("send full links, already in the page the server draws", async () => {
    const html = String((await new Agent().get(`/freelancers/${fl.id}`)).data);
    const site = encodeURIComponent(`${process.env.APP_URL}/freelancers/${fl.id}`);
    for (const h of ["t.me/share/url?url=", "sharer.php?u=", "share-offsite/?url="]) expect(html).toContain(h + site);
    expect(html).toMatch(new RegExp(`wa\\.me/\\?text=[^"]*${site.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  });
});
