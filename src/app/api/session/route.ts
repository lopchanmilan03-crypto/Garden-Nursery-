import { NextResponse } from "next/server";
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
  encodeCredStore,
  encodeSignedSession,
  getOwnerPasscode,
  getSessionSecret,
  hashPasscode,
  sessionCookieOptions,
  timingSafeEqualString,
  type CredPerson,
} from "@/lib/session-auth";
import { allowRateLimited, clientKeyFromRequest } from "@/lib/rate-limit";
import { assertSameOriginMutation } from "@/lib/ops-shared";

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function ownerSession(): AuthSession {
  return {
    role: "owner",
    staffId: "st-owner",
    displayName: "Milan Lopchan",
    permissions: [...ALL_AREA_PERMISSIONS],
  };
}

/**
 * Mint or refresh a signed session cookie.
 * Auth is passcode + person permissions only (no Cursor identity gate).
 *
 * Owner on a fresh device (no creds cookie / no st-owner hash): must match
 * GARDEN_OWNER_PASSCODE (app secret). That seeds the credential cookie —
 * strangers cannot invent Owner. After bind, later logins (and Manage Staff
 * passcode changes) use the hashed cookie, not the env seed.
 *
 * Local/dev without that secret still allows first Owner claim for DX
 * (submitted passcode becomes the seed). Production always requires the secret.
 * Do not ship or document a hardcoded Owner seed in source or .env.example.
 */
export async function POST(request: Request) {
  const secret = getSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Session secret not configured" },
      { status: 503 },
    );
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

  // Passcode attempts only (not cookie refresh): blunt public brute-force.
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;
  const loginKey = clientKeyFromRequest(request, "session-login");
  if (!allowRateLimited(loginKey, 20, 60_000)) {
    return NextResponse.json(
      { error: "Too many login attempts — try again shortly" },
      { status: 429 },
    );
  }

  const credRaw = readCookie(request, CREDS_COOKIE);
  const store = (await decodeCredStore(secret, credRaw)) ?? emptyCredStore();
  const person = store.people[staffId];
  const isOwnerLogin = staffId === "st-owner";

  // Fresh device / wiped cookie: Owner may bind only with the app secret passcode.
  if (!person?.hash && isOwnerLogin) {
    const configured = getOwnerPasscode();
    const code = passcode.trim();

    if (configured) {
      if (!timingSafeEqualString(code, configured)) {
        return NextResponse.json({ error: "Wrong passcode" }, { status: 401 });
      }
    } else if (process.env.NODE_ENV === "production") {
      // Any production host (Cursor, Vercel, elsewhere) — no open Owner claim.
      return NextResponse.json(
        { error: "Owner passcode not configured (missing GARDEN_OWNER_PASSCODE)" },
        { status: 503 },
      );
    }
    // else: local/dev — allow first Owner claim with the submitted passcode.

    const ownerPerson: CredPerson = {
      hash: await hashPasscode(secret, "st-owner", code),
      role: "owner",
      permissions: [...ALL_AREA_PERMISSIONS],
      name: "Milan Lopchan",
    };
    const nextStore = {
      people: { ...store.people, "st-owner": ownerPerson },
    };
    const session = ownerSession();
    const res = NextResponse.json({ ok: true, role: session.role, seeded: true });
    res.cookies.set(
      SESSION_COOKIE,
      await encodeSignedSession(secret, session),
      sessionCookieOptions(60 * 60 * 12),
    );
    res.cookies.set(
      CREDS_COOKIE,
      await encodeCredStore(secret, nextStore),
      sessionCookieOptions(60 * 60 * 24 * 365),
    );
    return res;
  }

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
