import { nightInEthiopia } from "./lib/night";

/**
 * Error tracking: every unhandled server error is written to the logs as one JSON line tagged [server-error],
 * with the page or API path and a digest that matches the error shown to the user. Search Render's logs for "server-error".
 * No personal data, cookies or request bodies are logged.
 */
export function register() {
  // Keep-awake: Render's free plan puts the site to sleep after ~15 minutes with no visitors, and the next visitor sees
  // Render's own "waking up" page instead of ours. While the server runs, it visits its own public address every
  // 10 minutes (through Render, so it counts as a visitor) and never goes idle. Only on Render; set KEEP_AWAKE=off to stop.
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.RENDER || process.env.KEEP_AWAKE === "off") return;
  const base = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
  if (!base) return;
  // /api/ping doesn't touch the database, so the database can rest between visitors (Neon's free plan has 100 hours of work a month).
  // It pauses from midnight to 6 am in Ethiopia: Render's free plan has 750 server hours a month for all sites together.
  const ping = () => nightInEthiopia() ? undefined : fetch(`${base}/api/ping`, { cache: "no-store", signal: AbortSignal.timeout(60_000) })
    .catch((e) => console.warn("[keep-awake]", (e as Error).message));
  setTimeout(ping, 60_000);
  setInterval(ping, 10 * 60_000).unref?.();
}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routerKind: string; routeType: string; routePath?: string }) {
  const e = err as { message?: string; digest?: string; stack?: string };
  console.error("[server-error]", JSON.stringify({
    at: new Date().toISOString(), method: request.method, path: request.path.split("?")[0], route: context.routePath, type: context.routeType,
    message: e?.message?.slice(0, 500), digest: e?.digest, stack: e?.stack?.split("\n").slice(0, 6).join(" | "),
  }));
}
