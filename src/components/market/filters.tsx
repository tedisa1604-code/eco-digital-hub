import type { TFn } from "@/i18n/core";

type Opt = { id: number; name: string };
const EXP = ["entry", "intermediate", "expert"], DUR = ["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"], TYPES = ["fixed", "hourly"];

export function JobFilters({ categories, q, t }: { categories: Opt[]; q: Record<string, string | undefined>; t: TFn }) {
  return (
    <form action="/jobs" className="card space-y-4 p-5" aria-label={t("jobs.filtersLabel")}>
      <div><label htmlFor="f-q" className="label">{t("jobs.keywords")}</label><input id="f-q" name="q" defaultValue={q.q} className="input" placeholder={t("jobs.keywordsPlaceholder")} /></div>
      <div><label htmlFor="f-cat" className="label">{t("jobs.category")}</label>
        <select id="f-cat" name="category" defaultValue={q.category ?? ""} className="input"><option value="">{t("jobs.allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label htmlFor="f-type" className="label">{t("jobs.projectType")}</label>
        <select id="f-type" name="type" defaultValue={q.type ?? ""} className="input"><option value="">{t("jobs.any")}</option>
          {TYPES.map((k) => <option key={k} value={k}>{t(`labels.projectType.${k}`)}</option>)}</select></div>
      <div><label htmlFor="f-exp" className="label">{t("jobs.experienceLevel")}</label>
        <select id="f-exp" name="experience" defaultValue={q.experience ?? ""} className="input"><option value="">{t("jobs.any")}</option>
          {EXP.map((k) => <option key={k} value={k}>{t(`labels.experience.${k}`)}</option>)}</select></div>
      <div><label htmlFor="f-dur" className="label">{t("jobs.projectDuration")}</label>
        <select id="f-dur" name="duration" defaultValue={q.duration ?? ""} className="input"><option value="">{t("jobs.any")}</option>
          {DUR.map((k) => <option key={k} value={k}>{t(`labels.duration.${k}`)}</option>)}</select></div>
      <fieldset><legend className="label">{t("jobs.budget")}</legend>
        <div className="grid grid-cols-3 gap-2">
          <select aria-label={t("jobs.currency")} name="currency" defaultValue={q.currency ?? ""} className="input px-2"><option value="">{t("jobs.any")}</option><option>ETB</option><option>USD</option></select>
          <input aria-label={t("jobs.minBudget")} name="minBudget" type="number" min="0" defaultValue={q.minBudget} placeholder={t("jobs.min")} className="input" />
          <input aria-label={t("jobs.maxBudget")} name="maxBudget" type="number" min="0" defaultValue={q.maxBudget} placeholder={t("jobs.max")} className="input" />
        </div></fieldset>
      <div><label htmlFor="f-skill" className="label">{t("talent.skill")}</label><input id="f-skill" name="skill" defaultValue={q.skill} className="input" placeholder={t("talent.skillPlaceholder")} /></div>
      <div><label htmlFor="f-work" className="label">{t("jobs.workWhere")}</label>
        <select id="f-work" name="work" defaultValue={q.work ?? ""} className="input"><option value="">{t("jobs.any")}</option>
          {(["remote", "onsite", "hybrid"] as const).map((k) => <option key={k} value={k}>{t(`labels.work.${k}`)}</option>)}</select></div>
      <div><label htmlFor="f-city" className="label">{t("jobs.workCity")}</label><input id="f-city" name="city" defaultValue={q.city} className="input" placeholder={t("jobs.cityPlaceholder")} /></div>
      <div><label htmlFor="f-country" className="label">{t("jobs.clientLocation")}</label><input id="f-country" name="country" defaultValue={q.country} className="input" placeholder={t("jobs.countryPlaceholder")} /></div>
      <div><label htmlFor="f-sort" className="label">{t("jobs.sortBy")}</label>
        <select id="f-sort" name="sort" defaultValue={q.sort ?? "newest"} className="input">
          <option value="newest">{t("jobs.newest")}</option><option value="budget_high">{t("jobs.budgetHigh")}</option><option value="budget_low">{t("jobs.budgetLow")}</option></select></div>
      <div className="flex flex-wrap gap-2"><button className="btn-primary flex-1">{t("common.applyFilters")}</button><a href="/jobs" className="btn-secondary no-underline">{t("common.reset")}</a></div>
    </form>
  );
}

export function FreelancerFilters({ categories, q, t }: { categories: Opt[]; q: Record<string, string | undefined>; t: TFn }) {
  return (
    <form action="/freelancers" className="card space-y-4 p-5" aria-label={t("talent.filtersLabel")}>
      <div><label htmlFor="t-q" className="label">{t("talent.search")}</label><input id="t-q" name="q" defaultValue={q.q} className="input" placeholder={t("talent.searchPlaceholder")} /></div>
      <div><label htmlFor="t-skill" className="label">{t("talent.skill")}</label><input id="t-skill" name="skill" defaultValue={q.skill} className="input" placeholder={t("talent.skillPlaceholder")} /></div>
      <div><label htmlFor="t-cat" className="label">{t("jobs.category")}</label>
        <select id="t-cat" name="category" defaultValue={q.category ?? ""} className="input"><option value="">{t("jobs.allCategories")}</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <fieldset><legend className="label">{t("talent.hourlyRate")}</legend>
        <div className="grid grid-cols-3 gap-2">
          <select aria-label={t("jobs.currency")} name="currency" defaultValue={q.currency ?? ""} className="input px-2"><option value="">{t("jobs.any")}</option><option>ETB</option><option>USD</option></select>
          <input aria-label={t("talent.minRate")} name="minRate" type="number" min="0" defaultValue={q.minRate} placeholder={t("jobs.min")} className="input" />
          <input aria-label={t("talent.maxRate")} name="maxRate" type="number" min="0" defaultValue={q.maxRate} placeholder={t("jobs.max")} className="input" />
        </div></fieldset>
      <div><label htmlFor="t-country" className="label">{t("talent.location")}</label><input id="t-country" name="country" defaultValue={q.country} className="input" placeholder={t("jobs.countryPlaceholder")} /></div>
      <div><label htmlFor="t-sort" className="label">{t("jobs.sortBy")}</label>
        <select id="t-sort" name="sort" defaultValue={q.sort ?? "relevance"} className="input">
          <option value="relevance">{t("talent.sortVerified")}</option><option value="rate_low">{t("talent.sortRateLow")}</option><option value="rate_high">{t("talent.sortRateHigh")}</option><option value="newest">{t("talent.sortNewest")}</option></select></div>
      <div className="flex flex-wrap gap-2"><button className="btn-primary flex-1">{t("common.applyFilters")}</button><a href="/freelancers" className="btn-secondary no-underline">{t("common.reset")}</a></div>
    </form>
  );
}
