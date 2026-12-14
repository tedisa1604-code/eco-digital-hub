import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["en", "am", "ti"];
const PROTECTED = ["/dashboard", "/admin", "/onboarding"];
/** Never shown in search results: private areas and one-time account links. */
const NOINDEX = [...PROTECTED, "/verify-email", "/reset-password", "/forgot-password", "/messages"];

export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  // Fast gate: no session cookie → log in. Real role checks happen server-side in layouts and API routes.
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/")) && !req.cookies.get("edh_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  // Pass the path to the layout (for hreflang links) and honour ?lang= links (e.g. from search engines).
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  const lang = searchParams.get("lang");
  if (lang && LOCALES.includes(lang)) headers.set("x-lang-override", lang);
  const res = NextResponse.next({ request: { headers } });
  if (NOINDEX.some((p) => pathname === p || pathname.startsWith(p + "/"))) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (lang && LOCALES.includes(lang)) res.cookies.set("edh_lang", lang, { path: "/", sameSite: "lax", maxAge: 365 * 86400 });
  return res;
}
export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|webp|ico|woff2?)$).*)"] };
