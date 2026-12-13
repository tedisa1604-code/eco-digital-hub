"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { Alert, Field } from "@/components/ui";
export function SupportForm() {
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ k: "success" | "error"; t: string } | null>(null);
  return (<form className="card space-y-4 p-6" onSubmit={async (e) => {
    e.preventDefault(); const form = e.currentTarget; const v = Object.fromEntries(new FormData(form)); setBusy(true); setMsg(null);
    try { await api("/api/support", { body: v }); form.reset(); location.reload(); } catch (er) { setMsg({ k: "error", t: er instanceof ApiError ? er.message : "Failed" }); } finally { setBusy(false); }
  }}>
    <h2 className="text-lg">Contact support</h2>
    {msg && <Alert kind={msg.k}>{msg.t}</Alert>}
    <Field label="Subject" htmlFor="subject" required><input id="subject" name="subject" required minLength={3} maxLength={200} className="input" /></Field>
    <Field label="How can we help?" htmlFor="body" required><textarea id="body" name="body" rows={5} required minLength={10} maxLength={5000} className="input" /></Field>
    <button className="btn-primary" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
  </form>);
}
