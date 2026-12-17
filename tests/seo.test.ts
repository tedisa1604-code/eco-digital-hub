/** Search engine basics: per-language canonicals, hreflang, page titles and snippets, category landing pages, job pages, sitemap. */
import { describe, it, expect, beforeAll } from "vitest";
import { BASE, pool, registerVerified, run } from "./helpers";

const get = (path: string) => fetch(BASE + path, { headers: { "accept-language": "en" }, redirect: "manual" });
const page = async (path: string) => { const r = await get(path); return { status: r.status, html: await r.text() }; };
const canonical = (html: string) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
const title = (html: string) => html.match(/<title>([^<]*)<\/title>/)?.[1];
const desc = (html: string) => html.match(/<meta name="description" content="([^"]*)"/)?.[1];

let jobId: string, slug: string;
beforeAll(async () => {
  slug = "web-development";
  const categoryId = (await pool.query("select id from categories where slug=$1", [slug])).rows[0].id;
  const client = await registerVerified("client", "SEO Client");
  const j = await client.a.post("/api/jobs", { title: `SEO landing test job ${run}`, description: "We need a responsive company website with a contact form and a blog. ".repeat(5),
    categoryId, skills: ["React"], projectType: "fixed", budgetMin: 100, budgetMax: 500, currency: "USD", experienceLevel: "entry", duration: "lt_1_month", publish: true, freelancersNeeded: 1 });
  expect(j.status).toBe(201);
  jobId = j.data.job.id;
});

describe("Search engines", () => {
  it("gives each language its own canonical and lists every language", async () => {
    const en = await page("/jobs");
    expect(canonical(en.html)).toMatch(/\/jobs$/);
    expect(en.html).toContain('hrefLang="am"');
    expect(en.html).toMatch(/hrefLang="en" href="[^"]*\/jobs"/);
    const am = await page("/jobs?lang=am");
    expect(canonical(am.html)).toMatch(/\/jobs\?lang=am$/);
  });

  it("gives main pages their own title and description", async () => {
    const jobs = await page("/jobs");
    expect(title(jobs.html)).toContain("Freelance Jobs in Ethiopia");
    expect(desc(jobs.html)).toContain("freelance jobs");
    const talent = await page("/freelancers");
    expect(title(talent.html)).toContain("Hire Freelancers in Ethiopia");
    expect(desc(talent.html)!.length).toBeGreaterThan(80);
  });

  it("names a job in its title, uses its own text as the snippet and adds breadcrumbs", async () => {
    const j = await page(`/jobs/${jobId}`);
    expect(title(j.html)).toContain(`SEO landing test job ${run}`);
    expect(desc(j.html)).toContain("responsive company website");
    expect(desc(j.html)!.length).toBeLessThanOrEqual(160);
    expect(j.html).toContain('"BreadcrumbList"');
    expect(j.html).toContain(`/categories/${slug}`);
  });

  it("serves a landing page per category, and 404 for unknown ones", async () => {
    const c = await page(`/categories/${slug}`);
    expect(c.status).toBe(200);
    expect(title(c.html)).toContain("Web Development Freelancers and Jobs in Ethiopia");
    expect(c.html).toContain(`SEO landing test job ${run}`);
    expect(c.html).toContain('"CollectionPage"');
    expect((await page("/categories/no-such-category")).status).toBe(404);
  });

  it("lists category pages in the sitemap", async () => {
    const s = await (await get("/sitemap.xml")).text();
    expect(s).toContain(`/categories/${slug}</loc>`);
  });
});

describe("Featured freelancers", () => {
  it("are shown to signed-in clients only", async () => {
    const heading = "Featured freelancers";
    expect((await page("/")).html).not.toContain(heading);
    const c = await registerVerified("client", "Featured Viewer Client");
    const f = await registerVerified("freelancer", "Featured Viewer Freelancer");
    const asClient = await c.a.req("GET", "/");
    expect(String(asClient.data)).toContain(heading);
    const asFreelancer = await f.a.req("GET", "/");
    expect(String(asFreelancer.data)).not.toContain(heading);
    // Category pages follow the same rule for their freelancer cards.
    expect((await page("/categories/web-development")).html).not.toContain('id="cat-talent"');
    expect(String((await c.a.req("GET", "/categories/web-development")).data)).toContain('id="cat-talent"');
  });
});
