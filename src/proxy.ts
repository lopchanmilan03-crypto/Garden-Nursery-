import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  homeForSession,
  sessionCanAccessPath,
} from "@/lib/demo-data";
import {
  decodeSignedSession,
  getSessionSecret,
  sessionCookieOptions,
} from "@/lib/session-auth";

/**
 * Soft gate with signed cookies:
 * - Missing cookie → allow through (client AuthGate + localStorage login).
 * - Present but invalid/unsigned → clear and send home (blocks forgery).
 * - Valid but wrong area → redirect to that person's home.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const raw = request.cookies.get(SESSION_COOKIE)?.value ?? "";
  if (!raw) return NextResponse.next();

  const secret = getSessionSecret();
  if (!secret) {
    // Misconfigured production — do not trust any cookie.
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    const res = NextResponse.redirect(url);
    res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return res;
  }

  const session = await decodeSignedSession(secret, raw);
  if (!session) {
    // Forged or legacy unsigned cookie — reject.
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    const res = NextResponse.redirect(url);
    res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
    return res;
  }

  if (sessionCanAccessPath(session, pathname)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = homeForSession(session);
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/dashboard",
    "/dashboard/:path*",
    "/employee",
    "/employee/:path*",
    "/cashier",
    "/cashier/:path*",
    "/kitchen",
    "/kitchen/:path*",
    "/order",
    "/order/:path*",
    "/staff",
    "/staff/:path*",
    "/menu",
    "/menu/:path*",
    "/demo",
    "/demo/:path*",
    "/table",
    "/table/:path*",
  ],
};
