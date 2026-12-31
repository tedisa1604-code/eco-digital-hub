"use client";
import { useRef, useState, type FormEvent } from "react";
import { DateInput } from "@/components/date-input";
import { api, ApiError, assertSamePassword } from "@/lib/client";
import { useT } from "@/i18n/client";
import { LanguageSelect } from "@/components/language-select";
import { Alert, Avatar, Field } from "@/components/ui";
import { ChipsInput } from "@/components/onboarding/chips";
import { PortfolioMedia } from "@/components/market/portfolio-media";

function useForm() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [fe, setFe] = useState<Record<string, string[]>>({});
  const run = async (fn: () => Promise<void>, ok = t("settings.saved")) => {
    setBusy(true); setMsg(null); setFe({});
    try { await fn(); setMsg({ kind: "success", text: ok }); }
    catch (e) { if (e instanceof ApiError) { setMsg({ kind: "error", text: e.message }); setFe(e.fields ?? {}); } else setMsg({ kind: "error", text: t("common.networkError") }); }
    finally { setBusy(false); }
  };
  return { busy, msg, fe, run };
}
const vals = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

export function AvatarUpload({ name, url }: { name: string; url: string | null }) {
  const { t } = useT();
  const [src, setSrc] = useState(url); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <Avatar name={name} url={src} size={80} />
      <div className="space-y-2">
        {err && <Alert>{err}</Alert>}
        <label htmlFor="avatar" className="label">{t("settings.photo")}</label>
        <input ref={ref} id="avatar" type="file" accept="image/png,image/jpeg,image/webp" className="block text-sm" disabled={busy} onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return; const fd = new FormData(); fd.append("file", f); setBusy(true); setErr(null);
          try { const r = await api<{ avatarUrl: string }>("/api/me/avatar", { form: fd }); setSrc(r.avatarUrl); }
          catch (er) { setErr(er instanceof Error ? er.message : t("common.uploadFailed")); } finally { setBusy(false); if (ref.current) ref.current.value = ""; }
        }} />
        {src && <button type="button" className="text-sm text-red-700 underline" onClick={async () => { await api("/api/me/avatar", { method: "DELETE" }); setSrc(null); }}>{t("settings.removePhoto")}</button>}
      </div>
    </div>
  );
}

export function AccountForm({ initial }: { initial: { fullName: string; email: string; phone: string | null; country: string | null; city: string | null;
  region?: string | null; address?: string | null; gender?: string | null; dateOfBirth?: string | null } }) {
  const { t } = useT();
  const f = useForm();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = vals(e); f.run(() => api("/api/me/account", { method: "PATCH", body: v })); }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("settings.fullName")} htmlFor="fullName" error={f.fe.fullName?.[0]} required><input id="fullName" name="fullName" defaultValue={initial.fullName} className="input" required /></Field>
      <Field label={t("settings.email")} htmlFor="email-ro" hint={t("settings.emailHint")}><input id="email-ro" value={initial.email} readOnly disabled className="input" /></Field>
      <Field label={t("settings.phone")} htmlFor="phone" error={f.fe.phone?.[0]}><input id="phone" name="phone" type="tel" defaultValue={initial.phone ?? ""} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.country")} htmlFor="country"><input id="country" name="country" defaultValue={initial.country ?? ""} className="input" /></Field>
        <Field label={t("settings.city")} htmlFor="city"><input id="city" name="city" defaultValue={initial.city ?? ""} className="input" /></Field>
        <Field label={t("settings.region")} htmlFor="region" hint={t("common.optional")}><input id="region" name="region" defaultValue={initial.region ?? ""} className="input" /></Field>
        <Field label={t("settings.address")} htmlFor="address" hint={t("common.optional")}><input id="address" name="address" defaultValue={initial.address ?? ""} autoComplete="street-address" className="input" /></Field>
        <Field label={t("settings.gender")} htmlFor="gender" hint={t("common.optional")}><select id="gender" name="gender" defaultValue={initial.gender ?? ""} className="input">
          <option value="">—</option>{["female", "male", "other", "prefer_not"].map((k) => <option key={k} value={k}>{t(`labels.gender.${k}`)}</option>)}</select></Field>
        <Field label={t("settings.dateOfBirth")} htmlFor="dateOfBirth" error={f.fe.dateOfBirth?.[0]} hint={t("settings.dobHint")}>
          <DateInput id="dateOfBirth" name="dateOfBirth" defaultValue={initial.dateOfBirth ?? ""} /></Field>
      </div>
      <div><p className="label">{t("settings.language")}</p><LanguageSelect /><p className="mt-1 text-xs text-slate-500">{t("settings.languageHint")}</p></div>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("settings.saveAccount")}</button>
    </form>
  );
}

