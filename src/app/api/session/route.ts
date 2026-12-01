import { NextResponse } from "next/server";
import { getIdentity } from "../../../../cursor/identity";
import {
  ALL_AREA_PERMISSIONS,
  type AuthSession,
} from "@/lib/demo-data";
import {
  CREDS_COOKIE,
  SESSION_COOKIE,
  decodeCredStore,
  decodeSignedSession,
  emptyCredStore,
  encodeSignedSession,
  getSessionSecret,
  hashPasscode,
  sessionCookieOptions,
} from "@/lib/session-auth";

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

/**
 * Mint or refresh a signed session cookie.
 * Requires a passcode checked against the server credential store
 * (or a valid existing signed cookie for refresh).
 * When Cursor app identity is configured, the viewer must be signed in.
 */
export async function POST(request: Request) {
  const secret = getSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Session secret not configured" },
      { status: 503 },
    );
  }

  // On Cursor-hosted apps, require a signed-in viewer.
  if (process.env.CURSOR_APP_ID) {
    const identity = await getIdentity(request);
    if (!identity.verified) {
      return NextResponse.json(
        { error: "Sign in required", reason: identity.reason },
        { status: 401 },
      );
    }
  }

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
    refresh?: unknown;
    staffId?: unknown;
    passcode?: unknown;
  };

  // Refresh: re-issue only when an existing signed cookie verifies.
  if (obj.refresh === true) {
    const raw = readCookie(request, SESSION_COOKIE);
    const existing = await decodeSignedSession(secret, raw);
    if (!existing) {
      return NextResponse.json({ error: "No session" }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true, role: existing.role });
    res.cookies.set(
      SESSION_COOKIE,
      await encodeSignedSession(secret, existing),
      sessionCookieOptions(60 * 60 * 12),
    );
    return res;
  }

  const staffId = typeof obj.staffId === "string" ? obj.staffId.trim() : "";
  const passcode = typeof obj.passcode === "string" ? obj.passcode : "";
  if (!staffId || !passcode.trim()) {
    return NextResponse.json(
      { error: "staffId and passcode required" },
      { status: 400 },
    );
  }

  const credRaw = readCookie(request, CREDS_COOKIE);
  const store = (await decodeCredStore(secret, credRaw)) ?? emptyCredStore();
  const person = store.people[staffId];

  if (!person?.hash) {
    return NextResponse.json(
      {
        error: "Passcode not registered — sync credentials first",
        needCredentials: true,
      },
      { status: 401 },
    );
  }

  const expected = person.hash;
  const got = await hashPasscode(secret, staffId, passcode);
  if (expected !== got) {
    return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
  }

  const isOwner = person.role === "owner" || staffId === "st-owner";
  const session: AuthSession = {
    role: isOwner ? "owner" : person.role,
    staffId: isOwner ? "st-owner" : staffId,
    displayName: isOwner ? "Milan Lopchan" : person.name,
    permissions: isOwner
      ? [...ALL_AREA_PERMISSIONS]
      : person.permissions.length
        ? person.permissions
        : person.role === "staff"
          ? ["employee"]
          : person.role === "kitchen"
            ? ["kitchen"]
            : ["cashier"],
  };

  const res = NextResponse.json({ ok: true, role: session.role });
  res.cookies.set(
    SESSION_COOKIE,
    await encodeSignedSession(secret, session),
    sessionCookieOptions(60 * 60 * 12),
  );
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  // Keep credential hashes so the next login can verify passcodes.
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  return res;
}
