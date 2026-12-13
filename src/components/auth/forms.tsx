"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null); setFields({});
    try { await fn(); } catch (e) {
      if (e instanceof ApiError) { setError(e.message); setFields(e.fields ?? {}); } else setError("Network error. Please try again.");
    } finally { setBusy(false); }
  }
  return { busy, error, fields, run };
}
const fd = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

export function LoginForm() {
  const s = useSubmit();
  const next = safeNext(useSearchParams().get("next"));
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = fd(e); s.run(async () => {
      const r = await api<{ role: string }>("/api/auth/login", { body: v });
      window.location.href = next ?? (r.role === "admin" ? "/admin" : "/dashboard");
    }); }}>
      {s.error && <Alert>{s.error}</Alert>}
      <Field label="Email" htmlFor="email" required><input id="email" name="email" type="email" autoComplete="email" required className="input" /></Field>
      <Field label="Password" htmlFor="password" required><input id="password" name="password" type="password" autoComplete="current-password" required className="input" /></Field>
      <div className="text-right text-sm"><Link href="/forgot-password" className="text-brand">Forgot password?</Link></div>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? "Logging in…" : "Log in"}</button>
    </form>
  );
}

export function RegisterForm() {
  const s = useSubmit();
  const r = useSearchParams().get("role");
  const initial = r === "freelancer" || r === "client" ? r : null;
  const [role, setRole] = useState<"client" | "freelancer" | null>(initial);
  const err = (k: string) => s.fields[k]?.[0];
  if (!role) return (
    <fieldset>
      <legend className="mb-4 text-lg font-semibold text-navy">How do you want to use Eco Digital Hub?</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {([["client", "I want to hire freelancers", "Post jobs, review proposals and hire professionals."],
           ["freelancer", "I want to work as a freelancer", "Create a profile, find jobs and submit proposals."]] as const).map(([r, t, d]) => (
          <button key={r} type="button" onClick={() => setRole(r)} className="card p-5 text-left transition hover:border-brand hover:shadow">
            <span className="block font-semibold text-navy">{t}</span><span className="mt-1 block text-sm">{d}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = fd(e); s.run(async () => {
      await api("/api/auth/register", { body: { ...v, role, acceptTerms: v.acceptTerms === "on", marketingConsent: v.marketingConsent === "on" } });
      window.location.href = role === "client" ? "/dashboard/client/profile?welcome=1" : "/dashboard/freelancer/profile?welcome=1";
    }); }}>
      <div className="flex items-center justify-between rounded-lg bg-brand-light px-4 py-3 text-sm text-brand-dark">
        <span>Joining as a <strong>{role === "client" ? "client" : "freelancer"}</strong></span>
        <button type="button" className="font-semibold underline" onClick={() => setRole(null)}>Change</button>
      </div>
      {s.error && <Alert>{s.error}</Alert>}
      <Field label="Full name" htmlFor="fullName" error={err("fullName")} required><input id="fullName" name="fullName" autoComplete="name" required className="input" /></Field>
      <Field label="Email" htmlFor="email" error={err("email")} required><input id="email" name="email" type="email" autoComplete="email" required className="input" /></Field>
      <Field label="Password" htmlFor="password" error={err("password")} hint="At least 10 characters with upper and lower case letters and a number." required>
        <input id="password" name="password" type="password" autoComplete="new-password" required className="input" aria-describedby="password-hint" />
      </Field>
      <Field label="Phone number" htmlFor="phone" error={err("phone")}><input id="phone" name="phone" type="tel" autoComplete="tel" className="input" placeholder="+251 9…" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country" htmlFor="country" error={err("country")}><input id="country" name="country" autoComplete="country-name" className="input" defaultValue="Ethiopia" /></Field>
        <Field label="City" htmlFor="city" error={err("city")}><input id="city" name="city" autoComplete="address-level2" className="input" /></Field>
      </div>
      <div className="space-y-2 text-sm">
        <label className="flex items-start gap-2"><input type="checkbox" name="acceptTerms" className="mt-1 h-4 w-4 accent-brand" required />
          <span>I agree to the <Link href="/terms" className="text-brand">Terms of Service</Link> and <Link href="/privacy" className="text-brand">Privacy Policy</Link>.</span></label>
        {err("acceptTerms") && <p className="field-error">{err("acceptTerms")}</p>}
        <label className="flex items-start gap-2"><input type="checkbox" name="marketingConsent" className="mt-1 h-4 w-4 accent-brand" />
          <span>Send me occasional news and job tips (optional).</span></label>
      </div>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? "Creating account…" : "Create account"}</button>
    </form>
  );
}

export function ForgotForm() {
  const s = useSubmit(); const [done, setDone] = useState(false);
  if (done) return <Alert kind="success">If an account exists for that email, we’ve sent a reset link. It expires in 1 hour.</Alert>;
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = fd(e); s.run(async () => { await api("/api/auth/forgot-password", { body: v }); setDone(true); }); }}>
      {s.error && <Alert>{s.error}</Alert>}
      <Field label="Email" htmlFor="email" required><input id="email" name="email" type="email" autoComplete="email" required className="input" /></Field>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}

export function ResetForm() {
  const s = useSubmit(); const token = useSearchParams().get("token") ?? ""; const [done, setDone] = useState(false);
  if (!token) return <Alert>This reset link is missing its token. Request a new one.</Alert>;
  if (done) return <Alert kind="success">Your password was changed. <Link href="/login" className="font-semibold underline">Log in</Link></Alert>;
  return (
    <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = fd(e); s.run(async () => { await api("/api/auth/reset-password", { body: { token, password: v.password } }); setDone(true); }); }}>
      {s.error && <Alert>{s.error}</Alert>}
      <Field label="New password" htmlFor="password" error={s.fields.password?.[0]} hint="At least 10 characters with upper and lower case letters and a number." required>
        <input id="password" name="password" type="password" autoComplete="new-password" required className="input" /></Field>
      <button className="btn-primary w-full" disabled={s.busy}>{s.busy ? "Saving…" : "Set new password"}</button>
    </form>
  );
}

export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle"); const [msg, setMsg] = useState("");
  if (!token) return <Alert>This verification link is missing its token.</Alert>;
  if (state === "ok") return <Alert kind="success">Your email is verified. <Link href="/dashboard" className="font-semibold underline">Go to your dashboard</Link></Alert>;
  return (
    <div className="space-y-4">
      {state === "err" && <Alert>{msg}</Alert>}
      <p>Click below to confirm your email address.</p>
      <button className="btn-primary w-full" disabled={state === "busy"} onClick={async () => {
        setState("busy");
        try { await api("/api/auth/verify-email", { body: { token } }); setState("ok"); }
        catch (e) { setMsg(e instanceof Error ? e.message : "Verification failed"); setState("err"); }
      }}>{state === "busy" ? "Verifying…" : "Verify my email"}</button>
    </div>
  );
}
