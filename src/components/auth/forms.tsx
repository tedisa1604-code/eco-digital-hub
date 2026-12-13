"use client";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/client";
import { countryOptions } from "@/lib/countries";
import { Alert } from "@/components/ui";

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string[]>>({});
  async function run(fn: () => Promise<void>) {
    setBusy(true); setError(null); setFields({});
    try { await fn(); } catch (e) {
      if (e instanceof ApiError) { setError(e.message); setFields(e.fields ?? {}); } else setError("Network error. Please try again.");
      setBusy(false);
    }
  }
  return { busy, error, fields, run };
}
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

export function AuthCard({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex justify-center px-4 py-10 sm:py-16">
      <div className={`w-full ${wide ? "max-w-3xl" : "max-w-md"} rounded-2xl border border-slate-200 bg-white px-6 py-8 sm:px-10 sm:py-10 ${wide ? "" : "sm:shadow-sm"}`}>
        <h1 className="mb-8 text-center text-2xl font-semibold sm:text-3xl">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function PasswordInput({ id, name, autoComplete, placeholder, describedBy }: { id: string; name: string; autoComplete: string; placeholder: string; describedBy?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} placeholder={placeholder} required aria-describedby={describedBy}
        className="input h-12 pr-12" />
      <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-slate-500 hover:text-navy">
        <span className="sr-only">{show ? "Hide password" : "Show password"}</span>
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          {show ? <><path d="M3 3l18 18" /><path d="M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A10 10 0 0121 12a17 17 0 01-2.2 3.2M6.6 6.6A17 17 0 003 12s3.5 7 9 7a9.7 9.7 0 004.3-1" /></>
            : <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>}
        </svg>
      </button>
    </div>
  );
}

const Divider = ({ label }: { label: string }) => (
  <div className="my-6 flex items-center gap-3 text-sm text-slate-500"><span className="h-px flex-1 bg-slate-200" />{label}<span className="h-px flex-1 bg-slate-200" /></div>
);

/* ---------------- Log in: email first, then password ---------------- */
export function LoginForm() {
  const s = useSubmit();
  const next = safeNext(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "password">("email");
  return (
    <AuthCard title="Log in to Eco Digital Hub">
      {s.error && <div className="mb-4"><Alert>{s.error}</Alert></div>}
      {step === "email" ? (
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (/\S+@\S+\.\S+/.test(email)) setStep("password"); else s.run(async () => { throw new ApiError(422, "Enter a valid email address"); }); }}>
          <label htmlFor="email" className="sr-only">Email</label>
          <div className="relative">
            <svg aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0116 0" /></svg>
            <input id="email" name="email" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="Email" className="input h-12 pl-10" />
          </div>
          <button className="btn-primary mt-5 h-12 w-full">Continue</button>
        </form>
      ) : (
        <form noValidate onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); s.run(async () => {
          const r = await api<{ role: string }>("/api/auth/login", { body: { email, password: f.get("password"), remember: f.get("remember") === "on" } });
          window.location.href = next ?? (r.role === "admin" ? "/admin" : "/dashboard");
        }); }}>
          <p className="mb-4 flex items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2 text-sm">
            <span className="truncate text-navy">{email}</span>
            <button type="button" className="shrink-0 font-semibold text-brand underline" onClick={() => setStep("email")}>Not you?</button>
          </p>
          <label htmlFor="password" className="sr-only">Password</label>
          <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Password" />
          <div className="mt-4 flex items-center justify-between text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="remember" defaultChecked className="h-4 w-4 accent-brand" />Keep me logged in</label>
            <Link href="/forgot-password" className="font-semibold text-brand">Forgot password?</Link>
          </div>
          <button className="btn-primary mt-5 h-12 w-full" disabled={s.busy}>{s.busy ? "Logging in…" : "Log in"}</button>
        </form>
      )}
      <Divider label="Don’t have an Eco Digital Hub account?" />
      <Link href="/register" className="btn-secondary h-12 w-full border-brand text-brand no-underline">Sign up</Link>
    </AuthCard>
  );
}

