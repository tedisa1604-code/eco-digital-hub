export type SP = Promise<Record<string, string | string[] | undefined>>;
/** Flatten search params; empty strings dropped so optional filters parse cleanly. */
export async function flat(sp: SP) {
  const o: Record<string, string> = {};
  for (const [k, v] of Object.entries(await sp)) { const s = Array.isArray(v) ? v[0] : v; if (s) o[k] = s; }
  return o;
}
export const qs = (o: Record<string, string>, patch: Record<string, string | number>) =>
  "?" + new URLSearchParams({ ...o, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, String(v)])) }).toString();
