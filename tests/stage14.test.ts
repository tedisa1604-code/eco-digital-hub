/** Accurate public information: category counts match results, one-amount budgets, no raw Markdown marks, consistent payment wording. */
import { describe, it, expect, beforeAll } from "vitest";
import { Agent, pool, registerVerified, run } from "./helpers";
import { plainText } from "../src/lib/plain-text";
import { formatBudget } from "../src/lib/validators";

type U = Awaited<ReturnType<typeof registerVerified>>;
let client: U, fl: U, categoryId: number;
const get = async (p: string) => String((await new Agent().get(p)).data);
const count = (html: string, noun: string) => Number(html.match(new RegExp(`>(\\d+) ${noun}s?<`))?.[1] ?? 0);
const job = (extra: Record<string, unknown> = {}) => client.a.post("/api/jobs", { title: `Accuracy job ${run} ${Math.random().toString(36).slice(2, 6)}`,
  description: "We need **careful photo work** for a small shop, with every picture edited and named.", categoryId, skills: ["Testing"], projectType: "fixed",
  budgetMin: 69000, budgetMax: 69000, currency: "ETB", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1, ...extra });

beforeAll(async () => {
  categoryId = (await pool.query("select id from categories where slug='digital-marketing'")).rows[0].id;
  client = await registerVerified("client", "Accuracy Client");
  fl = await registerVerified("freelancer", "Accuracy Freelancer");
  expect((await fl.a.put("/api/me/freelancer-profile", { title: "Marketer", bio: "**Professional Biography** I plan campaigns for small shops in Mekelle.", rateCurrency: "ETB", availability: "full_time", skills: ["Testing"], languages: [], categoryIds: [categoryId] })).status).toBe(200);
});

describe("Category counts", () => {
  it("leave out jobs past their application deadline, exactly like the results page", async () => {
    const live = (await job()).data.job.id, expired = (await job()).data.job.id;
    await pool.query("update jobs set application_deadline = current_date - 3 where id=$1", [expired]);
    const results = await get(`/jobs?category=${categoryId}`);
    expect(results).toContain(live); expect(results).not.toContain(expired);
    const n = count(results, "open job");
    expect(n).toBeGreaterThan(0);
    const list = (await get("/categories")).replace(/<!-- -->/g, "");
    expect(list.slice(list.indexOf(`/jobs?category=${categoryId}"`)).slice(0, 2500)).toContain(`${n} open job`);
    // The home page shows job counts after "I want to work" is chosen, so check the data sent for that view.
    const sent = (await get("/")).replace(/\\"/g, '"').match(new RegExp(`"id":${categoryId},"name":"[^"]*","jobs":(\\d+)`));
    expect(Number(sent?.[1])).toBe(n);
  });
});

describe("Budgets", () => {
  it("show one amount when both ends are equal and the currency once in a range", async () => {
    expect(formatBudget("69000", "69000.00", "ETB")).toBe("ETB 69,000");
    expect(formatBudget(50000, 69000, "ETB")).toBe("ETB 50,000–69,000");
    expect(formatBudget(100, 500, "USD")).toBe("$100–500");
    const id = (await job()).data.job.id;
    for (const path of ["/", `/jobs/${id}`]) expect(await get(path), path).not.toContain("ETB 69,000–");
  });
});

describe("Member text", () => {
  it("drops Markdown marks but keeps ordinary asterisks and hashes", () => {
    expect(plainText("**Bold** and\n## Heading\ntext")).toBe("Bold and\nHeading\ntext");
    expect(plainText("2 ** 3, 5 * 4, C# and #1 rated")).toBe("2 ** 3, 5 * 4, C# and #1 rated");
    expect(plainText(null)).toBe("");
  });
  it("is shown without marks in listings and on detail pages", async () => {
    const id = (await job()).data.job.id;
    for (const path of ["/jobs", `/jobs/${id}`]) { const h = await get(path); expect(h, path).toContain("careful photo work"); expect(h, path).not.toContain("**careful"); }
    for (const path of [`/freelancers?category=${categoryId}`, `/freelancers/${fl.id}`]) { const h = await get(path); expect(h, path).toContain("Professional Biography"); expect(h, path).not.toContain("**Professional"); }
  });
});

describe("Payment wording", () => {
  it("never tells people to arrange payment themselves, and says bank transfer works", async () => {
    for (const path of ["/", "/pricing", "/how-it-works"]) {
      const h = await get(path);
      expect(h, path).not.toMatch(/agree directly/i);
      expect(h, path).toContain("upload the receipt");
    }
    expect(await get("/pricing")).toContain("Never pay or accept payment outside the platform");
  });
});

describe("Home page", () => {
  it("offers the hire/work choice and counts freelancers per category like the directory does", async () => {
    const html = (await get("/")).replace(/<!-- -->/g, "");
    const hero = html.slice(html.indexOf("<h1"), html.indexOf("hero-q"));
    // Visitors go straight to the matching sign-up form; members keep the search switch.
    expect(hero).toContain('href="/register?role=client"'); expect(hero).toContain('href="/register?role=freelancer"'); expect(hero).toContain('href="/login"');
    expect(hero).not.toContain("aria-pressed"); expect(String((await client.a.get("/")).data)).toContain('aria-pressed="true"');
    const n = count(await get(`/freelancers?category=${categoryId}`), "freelancer");
    expect(n).toBeGreaterThan(0);
    const card = html.slice(html.indexOf(`/freelancers?category=${categoryId}"`)).slice(0, 2500);
    expect(card).toContain(`${n} freelancer`);
  });
  it("shows costs from the live fee settings", async () => {
    const fees = (await pool.query("select applies_to, sum(percent)::float as p from platform_fees where is_active group by 1")).rows;
    const pct = (r: string) => fees.find((f) => f.applies_to === r)?.p ?? 0;
    const html = (await get("/")).replace(/<!-- -->/g, "");
    expect(html).toContain(`ETB ${(10000 * (1 + pct("client") / 100)).toLocaleString("en-US")}`);
    expect(html).toContain(`ETB ${(10000 * (1 - pct("freelancer") / 100)).toLocaleString("en-US")}`);
  });
  it("shows success stories only once three different people have left a visible 5-star review", async () => {
    const people = Number((await pool.query("select count(distinct reviewer_id)::int as n from reviews where rating >= 5 and comment is not null")).rows[0].n);
    if (people < 3) expect(await get("/")).not.toContain("Success stories");
  });
});
