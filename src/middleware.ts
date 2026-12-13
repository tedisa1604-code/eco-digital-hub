import { NextResponse, type NextRequest } from "next/server";

// Fast gate: no session cookie → send to login. Real role checks happen server-side in each layout and API route.
export function middleware(req: NextRequest) {
  if (!req.cookies.get("edh_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*"] };