export function ClientProfileForm({ initial }: { initial: { organization: string | null; clientType: string; hiringNeeds: string | null;
  industry?: string | null; website?: string | null; orgSize?: string | null; description?: string | null; contactPerson?: string | null } }) {
  const { t } = useT();
  const f = useForm();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = vals(e); f.run(() => api("/api/me/client-profile", { method: "PUT", body: v })); }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("settings.clientType")} htmlFor="clientType" required>
        <select id="clientType" name="clientType" defaultValue={initial.clientType} className="input">
          {["individual", "company", "startup", "ngo", "government", "organization", "business", "other"].filter((k) => k !== "business" || initial.clientType === "business").map((k) => <option key={k} value={k}>{t(`labels.clientType.${k}`)}</option>)}</select></Field>
      <Field label={t("settings.organization")} htmlFor="organization" hint={t("common.optional")}><input id="organization" name="organization" defaultValue={initial.organization ?? ""} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.industry")} htmlFor="industry" hint={t("common.optional")}><input id="industry" name="industry" defaultValue={initial.industry ?? ""} className="input" /></Field>
        <Field label={t("settings.orgSize")} htmlFor="orgSize" hint={t("common.optional")}><select id="orgSize" name="orgSize" defaultValue={initial.orgSize ?? ""} className="input">
          <option value="">—</option>{["1", "2_10", "11_50", "51_200", "201_1000", "1000_plus"].map((k) => <option key={k} value={k}>{t(`labels.orgSize.${k}`)}</option>)}</select></Field>
        <Field label={t("settings.website")} htmlFor="website" error={f.fe.website?.[0]} hint="https://…"><input id="website" name="website" type="url" defaultValue={initial.website ?? ""} className="input" /></Field>
        <Field label={t("settings.contactPerson")} htmlFor="contactPerson" hint={t("common.optional")}><input id="contactPerson" name="contactPerson" defaultValue={initial.contactPerson ?? ""} className="input" /></Field>
      </div>
      <Field label={t("settings.orgDescription")} htmlFor="description" hint={t("common.optional")}><textarea id="description" name="description" rows={3} defaultValue={initial.description ?? ""} className="input" /></Field>
      <Field label={t("settings.hiringNeeds")} htmlFor="hiringNeeds" error={f.fe.hiringNeeds?.[0]}><textarea id="hiringNeeds" name="hiringNeeds" rows={4} defaultValue={initial.hiringNeeds ?? ""} className="input" /></Field>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("settings.saveClient")}</button>
    </form>
  );
}

