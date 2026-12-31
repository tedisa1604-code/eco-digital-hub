"use client";
/** Small fetch wrapper for client components: JSON in/out, readable errors. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>) { super(message); }
}
/** Stops a form whose two new passwords differ, before anything is sent, and puts the cursor on the second one. */
export function assertSamePassword(password: string, confirm: string, message: string) {
  if (password === confirm) return;
  document.getElementById("confirmPassword")?.focus();
  throw new ApiError(422, message, { confirmPassword: [message] });
}
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
    headers: opts.form ? undefined : { "Content-Type": "application/json" },
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    credentials: "same-origin",
  });
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Request failed", data?.details);
  return data as T;
}
