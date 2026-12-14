"use client";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/client";
import { useT } from "@/i18n/client";
import { LanguageSelect } from "@/components/language-select";
import { Alert, Avatar, Field } from "@/components/ui";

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

export function AccountForm({ initial }: { initial: { fullName: string; email: string; phone: string | null; country: string | null; city: string | null } }) {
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
      </div>
      <div><p className="label">{t("settings.language")}</p><LanguageSelect /><p className="mt-1 text-xs text-slate-500">{t("settings.languageHint")}</p></div>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("settings.saveAccount")}</button>
    </form>
  );
}

export function ClientProfileForm({ initial }: { initial: { organization: string | null; clientType: string; hiringNeeds: string | null } }) {
  const { t } = useT();
  const f = useForm();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = vals(e); f.run(() => api("/api/me/client-profile", { method: "PUT", body: v })); }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("settings.clientType")} htmlFor="clientType" required>
        <select id="clientType" name="clientType" defaultValue={initial.clientType} className="input">
          {["individual", "business", "organization", "ngo"].map((k) => <option key={k} value={k}>{t(`labels.clientType.${k}`)}</option>)}</select></Field>
      <Field label={t("settings.organization")} htmlFor="organization" hint={t("common.optional")}><input id="organization" name="organization" defaultValue={initial.organization ?? ""} className="input" /></Field>
      <Field label={t("settings.hiringNeeds")} htmlFor="hiringNeeds" error={f.fe.hiringNeeds?.[0]}><textarea id="hiringNeeds" name="hiringNeeds" rows={4} defaultValue={initial.hiringNeeds ?? ""} className="input" /></Field>
      <button className="btn-primary" disabled={f.busy}>{f.busy ? t("common.saving") : t("settings.saveClient")}</button>
    </form>
  );
}

export function FreelancerProfileForm({ initial, categories }: {
  initial: { title: string | null; bio: string | null; experience: string | null; education: string | null; languages: string[];
    hourlyRate: string | null; rateCurrency: string; availability: string; skills: string[]; categoryIds: number[] };
  categories: { id: number; name: string }[];
}) {
  const { t } = useT();
  const f = useForm();
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      const split = (k: string) => String(fd.get(k) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      f.run(async () => { await api("/api/me/freelancer-profile", { method: "PUT", body: {
        title: fd.get("title"), bio: fd.get("bio"), experience: fd.get("experience"), education: fd.get("education"),
        languages: split("languages"), hourlyRate: fd.get("hourlyRate") || undefined, rateCurrency: fd.get("rateCurrency"),
        availability: fd.get("availability"), skills: split("skills"), categoryIds: fd.getAll("categoryIds").map(Number),
      } }); setTimeout(() => location.reload(), 600); });
    }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("settings.title")} htmlFor="title" error={f.fe.title?.[0]} hint={t("settings.titleHint")} required>
        <input id="title" name="title" defaultValue={initial.title ?? ""} className="input" required /></Field>
      <Field label={t("settings.bio")} htmlFor="bio" error={f.fe.bio?.[0]}><textarea id="bio" name="bio" rows={5} defaultValue={initial.bio ?? ""} className="input" /></Field>
      <Field label={t("settings.skills")} htmlFor="skills" error={f.fe.skills?.[0]} hint={t("settings.commaHint")}><input id="skills" name="skills" defaultValue={initial.skills.join(", ")} className="input" /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("settings.hourlyRate")} htmlFor="hourlyRate" error={f.fe.hourlyRate?.[0]}><input id="hourlyRate" name="hourlyRate" type="number" min="0" step="0.01" defaultValue={initial.hourlyRate ?? ""} className="input" /></Field>
        <Field label={t("settings.currency")} htmlFor="rateCurrency"><select id="rateCurrency" name="rateCurrency" defaultValue={initial.rateCurrency} className="input"><option value="ETB">ETB</option><option value="USD">USD</option></select></Field>
        <Field label={t("settings.availability")} htmlFor="availability"><select id="availability" name="availability" defaultValue={initial.availability} className="input">
          {["full_time", "part_time", "as_needed", "unavailable"].map((k) => <option key={k} value={k}>{t(`labels.availability.${k}`)}</option>)}</select></Field>
      </div>
      <Field label={t("settings.languages")} htmlFor="languages" hint={t("settings.languagesHint")}><input id="languages" name="languages" defaultValue={initial.languages.join(", ")} className="input" /></Field>
      <Field label={t("settings.experience")} htmlFor="experience"><textarea id="experience" name="experience" rows={4} defaultValue={initial.experience ?? ""} className="input" /></Field>
      <Field label={t("settings.education")} htmlFor="education"><textarea id="education" name="education" rows={3} defaultValue={initial.education ?? ""} className="input" /></Field>
      <fieldset><legend className="label">{t("settings.categories")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">{categories.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="categoryIds" value={c.id} defaultChecked={initial.categoryIds.includes(c.id)} className="h-4 w-4 accent-brand" />{c.name}</label>))}</div>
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
      f.run(async () => { await api("/api/auth/change-password", { body: v }); form.reset(); }, t("security.changed")); }}>
      {f.msg && <Alert kind={f.msg.kind}>{f.msg.text}</Alert>}
      <Field label={t("security.current")} htmlFor="currentPassword" required><input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" className="input" required /></Field>
      <Field label={t("security.new")} htmlFor="newPassword" error={f.fe.newPassword?.[0]} hint={t("security.newHint")} required>
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" className="input" required /></Field>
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

export function PortfolioManager({ items: init }: { items: { id: string; title: string; description: string | null; url: string | null; files: { id: string; fileName: string }[] }[] }) {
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
          {it.url && <a href={it.url} target="_blank" rel="noopener noreferrer" className="text-sm text-brand">{it.url}</a>}
          {it.files.length > 0 && <ul className="text-sm">{it.files.map((x) => <li key={x.id}><a href={`/api/files/portfolio/${x.id}`} className="text-brand">{x.fileName}</a></li>)}</ul>}
          <div><label htmlFor={`pf-file-${it.id}`} className="label">{t("portfolioPage.addFile")}</label>
            <input id={`pf-file-${it.id}`} type="file" accept=".png,.jpg,.jpeg,.webp,.pdf,.zip,.docx,.xlsx,.pptx" className="block text-sm" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return; const fd = new FormData(); fd.append("file", file); setErr(null);
              try { const r = await api<{ attachment: { id: string; fileName: string } }>(`/api/me/portfolio/${it.id}/attachments`, { form: fd });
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