export function FreelancerProfileForm({ initial, categories }: {
  initial: { title: string | null; bio: string | null; experience: string | null; education: string | null; languages: string[];
    hourlyRate: string | null; rateCurrency: string; availability: string; skills: string[]; categoryIds: number[];
    yearsExperience?: number | null; employmentStatus?: string | null; workArrangement?: string | null; certifications?: string | null;
    serviceDescription?: string | null; headline?: string | null; portfolioUrl?: string | null; linkedinUrl?: string | null; otherLinks?: string[]; searchVisible?: boolean };
  categories: { id: number; name: string }[];
}) {
  const { t } = useT();
  const f = useForm();
  const [skills, setSkills] = useState(initial.skills); const [cats, setCats] = useState(initial.categoryIds);
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      const split = (k: string) => String(fd.get(k) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      f.run(async () => { await api("/api/me/freelancer-profile", { method: "PUT", body: {
        title: fd.get("title"), bio: fd.get("bio"), experience: fd.get("experience"), education: fd.get("education"),
        languages: split("languages"), hourlyRate: fd.get("hourlyRate") || undefined, rateCurrency: fd.get("rateCurrency"),
        availability: fd.get("availability"), skills: split("skills"), categoryIds: fd.getAll("categoryIds").map(Number),
        yearsExperience: fd.get("yearsExperience") ?? "", employmentStatus: fd.get("employmentStatus") ?? "", workArrangement: fd.get("workArrangement") ?? "",
        certifications: fd.get("certifications") ?? "", serviceDescription: fd.get("serviceDescription") ?? "", headline: fd.get("headline") ?? "",
        portfolioUrl: fd.get("portfolioUrl") ?? "", linkedinUrl: fd.get("linkedinUrl") ?? "",
        otherLinks: String(fd.get("otherLinks") ?? "").split(/[\s,]+/).map((s) => s.trim()).filter(Boolean),
        searchVisible: fd.get("searchVisible") === "on",
      } }); setTimeout(() => location.reload(), 600); });
    }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("settings.title")} htmlFor="title" error={f.fe.title?.[0]} hint={t("settings.titleHint")} required>
        <input id="title" name="title" defaultValue={initial.title ?? ""} className="input" required /></Field>
      <Field label={t("settings.headline")} htmlFor="headline" error={f.fe.headline?.[0]} hint={t("settings.headlineHint")}>
        <input id="headline" name="headline" maxLength={220} defaultValue={initial.headline ?? ""} placeholder={t("settings.headlinePlaceholder")} className="input" /></Field>
      <Field label={t("settings.bio")} htmlFor="bio" error={f.fe.bio?.[0]}><textarea id="bio" name="bio" rows={5} defaultValue={initial.bio ?? ""} className="input" /></Field>
      <ChipsInput name="skills" label={t("settings.skills")} values={skills} onChange={setSkills} max={30} suggestUrl={`/api/skills?category=${cats.join(",")}`}
        placeholder={t("jobWizard.skillsPlaceholder")} error={f.fe.skills?.[0]} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("settings.hourlyRate")} htmlFor="hourlyRate" error={f.fe.hourlyRate?.[0]}><input id="hourlyRate" name="hourlyRate" type="number" min="0" step="0.01" defaultValue={initial.hourlyRate ?? ""} className="input" /></Field>
        <Field label={t("settings.currency")} htmlFor="rateCurrency"><select id="rateCurrency" name="rateCurrency" defaultValue={initial.rateCurrency} className="input"><option value="ETB">ETB</option><option value="USD">USD</option></select></Field>
        <Field label={t("settings.availability")} htmlFor="availability"><select id="availability" name="availability" defaultValue={initial.availability} className="input">
          {["full_time", "part_time", "as_needed", "unavailable"].map((k) => <option key={k} value={k}>{t(`labels.availability.${k}`)}</option>)}</select></Field>
      </div>
      <Field label={t("settings.languages")} htmlFor="languages" hint={t("settings.languagesHint")}><input id="languages" name="languages" defaultValue={initial.languages.join(", ")} className="input" /></Field>
      <Field label={t("settings.experience")} htmlFor="experience"><textarea id="experience" name="experience" rows={4} defaultValue={initial.experience ?? ""} className="input" /></Field>
      <Field label={t("settings.education")} htmlFor="education"><textarea id="education" name="education" rows={3} defaultValue={initial.education ?? ""} className="input" /></Field>
      <Field label={t("settings.serviceDescription")} htmlFor="serviceDescription" hint={t("settings.serviceDescriptionHint")}><textarea id="serviceDescription" name="serviceDescription" rows={4} defaultValue={initial.serviceDescription ?? ""} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("settings.yearsExperience")} htmlFor="yearsExperience" error={f.fe.yearsExperience?.[0]}><input id="yearsExperience" name="yearsExperience" type="number" min={0} max={60} defaultValue={initial.yearsExperience ?? ""} className="input" /></Field>
        <Field label={t("settings.employmentStatus")} htmlFor="employmentStatus"><select id="employmentStatus" name="employmentStatus" defaultValue={initial.employmentStatus ?? ""} className="input">
          <option value="">—</option>{["freelancer", "employed", "self_employed", "student", "unemployed"].map((k) => <option key={k} value={k}>{t(`labels.employment.${k}`)}</option>)}</select></Field>
        <Field label={t("settings.workArrangement")} htmlFor="workArrangement"><select id="workArrangement" name="workArrangement" defaultValue={initial.workArrangement ?? ""} className="input">
          <option value="">—</option>{["remote", "onsite", "hybrid"].map((k) => <option key={k} value={k}>{t(`labels.arrangement.${k}`)}</option>)}</select></Field>
      </div>
      <Field label={t("settings.certifications")} htmlFor="certifications" hint={t("common.optional")}><textarea id="certifications" name="certifications" rows={3} defaultValue={initial.certifications ?? ""} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.portfolioUrl")} htmlFor="portfolioUrl" error={f.fe.portfolioUrl?.[0]} hint="https://…"><input id="portfolioUrl" name="portfolioUrl" type="url" defaultValue={initial.portfolioUrl ?? ""} className="input" /></Field>
        <Field label={t("settings.linkedinUrl")} htmlFor="linkedinUrl" error={f.fe.linkedinUrl?.[0]} hint="https://linkedin.com/in/…"><input id="linkedinUrl" name="linkedinUrl" type="url" defaultValue={initial.linkedinUrl ?? ""} className="input" /></Field>
      </div>
      <Field label={t("settings.otherLinks")} htmlFor="otherLinks" error={f.fe.otherLinks?.[0]} hint={t("settings.otherLinksHint")}><input id="otherLinks" name="otherLinks" defaultValue={(initial.otherLinks ?? []).join(", ")} className="input" /></Field>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="searchVisible" defaultChecked={initial.searchVisible ?? true} className="mt-0.5 h-4 w-4 accent-brand" />
        <span><span className="font-semibold text-navy">{t("settings.searchVisible")}</span><br /><span className="text-slate-500">{t("settings.searchVisibleHint")}</span></span></label>
      <fieldset><legend className="label">{t("settings.categories")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">{categories.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="categoryIds" value={c.id} checked={cats.includes(c.id)}
            onChange={(e) => setCats(e.target.checked ? [...cats, c.id] : cats.filter((x) => x !== c.id))} className="h-4 w-4 accent-brand" />{c.name}</label>))}</div>
      </fieldset>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("settings.saveProfile")}</button>
    </form>
  );
}