/* ---------------- Sign up: choose role, then account details ---------------- */
function RoleCard({ value, checked, onSelect, title, icon }: { value: string; checked: boolean; onSelect: () => void; title: string; icon: ReactNode }) {
  return (
    <label className={`relative flex cursor-pointer flex-col gap-6 rounded-xl border-2 p-6 transition ${checked ? "border-brand bg-brand-light/40" : "border-slate-200 hover:border-slate-400"}`}>
      <input type="radio" name="role" value={value} checked={checked} onChange={onSelect} className="peer sr-only" />
      <span aria-hidden className="text-navy">{icon}</span>
      <span aria-hidden className={`absolute right-5 top-5 flex h-6 w-6 items-center justify-center rounded-full border-2 ${checked ? "border-brand bg-brand" : "border-slate-400"} peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2`}>
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-white" />}
      </span>
      <span className="pr-8 text-xl font-semibold leading-snug text-navy sm:text-2xl">{title}</span>
    </label>
  );
}

export function RegisterForm() {
  const s = useSubmit();
  const r = useSearchParams().get("role");
  const [role, setRole] = useState<"client" | "freelancer" | null>(r === "freelancer" || r === "client" ? r : null);
  const [step, setStep] = useState<"role" | "details">("role");
  const countries = useMemo(() => countryOptions(), []);
  const err = (k: string) => s.fields[k]?.[0];

  if (step === "role") return (
    <AuthCard title="Join as a client or freelancer" wide>
      <fieldset>
        <legend className="sr-only">Choose your account type</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <RoleCard value="client" checked={role === "client"} onSelect={() => setRole("client")} title="I’m a client, hiring for a project"
            icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18" /></svg>} />
          <RoleCard value="freelancer" checked={role === "freelancer"} onSelect={() => setRole("freelancer")} title="I’m a freelancer, looking for work"
            icon={<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></svg>} />
        </div>
      </fieldset>
      <div className="mt-8 flex flex-col items-center gap-4">
        <button type="button" className="btn-primary h-12 w-full max-w-xs" disabled={!role} onClick={() => setStep("details")}>
          {role === "client" ? "Join as a Client" : role === "freelancer" ? "Apply as a Freelancer" : "Create Account"}
        </button>
        <p className="text-sm">Already have an account? <Link href="/login" className="font-semibold text-brand">Log In</Link></p>
      </div>
    </AuthCard>
  );

  return (
    <AuthCard title={role === "client" ? "Sign up to hire talent" : "Sign up to find work you love"} wide>
      <form className="mx-auto max-w-xl space-y-4" noValidate onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        s.run(async () => {
          await api("/api/auth/register", { body: {
            role, fullName: `${f.firstName ?? ""} ${f.lastName ?? ""}`.trim(), email: f.email, password: f.password, country: f.country,
            acceptTerms: f.acceptTerms === "on", marketingConsent: f.marketingConsent === "on",
          } });
          window.location.href = role === "client" ? "/dashboard/client/jobs/new?welcome=1" : "/onboarding/freelancer";
        });
      }}>
        {s.error && <Alert>{s.error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="firstName" className="label">First name</label><input id="firstName" name="firstName" autoComplete="given-name" required className="input h-12" /></div>
          <div><label htmlFor="lastName" className="label">Last name</label><input id="lastName" name="lastName" autoComplete="family-name" required className="input h-12" /></div>
        </div>
        {err("fullName") && <p className="field-error">{err("fullName")}</p>}
        <div><label htmlFor="email" className="label">{role === "client" ? "Work email address" : "Email"}</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input h-12" aria-invalid={!!err("email")} />
          {err("email") && <p className="field-error">{err("email")}</p>}</div>
        <div><label htmlFor="password" className="label">Password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="Password (10 or more characters)" describedBy="pw-hint" />
          <p id="pw-hint" className={err("password") ? "field-error" : "mt-1 text-xs text-slate-500"}>{err("password") ?? "Use upper and lower case letters and at least one number."}</p></div>
        <div><label htmlFor="country" className="label">Country</label>
          <select id="country" name="country" defaultValue="Ethiopia" className="input h-12">{countries.map((c) => <option key={c}>{c}</option>)}</select></div>
        <label className="flex items-start gap-3 pt-2 text-sm"><input type="checkbox" name="marketingConsent" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
          <span>Send me helpful emails to find rewarding work and job leads.</span></label>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="acceptTerms" required className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
          <span>Yes, I understand and agree to the <Link href="/terms" className="font-semibold text-brand underline">Eco Digital Hub Terms of Service</Link>, including the <Link href="/privacy" className="font-semibold text-brand underline">Privacy Policy</Link>.</span></label>
        {err("acceptTerms") && <p className="field-error">{err("acceptTerms")}</p>}
        <div className="flex flex-col items-center gap-4 pt-4">
          <button className="btn-primary h-12 w-full max-w-xs" disabled={s.busy}>{s.busy ? "Creating your account…" : "Create my account"}</button>
          <p className="text-sm">Already have an account? <Link href="/login" className="font-semibold text-brand">Log In</Link></p>
          <button type="button" className="text-sm text-slate-600 underline" onClick={() => setStep("role")}>
            {role === "client" ? "Looking for work? Join as a freelancer" : "Here to hire talent? Join as a client"}</button>
        </div>
      </form>
    </AuthCard>
  );
}

