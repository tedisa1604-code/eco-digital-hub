import { expect } from "vitest";
import { Pool } from "pg";
import { createHash, randomBytes } from "node:crypto";

export const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const run = randomBytes(4).toString("hex");
export const PW = "Str0ngPassw0rd!";

export class Agent {
  cookie = "";
  /** Visitor language cookie (edh_lang), sent with every request when set. */
  lang = "";
  /** Optional browser User-Agent (for device tests). */
  ua = "";
  ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  constructor(public origin = BASE) {}
  async req(method: string, path: string, body?: unknown, extra: RequestInit = {}) {
    const isForm = body instanceof FormData;
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(isForm || body === undefined ? {} : { "Content-Type": "application/json" }), Origin: this.origin, "X-Forwarded-For": this.ip, ...(this.ua ? { "User-Agent": this.ua } : {}), ...(this.cookie || this.lang ? { Cookie: [this.cookie, this.lang && `edh_lang=${this.lang}`].filter(Boolean).join("; ") } : {}) },
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body), ...extra,
    });
    const set = res.headers.get("set-cookie");
    if (set) { const m = set.match(/edh_session=([^;]*)/); if (m) this.cookie = m[1] ? `edh_session=${m[1]}` : ""; }
    const ct = res.headers.get("content-type") ?? "";
    const data = ct.includes("json") ? await res.json() : await res.text();
    return { status: res.status, data: data as any, headers: res.headers };
  }
  get = (p: string) => this.req("GET", p);
  post = (p: string, b?: unknown) => this.req("POST", p, b ?? {});
  patch = (p: string, b: unknown) => this.req("PATCH", p, b);
  put = (p: string, b: unknown) => this.req("PUT", p, b);
  del = (p: string) => this.req("DELETE", p);
}

export async function issueToken(email: string, type: "email_verification" | "password_reset") {
  const token = randomBytes(32).toString("base64url");
  const { rows } = await pool.query("select id from users where lower(email)=lower($1)", [email]);
  await pool.query("insert into auth_tokens (user_id, type, token_hash, expires_at) values ($1,$2,$3, now() + interval '1 hour')",
    [rows[0].id, type, createHash("sha256").update(token).digest("hex")]);
  return token;
}
export async function registerVerified(role: "client" | "freelancer", name: string) {
  const a = new Agent(); const email = `${role}-${run}-${randomBytes(2).toString("hex")}@test.example`;
  const r = await a.post("/api/auth/register", { role, fullName: name, email, password: PW, country: "Ethiopia", city: "Addis Ababa", acceptTerms: true });
  expect(r.status).toBe(201);
  expect((await a.post("/api/auth/verify-email", { token: await issueToken(email, "email_verification") })).status).toBe(200);
  return { a, email, id: r.data.id as string };
}

export const PNG = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000a49444154789c6300010000050001" + "0d0a2db40000000049454e44ae426082", "hex");
