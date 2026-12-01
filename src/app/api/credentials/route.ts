import { NextResponse } from "next/server";
import { getIdentity } from "../../../../cursor/identity";
import {
  ALL_AREA_PERMISSIONS,
  isAreaPermission,
  isAuthRole,
  type AreaPermission,
  type AuthRole,
} from "@/lib/demo-data";
import {
  CREDS_COOKIE,
  SESSION_COOKIE,
  decodeCredStore,
  decodeSignedSession,
  emptyCredStore,
  encodeCredStore,
  getSessionSecret,
  hashPasscode,
  sessionCookieOptions,
  type CredPerson,
  type CredStore,
} from "@/lib/session-auth";

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

type IncomingPerson = {
  id?: unknown;
  name?: unknown;
  primaryRole?: unknown;
  permissions?: unknown;
  passcode?: unknown;
};

/**
 * Sync per-person passcode hashes into a signed httpOnly cookie.
 * - Bootstrap: allowed only when Owner hash is unset (first Owner setup).
 * - Otherwise: requires a valid Owner session cookie.
 * Cursor-hosted: also requires a signed-in viewer.
 */
export async function POST(request: Request) {
  const secret = getSessionSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "Session secret not configured" },
      { status: 503 },
    );
  }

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
  const obj = body as { people?: unknown; bootstrap?: unknown };
  if (!Array.isArray(obj.people)) {
    return NextResponse.json({ error: "people required" }, { status: 400 });
  }

  const existing =
    (await decodeCredStore(secret, readCookie(request, CREDS_COOKIE))) ??
    emptyCredStore();
  const ownerHash = existing.people["st-owner"]?.hash;
  const ownerSession = await decodeSignedSession(
    secret,
    readCookie(request, SESSION_COOKIE),
  );
  const isOwnerSession = ownerSession?.role === "owner";

  // Idempotent: bootstrap request when Owner already registered → no-op OK.
  if (obj.bootstrap === true && ownerHash && !isOwnerSession) {
    return NextResponse.json({
      ok: true,
      count: Object.keys(existing.people).length,
      skipped: true,
    });
  }

  const bootstrap = (!ownerHash && !isOwnerSession) || (obj.bootstrap === true && !ownerHash);

  if (!isOwnerSession && !bootstrap) {
    return NextResponse.json({ error: "Owner session required" }, { status: 403 });
  }

  const next: CredStore = { people: { ...existing.people } };

  for (const raw of obj.people as IncomingPerson[]) {
    if (!raw || typeof raw !== "object") continue;
    const id = typeof raw.id === "string" ? raw.id.trim() : "";
    if (!id) continue;
    const roleRaw =
      typeof raw.primaryRole === "string" ? raw.primaryRole : "";
    if (!isAuthRole(roleRaw)) continue;
    const isOwner = id === "st-owner" || roleRaw === "owner";

    // Bootstrap: only accept the Owner person.
    if (bootstrap && !isOwner) continue;

    const passcode = typeof raw.passcode === "string" ? raw.passcode.trim() : "";
    if (!passcode) {
      // Clearing passcode removes server login for that person.
      if (isOwnerSession && !isOwner) {
        delete next.people[id];
      }
      if (isOwner && isOwnerSession) {
        delete next.people["st-owner"];
      }
      continue;
    }

    const name =
      isOwner
        ? "Milan Lopchan"
        : typeof raw.name === "string" && raw.name.trim()
          ? raw.name.trim()
          : id;
    const permissions: AreaPermission[] = isOwner
      ? [...ALL_AREA_PERMISSIONS]
      : Array.isArray(raw.permissions)
        ? raw.permissions.filter(
            (p): p is AreaPermission =>
              typeof p === "string" && isAreaPermission(p),
          )
        : [];

    const person: CredPerson = {
      hash: await hashPasscode(secret, isOwner ? "st-owner" : id, passcode),
      role: (isOwner ? "owner" : roleRaw) as AuthRole,
      permissions: isOwner
        ? [...ALL_AREA_PERMISSIONS]
        : permissions.length
          ? permissions
          : roleRaw === "staff"
            ? ["employee"]
            : roleRaw === "kitchen"
              ? ["kitchen"]
              : ["cashier"],
      name,
    };
    next.people[isOwner ? "st-owner" : id] = person;
  }

  if (bootstrap && !next.people["st-owner"]?.hash) {
    return NextResponse.json(
      { error: "Owner passcode required for bootstrap" },
      { status: 400 },
    );
  }

  const res = NextResponse.json({
    ok: true,
    count: Object.keys(next.people).length,
  });
  res.cookies.set(
    CREDS_COOKIE,
    await encodeCredStore(secret, next),
    sessionCookieOptions(60 * 60 * 24 * 365),
  );
  return res;
}
