"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const DISMISS_KEY = "edh_install_dismissed";
let deferred: BIPEvent | null = null;
const listeners = new Set<() => void>();

function store(key: string, value?: string) {
  try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { /* storage blocked */ }
  return null;
}

/** Registers the service worker and keeps the browser's "install" offer so our own button can show it. */
export function PwaSetup() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => { /* not fatal */ });
    const onPrompt = (e: Event) => { e.preventDefault(); deferred = e as BIPEvent; listeners.forEach((f) => f()); };
    const onInstalled = () => { deferred = null; listeners.forEach((f) => f()); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  return <InstallBanner />;
}

function useInstall() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  // Read after the first render, so the page matches what the server sent.
  const [standalone, setStandalone] = useState(false);
  useEffect(() => { setStandalone(window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true); }, []);
  return {
    canInstall: !!deferred && !standalone,
    standalone,
    install: async () => {
      if (!deferred) return false;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null; listeners.forEach((f) => f());
      return outcome === "accepted";
    },
  };
}

/** iPhone and iPad have no install prompt: people add the app themselves from Safari's Share menu. (iPads report themselves as a Mac.) */
function useIos() {
  const [ios, setIos] = useState(false);
  useEffect(() => { setIos(/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)); }, []);
  return ios;
}

/** Small bar at the bottom of phone screens offering to install the app. Hidden once installed or dismissed. */
function InstallBanner() {
  const { t } = useT();
  const { canInstall, standalone, install } = useInstall();
  const iosHelp = useIos() && !standalone;
  const path = usePathname();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { setHidden(store(DISMISS_KEY) === "1"); }, []);
  if (hidden || !(canInstall || (iosHelp && path !== "/app"))) return null;
  return (
    <div role="dialog" aria-label={t("pwa.bannerTitle")} className="edh-install fixed inset-x-3 bottom-3 z-50 flex items-center gap-3 rounded-2xl bg-navy p-3 text-white shadow-2xl md:inset-x-auto md:end-4 md:w-96">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/maskable-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{t("pwa.bannerTitle")}</p>
        <p className="text-xs text-slate-200">{t("pwa.bannerBody")}</p>
      </div>
      {canInstall
        ? <button type="button" className="btn-gold shrink-0 px-3 py-1.5 text-sm" onClick={() => install()}>{t("pwa.install")}</button>
        : <Link href="/app" className="btn-gold shrink-0 px-3 py-1.5 text-sm">{t("pwa.iosHow")}</Link>}
      <button type="button" aria-label={t("pwa.notNow")} className="shrink-0 rounded-full p-1 text-slate-300 hover:text-white"
        onClick={() => { store(DISMISS_KEY, "1"); setHidden(true); }}>✕</button>
    </div>
  );
}

/** Install button for the /app page: the real install when the browser offers it, otherwise step-by-step help. */
export function InstallButton() {
  const { t } = useT();
  const { canInstall, standalone, install } = useInstall();
  const ios = useIos();
  const [done, setDone] = useState(false);
  if (standalone || done) return <p className="rounded-xl bg-brand-light p-4 font-medium text-brand-dark">✓ {t("pwa.installed")}</p>;
  if (canInstall) return <button type="button" className="btn-primary px-6 text-base" onClick={async () => setDone(await install())}>{t("pwa.installNow")}</button>;
  return <p className="rounded-xl bg-canvas p-4 text-sm">{t(ios ? "pwa.iosHint" : "pwa.manualHint")}</p>;
}

function b64ToBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/** "Notifications on this phone" switch for the notifications page. */
export function PushPrefs() {
  const { t } = useT();
  const ios = useIos();
  const [state, setState] = useState<"loading" | "unsupported" | "denied" | "off" | "on">("loading");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  async function turnOn() {
    setBusy(true); setErr(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      await navigator.serviceWorker.ready;
      const { publicKey } = await fetch("/api/push").then((r) => r.json());
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) });
      const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) throw new Error(String(res.status));
      setState("on");
    } catch { setErr(t("pushPrefs.failed")); } finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true); setErr(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState("off");
    } finally { setBusy(false); }
  }

  if (state === "loading") return null;
  return (
    <section className="card mb-6 space-y-2 p-5" aria-labelledby="pp-h">
      <h2 id="pp-h" className="text-lg">{t("pushPrefs.title")}</h2>
      {state === "unsupported" ? <p className="text-sm">{t(ios ? "pushPrefs.iosHint" : "pushPrefs.unsupported")}</p>
        : state === "denied" ? <p className="text-sm text-amber-800">{t("pushPrefs.denied")}</p>
        : <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-brand" checked={state === "on"} disabled={busy}
              onChange={(e) => (e.target.checked ? turnOn() : turnOff())} />
            <span>{t("pushPrefs.label")}<span className="block text-xs text-slate-500">{t("pushPrefs.hint")}</span></span>
          </label>}
      {err && <p role="alert" className="text-xs text-red-700">{err}</p>}
    </section>
  );
}
