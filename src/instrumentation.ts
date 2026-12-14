/**
 * Error tracking: every unhandled server error is written to the logs as one JSON line tagged [server-error],
 * with the page or API path and a digest that matches the error shown to the user. Search Render's logs for "server-error".
 * No personal data, cookies or request bodies are logged.
 */
export function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routerKind: string; routeType: string; routePath?: string }) {
  const e = err as { message?: string; digest?: string; stack?: string };
  console.error("[server-error]", JSON.stringify({
    at: new Date().toISOString(), method: request.method, path: request.path.split("?")[0], route: context.routePath, type: context.routeType,
    message: e?.message?.slice(0, 500), digest: e?.digest, stack: e?.stack?.split("\n").slice(0, 6).join(" | "),
  }));
}
