import { LABELS } from "@/lib/validators";

type Opt = { id: number; name: string };
export function JobFilters({ categories, q }: { categories: Opt[]; q: Record<string, string | undefined> }) {
  return (
    <form action="/jobs" className="card space-y-4 p-5" aria-label="Filter jobs">
      <div><label htmlFor="f-q" className="label">Keywords</label><input id="f-q" name="q" defaultValue={q.q} className="input" placeholder="e.g. logo, React, Amharic" /></div>
      <div><label htmlFor="f-cat" className="label">Category</label>
        <select id="f-cat" name="category" defaultValue={q.category ?? ""} className="input"><option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label htmlFor="f-type" className="label">Project type</label>
        <select id="f-type" name="type" defaultValue={q.type ?? ""} className="input"><option value="">Any</option>
          {Object.entries(LABELS.projectType).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label htmlFor="f-exp" className="label">Experience level</label>
        <select id="f-exp" name="experience" defaultValue={q.experience ?? ""} className="input"><option value="">Any</option>
          {Object.entries(LABELS.experience).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <div><label htmlFor="f-dur" className="label">Project duration</label>
        <select id="f-dur" name="duration" defaultValue={q.duration ?? ""} className="input"><option value="">Any</option>
          {Object.entries(LABELS.duration).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <fieldset><legend className="label">Budget</legend>
        <div className="grid grid-cols-3 gap-2">
          <select aria-label="Currency" name="currency" defaultValue={q.currency ?? ""} className="input px-2"><option value="">Any</option><option>ETB</option><option>USD</option></select>
          <input aria-label="Minimum budget" name="minBudget" type="number" min="0" defaultValue={q.minBudget} placeholder="Min" className="input" />
          <input aria-label="Maximum budget" name="maxBudget" type="number" min="0" defaultValue={q.maxBudget} placeholder="Max" className="input" />
        </div></fieldset>
      <div><label htmlFor="f-country" className="label">Client location</label><input id="f-country" name="country" defaultValue={q.country} className="input" placeholder="Country" /></div>
      <div><label htmlFor="f-sort" className="label">Sort by</label>
        <select id="f-sort" name="sort" defaultValue={q.sort ?? "newest"} className="input">
          <option value="newest">Newest</option><option value="budget_high">Highest budget</option><option value="budget_low">Lowest budget</option></select></div>
      <div className="flex gap-2"><button className="btn-primary flex-1">Apply filters</button><a href="/jobs" className="btn-secondary no-underline">Reset</a></div>
    </form>
  );
}

export function FreelancerFilters({ categories, q }: { categories: Opt[]; q: Record<string, string | undefined> }) {
  return (
    <form action="/freelancers" className="card space-y-4 p-5" aria-label="Filter freelancers">
      <div><label htmlFor="t-q" className="label">Search</label><input id="t-q" name="q" defaultValue={q.q} className="input" placeholder="Name, title or skill" /></div>
      <div><label htmlFor="t-skill" className="label">Skill</label><input id="t-skill" name="skill" defaultValue={q.skill} className="input" placeholder="e.g. Figma" /></div>
      <div><label htmlFor="t-cat" className="label">Category</label>
        <select id="t-cat" name="category" defaultValue={q.category ?? ""} className="input"><option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <fieldset><legend className="label">Hourly rate</legend>
        <div className="grid grid-cols-3 gap-2">
          <select aria-label="Currency" name="currency" defaultValue={q.currency ?? ""} className="input px-2"><option value="">Any</option><option>ETB</option><option>USD</option></select>
          <input aria-label="Minimum rate" name="minRate" type="number" min="0" defaultValue={q.minRate} placeholder="Min" className="input" />
          <input aria-label="Maximum rate" name="maxRate" type="number" min="0" defaultValue={q.maxRate} placeholder="Max" className="input" />
        </div></fieldset>
      <div><label htmlFor="t-country" className="label">Location</label><input id="t-country" name="country" defaultValue={q.country} className="input" placeholder="Country" /></div>
      <div><label htmlFor="t-sort" className="label">Sort by</label>
        <select id="t-sort" name="sort" defaultValue={q.sort ?? "relevance"} className="input">
          <option value="relevance">Verified first</option><option value="rate_low">Lowest rate</option><option value="rate_high">Highest rate</option><option value="newest">Newest</option></select></div>
      <div className="flex gap-2"><button className="btn-primary flex-1">Apply filters</button><a href="/freelancers" className="btn-secondary no-underline">Reset</a></div>
    </form>
  );
}
