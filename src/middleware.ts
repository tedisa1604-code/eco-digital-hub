import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "am", "ti", "om", "aa", "ar", "so"];
const PROTECTED = ["/dashboard", "/admin", "/onboarding", "/receipt"];
/** Never shown in search results: private areas and one-time account links. */
const NOINDEX = [...PROTECTED, "/verify-email", "/reset-password", "/forgot-password", "/messages", "/receipt"];

export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  // Render's own checks load "/" every few seconds. Answer them here, so they don't keep the database busy day and night.
  if (pathname === "/" && req.headers.get("user-agent")?.startsWith("Render/")) return new NextResponse("ok");
  // Custom domain: once CANONICAL_HOST is set (e.g. ecodigitalhub.com), visits to the old *.onrender.com address
  // move permanently to it. API calls (webhooks, health checks) are never redirected.
  const canonical = process.env.CANONICAL_HOST?.trim().toLowerCase();
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase();
  if (canonical && host.endsWith(".onrender.com") && host !== canonical && !pathname.startsWith("/api/")) {
    return NextResponse.redirect(`https://${canonical}${pathname}${req.nextUrl.search}`, 308);
  }
  // Fast gate: no session cookie → log in. Real role checks happen server-side in layouts and API routes.
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/")) && !req.cookies.get("edh_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  // The installed phone app opens at "/?source=app": signed-in people go straight to their jobs or workspace.
  if (pathname === "/" && searchParams.get("source") === "app" && req.cookies.get("edh_session")) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }
  // Pass the path to the layout (for hreflang links) and honour ?lang= links (e.g. from search engines).
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  const lang = searchParams.get("lang");
  if (lang && LOCALES.includes(lang)) headers.set("x-lang-override", lang);
  const res = NextResponse.next({ request: { headers } });
  if (NOINDEX.some((p) => pathname === p || pathname.startsWith(p + "/"))) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (lang && LOCALES.includes(lang)) res.cookies.set("edh_lang", lang, { path: "/", sameSite: "lax", maxAge: 365 * 86400 });
  // Invite links (?ref=CODE): remember who invited this visitor for 30 days, unless someone already did. Optional cookie, so only after
  // the visitor accepted cookies (see api/consent); without it, signing up straight from the invite link still credits the inviter.
  const ref = searchParams.get("ref");
  if (ref && /^[A-Za-z0-9]{6,12}$/.test(ref) && !req.cookies.get("edh_ref") && req.cookies.get("edh_consent")?.value === "all")
    res.cookies.set("edh_ref", ref, { path: "/", sameSite: "lax", httpOnly: true, secure: req.nextUrl.protocol === "https:", maxAge: 30 * 86400 });
  return res;
}
export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|ico|woff2?)$).*)"] };
