import { NextResponse } from "next/server";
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
import { assertSameOriginMutation } from "@/lib/ops-shared";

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
 * Requires a valid Owner session cookie — no open first-visit Owner claim
 * and no Cursor identity gate. Manage Staff Owner passcode changes land here.
 * First Owner bind on a device is done by POST /api/session against
 * GARDEN_OWNER_PASSCODE (or local/dev accept-any when unset), which seeds
 * the cookie; after that, this route owns the hashed Owner credential.
 */
export async function POST(request: Request) {
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;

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

  // Idempotent: stale client bootstrap after Owner is already registered.
  if (obj.bootstrap === true && ownerHash && !isOwnerSession) {
    return NextResponse.json({
      ok: true,
      count: Object.keys(existing.people).length,
      skipped: true,
    });
  }

  // No unauthenticated Owner claim — credentials writes need Owner session.
  if (!isOwnerSession) {
    return NextResponse.json(
      { error: "Owner session required" },
      { status: 403 },
    );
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

    const passcode = typeof raw.passcode === "string" ? raw.passcode.trim() : "";
    if (!passcode) {
      // Clearing passcode removes server login for that person.
      if (!isOwner) {
        delete next.people[id];
      }
      if (isOwner) {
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