export function ChangePasswordForm() {
  const { t } = useT();
  const f = useForm();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = vals(e); const form = e.currentTarget;
      f.run(async () => { const { confirmPassword, ...body } = v; assertSamePassword(v.newPassword, confirmPassword, t("auth.passwordMismatch")); await api("/api/auth/change-password", { body }); form.reset(); }, t("security.changed")); }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("security.current")} htmlFor="currentPassword" required><input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" className="input" required /></Field>
      <Field label={t("security.new")} htmlFor="newPassword" error={f.fe.newPassword?.[0]} hint={t("security.newHint")} required>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" className="input" required /></Field>
      <Field label={t("auth.confirmPassword")} htmlFor="confirmPassword" error={f.fe.confirmPassword?.[0]} required>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" className="input" required /></Field>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("security.change")}</button>
    </form>
  );
}

export function SignOutEverywhere() {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return <button type="button" className="btn-danger" disabled={busy} onClick={async () => {
    if (!confirm(t("security.signOutConfirm"))) return;
    setBusy(true); await api("/api/auth/sessions", { method: "DELETE" }).catch(() => {}); location.href = "/login";
  }}>{busy ? t("security.signingOut") : t("security.signOutAll")}</button>;
}

export function PortfolioManager({ items: init }: { items: { id: string; title: string; description: string | null; url: string | null; files: { id: string; fileName: string; mimeType: string }[] }[] }) {
  const { t } = useT();
  const [items, setItems] = useState(init); const f = useForm(); const [err, setErr] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <form className="card space-y-4 p-6" noValidate onSubmit={(e) => { e.preventDefault(); const v = vals(e); const form = e.currentTarget;
        f.run(async () => { const r = await api<{ item: { id: string; title: string; description: string | null; url: string | null } }>("/api/me/portfolio", { body: v });
          setItems([{ ...r.item, files: [] }, ...items]); form.reset(); }, t("portfolioPage.added")); }}>
        <h2 className="text-lg">{t("portfolioPage.add")}</h2>
        {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
        <Field label={t("portfolioPage.itemTitle")} htmlFor="pf-title" error={f.fe.title?.[0]} required><input id="pf-title" name="title" className="input" required /></Field>
        <Field label={t("portfolioPage.description")} htmlFor="pf-desc"><textarea id="pf-desc" name="description" rows={3} className="input" /></Field>
        <Field label={t("portfolioPage.link")} htmlFor="pf-url" error={f.fe.url?.[0]} hint={t("portfolioPage.linkHint")}><input id="pf-url" name="url" type="url" className="input" /></Field>
        <button className="btn-primary" disabled={f.busy}>{f.busy ? t("portfolioPage.adding") : t("portfolioPage.addItem")}</button>
      </form>
      {err && <Alert>{err}</Alert>}
      <ul className="grid gap-4 md:grid-cols-2">{items.map((it) => (
        <li key={it.id} className="card space-y-3 p-5">
          <h3 className="text-base">{it.title}</h3>
          {it.description && <p className="text-sm">{it.description}</p>}
          {it.url && /^https?:\/\//i.test(it.url) && <a href={it.url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand">{it.url}</a>}
          {it.files.length > 0 && <ul className="space-y-2">{it.files.map((x) => <li key={x.id}><PortfolioMedia id={x.id} mimeType={x.mimeType} fileName={x.fileName} alt={it.title} /></li>)}</ul>}
          <div><label htmlFor={`pf-file-${it.id}`} className="label">{t("portfolioPage.addFile")}</label>
            <p className="mb-1 text-xs text-slate-500">{t("portfolioPage.fileTypes")}</p>
            <input id={`pf-file-${it.id}`} type="file" accept=".png,.jpg,.jpeg,.webp,.gif,.mp3,.wav,.m4a,.ogg,.flac,.mp4,.mov,.webm,.pdf,.zip,.docx,.xlsx,.pptx,image/*,audio/*,video/*" className="block text-sm" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return; const fd = new FormData(); fd.append("file", file); setErr(null);
              try { const r = await api<{ attachment: { id: string; fileName: string; mimeType: string } }>(`/api/me/portfolio/${it.id}/attachments`, { form: fd });
                setItems(items.map((x) => (x.id === it.id ? { ...x, files: [...x.files, r.attachment] } : x))); }
              catch (er) { setErr(er instanceof Error ? er.message : t("common.uploadFailed")); } e.target.value = "";
            }} /></div>
          <button type="button" className="btn-danger" onClick={async () => {
            if (!confirm(t("portfolioPage.deleteConfirm", { title: it.title }))) return;
            try { await api(`/api/me/portfolio/${it.id}`, { method: "DELETE" }); setItems(items.filter((x) => x.id !== it.id)); } catch (er) { setErr(er instanceof Error ? er.message : t("common.failed")); }
          }}>{t("common.delete")}</button>
        </li>))}</ul>
    </div>
  );
}

