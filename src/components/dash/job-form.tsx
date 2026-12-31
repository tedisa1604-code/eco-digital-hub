"use client";
import { useState } from "react";
import { DateInput } from "@/components/date-input";
import { api, ApiError } from "@/lib/client";
import { useT } from "@/i18n/client";
import { Alert, Field } from "@/components/ui";
import { ChipsInput } from "@/components/onboarding/chips";

export type JobInitial = {
  id?: string; status?: string; title?: string; description?: string; categoryId?: number; skills?: string[];
  projectType?: string; budgetMin?: string; budgetMax?: string; currency?: string; experienceLevel?: string;
  duration?: string; expectedDeliveryDate?: string | null; applicationDeadline?: string | null; freelancersNeeded?: number; screeningQuestions?: string[];
  workArrangement?: string; workCity?: string | null; workCountry?: string | null;
};

export function JobForm({ categories, initial = {} }: { categories: { id: number; name: string }[]; initial?: JobInitial }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [questions, setQuestions] = useState<string[]>(initial.screeningQuestions ?? []);
  const isDraft = !initial.id || initial.status === "draft";
  const [work, setWork] = useState(initial.workArrangement ?? "remote");
  const [skills, setSkills] = useState<string[]>(initial.skills ?? []); const [cat, setCat] = useState(String(initial.categoryId ?? ""));
  const e = (k: string) => fe[k]?.[0];

  async function submit(form: HTMLFormElement, publish: boolean) {
    const f = new FormData(form);
    const payload = {
      title: f.get("title"), description: f.get("description"), categoryId: f.get("categoryId"),
      skills: String(f.get("skills") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      projectType: f.get("projectType"), budgetMin: f.get("budgetMin"), budgetMax: f.get("budgetMax"), currency: f.get("currency"),
      experienceLevel: f.get("experienceLevel"), duration: f.get("duration"), expectedDeliveryDate: f.get("expectedDeliveryDate"), applicationDeadline: f.get("applicationDeadline"),
      freelancersNeeded: f.get("freelancersNeeded"), screeningQuestions: questions.map((q) => q.trim()).filter(Boolean), publish,
      workArrangement: work, workCity: f.get("workCity") ?? "", workCountry: f.get("workCountry") ?? "",
    };
    setBusy(true); setError(null); setFe({});
    try {
      const r = initial.id ? (await api(`/api/jobs/${initial.id}`, { method: "PATCH", body: payload }), { job: { id: initial.id } })
        : await api<{ job: { id: string } }>("/api/jobs", { body: payload });
      window.location.href = `/dashboard/client/jobs/${r.job.id}`;
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFe(err.fields ?? {}); } else setError(t("common.networkError"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally { setBusy(false); }
  }

  return (
    <form className="card space-y-5 p-6" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(ev.currentTarget, true); }}>
      {error && <Alert>{error}</Alert>}
      <Field label={t("jobForm.title")} htmlFor="title" error={e("title")} required><input id="title" name="title" defaultValue={initial.title} maxLength={160} className="input" required /></Field>
      <Field label={t("jobForm.description")} htmlFor="description" error={e("description")} hint={t("jobForm.descriptionHint")} required>
        <textarea id="description" name="description" defaultValue={initial.description} rows={10} className="input" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("jobForm.category")} htmlFor="categoryId" error={e("categoryId")} required>
          <select id="categoryId" name="categoryId" value={cat} onChange={(ev) => setCat(ev.target.value)} className="input" required>
            <option value="" disabled>{t("jobForm.chooseCategory")}</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <ChipsInput name="skills" label={t("jobForm.skills")} values={skills} onChange={setSkills} max={15} suggestUrl={`/api/skills?category=${cat}`}
          placeholder={t("jobWizard.skillsPlaceholder")} error={e("skills")} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("jobForm.projectType")} htmlFor="projectType" required>
          <select id="projectType" name="projectType" defaultValue={initial.projectType ?? "fixed"} className="input">
            {["fixed", "hourly"].map((k) => <option key={k} value={k}>{t(`labels.projectType.${k}`)}</option>)}</select></Field>
        <Field label={t("jobForm.experience")} htmlFor="experienceLevel" required>
          <select id="experienceLevel" name="experienceLevel" defaultValue={initial.experienceLevel ?? "intermediate"} className="input">
            {["entry", "intermediate", "expert"].map((k) => <option key={k} value={k}>{t(`labels.experience.${k}`)}</option>)}</select></Field>
        <Field label={t("jobForm.duration")} htmlFor="duration" required>
          <select id="duration" name="duration" defaultValue={initial.duration ?? "lt_1_month"} className="input">
            {["lt_1_month", "1_3_months", "3_6_months", "gt_6_months"].map((k) => <option key={k} value={k}>{t(`labels.duration.${k}`)}</option>)}</select></Field>
      </div>
      <fieldset>
        <legend className="label">{t("jobForm.workWhere")}</legend>
        <div className="flex flex-wrap gap-3">
          {(["remote", "onsite", "hybrid"] as const).map((k) => (
            <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${work === k ? "border-brand bg-brand-light" : "border-slate-300"}`}>
              <input type="radio" name="workArrangement" value={k} checked={work === k} onChange={() => setWork(k)} className="accent-brand" />{t(`labels.work.${k}`)}</label>))}
        </div>
        {work !== "remote" && <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label={t("jobForm.workCity")} htmlFor="workCity" error={e("workCity")} required><input id="workCity" name="workCity" defaultValue={initial.workCity ?? ""} maxLength={80} className="input" placeholder="Mekelle" required /></Field>
          <Field label={t("jobForm.workCountry")} htmlFor="workCountry" error={e("workCountry")} required><input id="workCountry" name="workCountry" defaultValue={initial.workCountry ?? "Ethiopia"} maxLength={80} className="input" required /></Field>
        </div>}
      </fieldset>
      <fieldset>
        <legend className="label">{t("jobForm.budget")} <span className="font-normal text-slate-500">{t("jobForm.budgetHint")}</span></legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label htmlFor="currency" className="label">{t("jobForm.currency")}</label>
            <select id="currency" name="currency" defaultValue={initial.currency ?? "ETB"} className="input"><option value="ETB">{t("labels.currency.ETB")}</option><option value="USD">{t("labels.currency.USD")}</option></select></div>
          <Field label={t("jobForm.minimum")} htmlFor="budgetMin" error={e("budgetMin")}><input id="budgetMin" name="budgetMin" type="number" min="0" step="0.01" defaultValue={initial.budgetMin} className="input" required /></Field>
          <Field label={t("jobForm.maximum")} htmlFor="budgetMax" error={e("budgetMax")}><input id="budgetMax" name="budgetMax" type="number" min="0" step="0.01" defaultValue={initial.budgetMax} className="input" required /></Field>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("jobForm.deliveryDate")} htmlFor="expectedDeliveryDate" error={e("expectedDeliveryDate")}>
          <DateInput id="expectedDeliveryDate" name="expectedDeliveryDate" defaultValue={initial.expectedDeliveryDate ?? ""} /></Field>
        <Field label={t("jobForm.applicationDeadline")} htmlFor="applicationDeadline" error={e("applicationDeadline")} hint={t("jobForm.applicationDeadlineHint")}>
          <DateInput id="applicationDeadline" name="applicationDeadline" defaultValue={initial.applicationDeadline ?? ""} /></Field>
        <Field label={t("jobForm.freelancersNeeded")} htmlFor="freelancersNeeded" error={e("freelancersNeeded")}>
          <input id="freelancersNeeded" name="freelancersNeeded" type="number" min="1" max="50" defaultValue={initial.freelancersNeeded ?? 1} className="input" /></Field>
      </div>
      <fieldset>
        <legend className="label">{t("jobForm.questions")} <span className="font-normal text-slate-500">{t("jobForm.questionsHint")}</span></legend>
        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={i} className="flex gap-2">
              <label htmlFor={`sq-${i}`} className="sr-only">{t("jobForm.question", { n: i + 1 })}</label>
              <input id={`sq-${i}`} value={q} maxLength={300} onChange={(ev) => setQuestions(questions.map((x, j) => (j === i ? ev.target.value : x)))} className="input" />
              <button type="button" className="btn-secondary" onClick={() => setQuestions(questions.filter((_, j) => j !== i))} aria-label={t("jobForm.removeQuestion", { n: i + 1 })}>{t("common.remove")}</button>
            </div>
          ))}
          {questions.length < 5 && <button type="button" className="btn-secondary" onClick={() => setQuestions([...questions, ""])}>{t("jobForm.addQuestion")}</button>}
        </div>
      </fieldset>
      <p className="text-sm text-slate-500">{t("jobForm.attachAfter")}</p>
      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row">
        <button className="btn-primary" disabled={busy}>{busy ? t("common.saving") : isDraft ? t("jobForm.publish") : t("jobForm.saveChanges")}</button>
        {isDraft && <button type="button" className="btn-secondary" disabled={busy} onClick={(ev) => submit(ev.currentTarget.form!, false)}>{t("jobForm.saveDraft")}</button>}
      </div>
    </form>
  );
}
