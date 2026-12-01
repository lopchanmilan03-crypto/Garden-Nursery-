import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  encodeSessionCookie,
  isAreaPermission,
  isAuthRole,
  sessionForRole,
  type AreaPermission,
  type AuthRole,
  type AuthSession,
} from "@/lib/demo-data";

function setSessionCookie(res: NextResponse, value: string, maxAge: number) {
  const secure =
    process.env.NODE_ENV === "production" &&
    process.env.VERCEL === "1"
      ? true
      : false;
  res.cookies.set(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge,
    // Avoid Secure cookies on hosts that aren't clearly HTTPS production
    // (e.g. some preview/app runtimes) — missing cookie caused role-tap bounce.
    secure,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const obj = body as {
    role?: unknown;
    staffId?: unknown;
    permissions?: unknown;
    cookie?: unknown;
  };

  // Prefer client-built cookie (person id + permissions).
  if (typeof obj.cookie === "string" && obj.cookie.startsWith("v2|")) {
    const res = NextResponse.json({ ok: true });
    setSessionCookie(res, obj.cookie, 60 * 60 * 12);
    return res;
  }

  const role =
    typeof obj.role === "string" ? obj.role : "";
  if (!isAuthRole(role)) {
    return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  }

  const permissions: AreaPermission[] = Array.isArray(obj.permissions)
    ? obj.permissions.filter(
        (p): p is AreaPermission =>
          typeof p === "string" && isAreaPermission(p),
      )
    : [];

  const fallback = sessionForRole(role as AuthRole);
  const session: AuthSession = {
    role: role as AuthRole,
    staffId:
      typeof obj.staffId === "string" && obj.staffId
        ? obj.staffId
        : (fallback?.staffId ?? `role-${role}`),
    displayName: fallback?.displayName ?? role,
    permissions:
      permissions.length > 0
        ? permissions
        : (fallback?.permissions ?? []),
  };

  const res = NextResponse.json({ ok: true, role: session.role });
  setSessionCookie(res, encodeSessionCookie(session), 60 * 60 * 12);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  setSessionCookie(res, "", 0);
  return res;
}