export function MarkAllRead() {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  return <button type="button" className="btn-secondary" disabled={busy} onClick={async () => { setBusy(true); await api("/api/notifications", { body: {} }); location.reload(); }}>{t("notificationsPage.markAll")}</button>;
}

export function DeleteAccount() {
  const { t } = useT();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState(false);
  return (<form className="space-y-3" onSubmit={async (e) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); setBusy(true); setErr(null);
    try { await api("/api/me/delete", { body: { password: f.get("password"), confirm: f.get("confirm") === "on" } }); location.href = "/?deleted=1"; }
    catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); setBusy(false); }
  }}>
    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1 h-4 w-4 accent-red-700" checked={ok} onChange={(e) => setOk(e.target.checked)} />{t("privacy.deleteCheck")}</label>
    <label className="block text-sm font-semibold text-navy" htmlFor="del-pw">{t("privacy.deletePassword")}</label>
    <input id="del-pw" name="password" type="password" required autoComplete="current-password" className="input max-w-sm" />
    <button className="btn-danger" disabled={busy || !ok}>{t("privacy.deleteButton")}</button>
  </form>);
}

/** Activity-email switch. Account emails (verification, password reset) are always sent. */
export function EmailPrefs({ on: init, suppressed, verified }: { on: boolean; suppressed: boolean; verified: boolean }) {
  const { t } = useT();
  const [on, setOn] = useState(init && !suppressed); const [busy, setBusy] = useState(false);
  return (<section className="card mb-6 space-y-2 p-5" aria-labelledby="ep-h">
    <h2 id="ep-h" className="text-lg">{t("emailPrefs.title")}</h2>
    <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={on} disabled={busy}
      onChange={async (e) => { const v = e.target.checked; setBusy(true); try { await api("/api/me/email-prefs", { body: { on: v } }); setOn(v); } finally { setBusy(false); } }} />
      <span>{t("emailPrefs.label")}<span className="block text-xs text-slate-500">{t("emailPrefs.hint")}</span></span></label>
    {suppressed && !on && <p className="text-xs text-amber-800">{t("emailPrefs.suppressed")}</p>}
    {!verified && <p className="text-xs text-amber-800">{t("emailPrefs.unverified")}</p>}
  </section>);
}
