/**
 * Server-side session + credential helpers (HMAC-signed cookies).
 * Uses Web Crypto so Next.js Proxy (Edge) can verify cookies.
 * Browser code must not import this module.
 */
import {
  ALL_AREA_PERMISSIONS,
  SESSION_COOKIE,
  isAreaPermission,
  isAuthRole,
  type AreaPermission,
  type AuthRole,
  type AuthSession,
} from "@/lib/demo-data";

export const CREDS_COOKIE = "garden-ops-creds";

export type CredPerson = {
  hash: string;
  role: AuthRole;
  permissions: AreaPermission[];
  name: string;
};

export type CredStore = {
  people: Record<string, CredPerson>;
};

/**
 * HMAC key for session + credential cookies.
 * Must come from env (GARDEN_SESSION_SECRET) — never a hardcoded fallback
 * in shipped source (forgers could mint Owner cookies).
 * Local: set it in gitignored `.env.local` (see `.env.example`).
 */
export function getSessionSecret(): string | null {
  const fromEnv = process.env.GARDEN_SESSION_SECRET?.trim();
  return fromEnv || null;
}

/**
 * Canonical Owner passcode for first claim / new-device bind only.
 * Bound as app secret `GARDEN_OWNER_PASSCODE` on public hosts so strangers
 * cannot invent Owner. Never hardcode a production seed here (publish
 * security + forge risk). After first successful Owner login, Manage Staff
 * updates the hashed credential cookie — that hash owns later logins on
 * the device; changing the env secret alone does not rewrite an existing cookie.
 *
 * Local/dev: set `GARDEN_OWNER_PASSCODE` in gitignored `.env.local`
 * (see `.env.example`; choose your own value — never document a real seed in
 * shipped files). When unset in non-production, `/api/session` accepts the
 * first submitted Owner passcode as the seed (no forgeable shipped default).
 */
export function getOwnerPasscode(): string | null {
  const fromEnv = process.env.GARDEN_OWNER_PASSCODE?.trim();
  return fromEnv || null;
}

/** Constant-time string compare (UTF-8 bytes). */
export function timingSafeEqualString(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqualBytes(ba, bb);
}

function b64urlFromBytes(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]!);
  // btoa is available in Edge + Node 20+
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64urlToBytes(s: string): Uint8Array | null {
  try {
    const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function hmacBytes(secret: string, data: string): Promise<ArrayBuffer> {
  const key = await importHmacKey(secret);
  return crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
}

/** Keyed passcode digest — not stored as plaintext. */
export async function hashPasscode(
  secret: string,
  staffId: string,
  passcode: string,
): Promise<string> {
  const digest = await hmacBytes(secret, `pass:${staffId}:${passcode.trim()}`);
  return b64urlFromBytes(digest);
}

export async function signPayload(
  secret: string,
  payload: string,
): Promise<string> {
  const body = b64urlFromBytes(new TextEncoder().encode(payload));
  const sig = b64urlFromBytes(await hmacBytes(secret, body));
  return `v3.${body}.${sig}`;
}

export async function verifyPayload(
  secret: string,
  token: string,
): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v3") return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;
  const expected = b64urlFromBytes(await hmacBytes(secret, body));
  const a = b64urlToBytes(sig);
  const b = b64urlToBytes(expected);
  if (!a || !b || !timingSafeEqualBytes(a, b)) return null;
  const raw = b64urlToBytes(body);
  if (!raw) return null;
  return new TextDecoder().decode(raw);
}

export async function encodeSignedSession(
  secret: string,
  session: AuthSession,
): Promise<string> {
  const perms =
    session.role === "owner"
      ? "*"
      : session.permissions.join(",") || "";
  const payload = JSON.stringify({
    role: session.role,
    staffId: session.staffId,
    displayName: session.displayName,
    permissions: perms,
  });
  return signPayload(secret, payload);
}

export async function decodeSignedSession(
  secret: string,
  token: string,
): Promise<AuthSession | null> {
  // Reject legacy unsigned cookies (v2|… or bare role).
  if (!token.startsWith("v3.")) return null;
  const json = await verifyPayload(secret, token);
  if (!json) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as {
    role?: unknown;
    staffId?: unknown;
    displayName?: unknown;
    permissions?: unknown;
  };
  if (typeof obj.role !== "string" || !isAuthRole(obj.role)) return null;
  if (typeof obj.staffId !== "string" || !obj.staffId) return null;
  const role = obj.role;
  const staffId = obj.staffId;
  const isOwner = role === "owner" || staffId === "st-owner";
  let permissions: AreaPermission[];
  if (isOwner || obj.permissions === "*") {
    permissions = [...ALL_AREA_PERMISSIONS];
  } else if (typeof obj.permissions === "string") {
    permissions = obj.permissions
      .split(",")
      .map((p) => p.trim())
      .filter(isAreaPermission);
  } else {
    permissions = [];
  }
  if (!permissions.length && !isOwner) {
    permissions =
      role === "staff"
        ? ["employee"]
        : role === "kitchen"
          ? ["kitchen"]
          : ["cashier"];
  }
  return {
    role: isOwner ? "owner" : role,
    staffId: isOwner ? "st-owner" : staffId,
    displayName: isOwner
      ? "Milan Lopchan"
      : typeof obj.displayName === "string" && obj.displayName
        ? obj.displayName
        : staffId,
    permissions: isOwner ? [...ALL_AREA_PERMISSIONS] : permissions,
  };
}

export async function encodeCredStore(
  secret: string,
  store: CredStore,
): Promise<string> {
  return signPayload(secret, JSON.stringify(store));
}

export async function decodeCredStore(
  secret: string,
  token: string,
): Promise<CredStore | null> {
  if (!token.startsWith("v3.")) return null;
  const json = await verifyPayload(secret, token);
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as CredStore;
    if (!parsed?.people || typeof parsed.people !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function emptyCredStore(): CredStore {
  return { people: {} };
}

export function sessionCookieOptions(maxAge: number) {
  const secure =
    process.env.NODE_ENV === "production" &&
    (process.env.VERCEL === "1" || Boolean(process.env.CURSOR_APP_ID));
  return {
    httpOnly: true as const,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
    secure,
  };
}

export { SESSION_COOKIE };
