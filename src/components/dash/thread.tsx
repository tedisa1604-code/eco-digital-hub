"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Alert } from "@/components/ui";
import { useT } from "@/i18n/client";
import { formatDateTime } from "@/i18n/dates";
import { ReportButton } from "@/components/safety/report";
import { containsPhone } from "@/lib/phone-guard";

type Msg = { id: string; senderId: string; body: string; attachmentName: string | null; attachmentMime: string | null; hasAttachment: boolean; readAt: string | null; createdAt: string };


/** Chat thread: loads history, then polls for new messages and read receipts every 3s while the tab is visible. */
export function Thread({ conversationId, me, otherName, blocked = false }: { conversationId: string; me: string; otherName: string; blocked?: boolean }) {
  const { t, locale } = useT();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const last = useRef<string | null>(null); const end = useRef<HTMLDivElement>(null); const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const phone = useMemo(() => containsPhone(text), [text]); // the server refuses these too

  const poll = useCallback(async () => {
    const q = last.current ? `?after=${encodeURIComponent(last.current)}` : "";
    const r = await api<{ items: Msg[]; read: string[] }>(`/api/conversations/${conversationId}/messages${q}`).catch(() => null);
    if (!r) return;
    if (r.items.length) {
      setMsgs((prev) => { const seen = new Set(prev.map((m) => m.id)); return [...prev, ...r.items.filter((m) => !seen.has(m.id))]; });
      last.current = r.items[r.items.length - 1].createdAt;
    }
    setRead(new Set(r.read));
  }, [conversationId]);

  useEffect(() => {
    poll();
    const t = setInterval(() => { if (document.visibilityState === "visible") poll(); }, 3000);
    return () => clearInterval(t);
  }, [poll]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (phone || (!text.trim() && !file)) return;
    const fd = new FormData(); fd.append("body", text); if (file) fd.append("file", file);
    setBusy(true); setErr(null);
    try {
      const r = await api<{ message: Msg }>(`/api/conversations/${conversationId}/messages`, { form: fd });
      setMsgs((p) => [...p, r.message]); last.current = r.message.createdAt as unknown as string;
      setText(""); setFileName(null); if (fileRef.current) fileRef.current.value = "";
    } catch (er) { setErr(er instanceof Error ? er.message : t("messages.failedSend")); } finally { setBusy(false); }
  }

  return (
    <div className="card flex h-[70vh] min-h-[420px] flex-col">
      <div role="log" aria-live="polite" aria-label={t("messages.conversationWith", { name: otherName })} className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.length === 0 && <p className="text-center text-sm text-slate-500">{t("messages.sayHello")}</p>}
        {msgs.map((m) => {
          const mine = m.senderId === me;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm sm:max-w-[70%] ${mine ? "bg-brand text-white" : "bg-canvas text-navy"}`}>
                <p className="sr-only">{mine ? t("messages.you") : otherName}:</p>
                {m.body && <p className="whitespace-pre-line break-words">{m.body}</p>}
                {m.hasAttachment && <a href={`/api/files/message/${m.id}`} className={`mt-1 block underline ${mine ? "text-white" : "text-brand"}`}>📎 {m.attachmentName}</a>}
                <p className={`mt-1 text-[11px] ${mine ? "text-brand-light" : "text-slate-500"}`}>{formatDateTime(m.createdAt, locale)}{mine && ` · ${read.has(m.id) || m.readAt ? t("messages.read") : t("messages.sent")}`}</p>
                {!mine && <div className="mt-1"><ReportButton targetType="message" targetId={m.id} compact /></div>}
              </div>
            </div>);
        })}
        <div ref={end} />
      </div>
      {blocked ? <p className="border-t border-slate-200 p-4 text-center text-sm text-slate-600">{t("safety.blockedThread")}</p> :
      <form onSubmit={send} className="space-y-2 border-t border-slate-200 p-3">
        {phone ? <Alert kind="warning">{t("messages.noPhone")}</Alert> : err && <Alert>{err}</Alert>}
        <div className="flex items-end gap-2">
          <label htmlFor="msg-body" className="sr-only">{t("messages.write")}</label>
          <textarea id="msg-body" rows={2} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} className="input resize-none"
            placeholder={t("messages.writePlaceholder")} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }} />
          <label className="btn-secondary shrink-0 cursor-pointer px-3" title={t("messages.attach")}>
            <span aria-hidden>📎</span><span className="sr-only">{t("messages.attach")}</span>
            <input ref={fileRef} type="file" className="sr-only" onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
          </label>
          <button className="btn-primary shrink-0" disabled={busy || phone}>{busy ? "…" : t("common.send")}</button>
        </div>
        {fileName && <p className="text-xs">{t("messages.attaching", { name: fileName })}</p>}
      </form>}
    </div>
  );
}
