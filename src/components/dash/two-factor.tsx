"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";

/** Security page: turn two-factor sign-in on (scan QR, confirm code, save recovery codes) or off. */
export function TwoFactorSettings({ enabled, recoveryLeft }: { enabled: boolean; recoveryLeft: number }) {
  const { t } = useT();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [mode, setMode] = useState<"" | "disable" | "regen">("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e instanceof ApiError ? e.message : t("common.failed")); } finally { setBusy(false); } };

  if (codes) return (
    <div className="space-y-3">
      <Alert kind="success">{t("twoFactor.codesTitle")}</Alert>
      <p className="text-sm">{t("twoFactor.codesBody")}</p>
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-canvas p-4 font-mono text-sm sm:grid-cols-5">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => navigator.clipboard?.writeText(codes.join("\n")).catch(() => {})}>{t("share.copy")}</button>
        <button type="button" className="btn-primary" onClick={() => location.reload()}>{t("twoFactor.saved")}</button>
      </div>
    </div>);

  if (enabled) return (
    <div className="space-y-3 text-sm">
      <p className="font-semibold text-brand">✓ {t("twoFactor.on")}</p>
      <p>{t("twoFactor.recoveryLeft", { n: recoveryLeft })}</p>
      {err && <Alert>{err}</Alert>}
      {mode === "" && <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" onClick={() => setMode("regen")}>{t("twoFactor.newCodes")}</button>
        <button type="button" className="btn-danger" onClick={() => setMode("disable")}>{t("twoFactor.turnOff")}</button></div>}
      {mode !== "" && <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => {
        if (mode === "disable") { await api("/api/me/2fa", { body: { action: "disable", password: f.get("password"), code: f.get("code") } }); location.reload(); }
        else { const r = await api<{ recoveryCodes: string[] }>("/api/me/2fa", { body: { action: "regenerate", code: f.get("code") } }); setCodes(r.recoveryCodes); }
      }); }}>
        {mode === "disable" && <label className="block text-sm font-medium">{t("auth.password")}<input name="password" type="password" autoComplete="current-password" required className="input mt-1" /></label>}
        <label className="block text-sm font-medium">{t("twoFactor.code")}<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="input mt-1 font-mono tracking-widest" /></label>
        <div className="flex gap-2"><button className={mode === "disable" ? "btn-danger" : "btn-primary"} disabled={busy}>{t(mode === "disable" ? "twoFactor.turnOff" : "twoFactor.newCodes")}</button>
          <button type="button" className="btn-secondary" onClick={() => setMode("")}>{t("common.cancel")}</button></div>
      </form>}
    </div>);

  if (!setup) return (
    <div className="space-y-3 text-sm">
      <p>{t("twoFactor.intro")}</p>
      {err && <Alert>{err}</Alert>}
      <button type="button" className="btn-primary" disabled={busy} onClick={() => run(async () => setSetup(await api<{ qr: string; secret: string }>("/api/me/2fa", { body: { action: "setup" } })))}>{t("twoFactor.turnOn")}</button>
    </div>);

  return (
    <div className="space-y-4 text-sm">
      <ol className="list-decimal space-y-1 pl-5"><li>{t("twoFactor.step1")}</li><li>{t("twoFactor.step2")}</li><li>{t("twoFactor.step3")}</li></ol>
      <div className="flex flex-wrap items-center gap-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt={t("twoFactor.qrAlt")} width={180} height={180} className="rounded-lg border border-slate-200" />
        <div><p className="text-xs text-slate-500">{t("twoFactor.manual")}</p><p className="mt-1 select-all font-mono text-base tracking-wider text-navy">{setup.secret}</p></div>
      </div>
      {err && <Alert>{err}</Alert>}
      <form className="flex max-w-sm items-end gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(async () => {
        const r = await api<{ recoveryCodes: string[] }>("/api/me/2fa", { body: { action: "enable", code: f.get("code") } }); setCodes(r.recoveryCodes);
      }); }}>
        <label className="min-w-0 flex-1 text-sm font-medium">{t("twoFactor.code")}<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="input mt-1 font-mono tracking-widest" /></label>
        <button className="btn-primary" disabled={busy}>{t("twoFactor.confirm")}</button>
      </form>
    </div>);
}
