"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { LABELS } from "@/lib/validators";
import { Alert, Field } from "@/components/ui";

export type JobInitial = {
  id?: string; status?: string; title?: string; description?: string; categoryId?: number; skills?: string[];
  projectType?: string; budgetMin?: string; budgetMax?: string; currency?: string; experienceLevel?: string;
  duration?: string; expectedDeliveryDate?: string | null; freelancersNeeded?: number; screeningQuestions?: string[];
};

export function JobForm({ categories, initial = {} }: { categories: { id: number; name: string }[]; initial?: JobInitial }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const [questions, setQuestions] = useState<string[]>(initial.screeningQuestions ?? []);
  const isDraft = !initial.id || initial.status === "draft";
  const e = (k: string) => fe[k]?.[0];

  async function submit(form: HTMLFormElement, publish: boolean) {
    const f = new FormData(form);
    const payload = {
      title: f.get("title"), description: f.get("description"), categoryId: f.get("categoryId"),
      skills: String(f.get("skills") ?? "").split(",").map((s) => s.trim()).filter(Boolean),
      projectType: f.get("projectType"), budgetMin: f.get("budgetMin"), budgetMax: f.get("budgetMax"), currency: f.get("currency"),
      experienceLevel: f.get("experienceLevel"), duration: f.get("duration"), expectedDeliveryDate: f.get("expectedDeliveryDate"),
      freelancersNeeded: f.get("freelancersNeeded"), screeningQuestions: questions.map((q) => q.trim()).filter(Boolean), publish,
    };
    setBusy(true); setError(null); setFe({});
    try {
      const r = initial.id ? (await api(`/api/jobs/${initial.id}`, { method: "PATCH", body: payload }), { job: { id: initial.id } })
        : await api<{ job: { id: string } }>("/api/jobs", { body: payload });
      window.location.href = `/dashboard/client/jobs/${r.job.id}`;
    } catch (err) {
      if (err instanceof ApiError) { setError(err.message); setFe(err.fields ?? {}); } else setError("Network error");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally { setBusy(false); }
  }

  return (
    <form className="card space-y-5 p-6" noValidate onSubmit={(ev) => { ev.preventDefault(); submit(ev.currentTarget, true); }}>
      {error && <Alert>{error}</Alert>}
      <Field label="Job title" htmlFor="title" error={e("title")} required><input id="title" name="title" defaultValue={initial.title} maxLength={160} className="input" required /></Field>
      <Field label="Job description" htmlFor="description" error={e("description")} hint="At least 30 characters. Describe the work, deliverables and anything the freelancer should know." required>
        <textarea id="description" name="description" defaultValue={initial.description} rows={10} className="input" required /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="categoryId" error={e("categoryId")} required>
          <select id="categoryId" name="categoryId" defaultValue={initial.categoryId ?? ""} className="input" required>
            <option value="" disabled>Choose a category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Required skills" htmlFor="skills" error={e("skills")} hint="Separate with commas, e.g. WordPress, SEO" required>
          <input id="skills" name="skills" defaultValue={initial.skills?.join(", ")} className="input" required /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Project type" htmlFor="projectType" required>
          <select id="projectType" name="projectType" defaultValue={initial.projectType ?? "fixed"} className="input">
            {Object.entries(LABELS.projectType).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Experience level" htmlFor="experienceLevel" required>
          <select id="experienceLevel" name="experienceLevel" defaultValue={initial.experienceLevel ?? "intermediate"} className="input">
            {Object.entries(LABELS.experience).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Project duration" htmlFor="duration" required>
          <select id="duration" name="duration" defaultValue={initial.duration ?? "lt_1_month"} className="input">
            {Object.entries(LABELS.duration).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <fieldset>
        <legend className="label">Budget <span className="font-normal text-slate-500">(per hour for hourly jobs)</span></legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><label htmlFor="currency" className="label">Currency</label>
            <select id="currency" name="currency" defaultValue={initial.currency ?? "ETB"} className="input"><option value="ETB">ETB — Ethiopian Birr</option><option value="USD">USD — US Dollar</option></select></div>
          <Field label="Minimum" htmlFor="budgetMin" error={e("budgetMin")}><input id="budgetMin" name="budgetMin" type="number" min="0" step="0.01" defaultValue={initial.budgetMin} className="input" required /></Field>
          <Field label="Maximum" htmlFor="budgetMax" error={e("budgetMax")}><input id="budgetMax" name="budgetMax" type="number" min="0" step="0.01" defaultValue={initial.budgetMax} className="input" required /></Field>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Expected delivery date" htmlFor="expectedDeliveryDate" error={e("expectedDeliveryDate")}>
          <input id="expectedDeliveryDate" name="expectedDeliveryDate" type="date" defaultValue={initial.expectedDeliveryDate ?? ""} className="input" /></Field>
        <Field label="Number of freelancers needed" htmlFor="freelancersNeeded" error={e("freelancersNeeded")}>
          <input id="freelancersNeeded" name="freelancersNeeded" type="number" min="1" max="50" defaultValue={initial.freelancersNeeded ?? 1} className="input" /></Field>
      </div>
      <fieldset>
        <legend className="label">Screening questions <span className="font-normal text-slate-500">(optional, up to 5)</span></legend>
        <div className="space-y-2">
          {questions.map((q, i) => (
            <div key={i} className="flex gap-2">
              <label htmlFor={`sq-${i}`} className="sr-only">Question {i + 1}</label>
              <input id={`sq-${i}`} value={q} maxLength={300} onChange={(ev) => setQuestions(questions.map((x, j) => (j === i ? ev.target.value : x)))} className="input" />
              <button type="button" className="btn-secondary" onClick={() => setQuestions(questions.filter((_, j) => j !== i))} aria-label={`Remove question ${i + 1}`}>Remove</button>
            </div>
          ))}
          {questions.length < 5 && <button type="button" className="btn-secondary" onClick={() => setQuestions([...questions, ""])}>+ Add question</button>}
        </div>
      </fieldset>
      <p className="text-sm text-slate-500">You can add attachments after saving.</p>
      <div className="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row">
        <button className="btn-primary" disabled={busy}>{busy ? "Saving…" : isDraft ? "Publish job" : "Save changes"}</button>
        {isDraft && <button type="button" className="btn-secondary" disabled={busy} onClick={(ev) => submit(ev.currentTarget.form!, false)}>Save as draft</button>}
      </div>
    </form>
  );
}