/* ---------------- Password and verification screens ---------------- */
export function ForgotForm() {
  const s = useSubmit(); const [done, setDone] = useState(false);
  return (
    <AuthCard title="Reset your password">
      {done ? <Alert kind="success">If an account exists for that email, we’ve sent a reset link. It expires in 1 hour.</Alert> : (
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); s.run(async () => { await api("/api/auth/forgot-password", { body: v }); setDone(true); }); }}>
          {s.error && <Alert>{s.error}</Alert>}
          <p className="text-sm">Enter the email you signed up with and we’ll send you a link to reset your password.</p>
          <label htmlFor="email" className="sr-only">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required placeholder="Email" className="input h-12" />
          <button className="btn-primary h-12 w-full" disabled={s.busy}>{s.busy ? "Sending…" : "Send reset link"}</button>
        </form>)}
      <p className="mt-6 text-center text-sm"><Link href="/login" className="font-semibold text-brand">Back to log in</Link></p>
    </AuthCard>
  );
}

export function ResetForm() {
  const s = useSubmit(); const token = useSearchParams().get("token") ?? ""; const [done, setDone] = useState(false);
  return (
    <AuthCard title="Choose a new password">
      {!token ? <Alert>This reset link is missing its token. Request a new one.</Alert>
        : done ? <Alert kind="success">Your password was changed. <Link href="/login" className="font-semibold underline">Log in</Link></Alert> : (
        <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); s.run(async () => { await api("/api/auth/reset-password", { body: { token, password: v.password } }); setDone(true); }); }}>
          {s.error && <Alert>{s.error}</Alert>}
          <label htmlFor="password" className="sr-only">New password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" placeholder="New password (10 or more characters)" describedBy="rp-hint" />
          <p id="rp-hint" className={s.fields.password ? "field-error" : "text-xs text-slate-500"}>{s.fields.password?.[0] ?? "This signs you out of every device."}</p>
          <button className="btn-primary h-12 w-full" disabled={s.busy}>{s.busy ? "Saving…" : "Set new password"}</button>
        </form>)}
    </AuthCard>
  );
}

export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle"); const [msg, setMsg] = useState("");
  return (
    <AuthCard title="Verify your email">
      {!token ? <Alert>This verification link is missing its token.</Alert>
        : state === "ok" ? <Alert kind="success">Your email is verified. <Link href="/dashboard" className="font-semibold underline">Continue</Link></Alert> : (
        <div className="space-y-4">
          {state === "err" && <Alert>{msg}</Alert>}
          <p className="text-center text-sm">Confirm your email address to post jobs and send proposals.</p>
          <button className="btn-primary h-12 w-full" disabled={state === "busy"} onClick={async () => {
            setState("busy");
            try { await api("/api/auth/verify-email", { body: { token } }); setState("ok"); }
            catch (e) { setMsg(e instanceof Error ? e.message : "Verification failed"); setState("err"); }
          }}>{state === "busy" ? "Verifying…" : "Verify my email"}</button>
        </div>)}
    </AuthCard>
  );
}
