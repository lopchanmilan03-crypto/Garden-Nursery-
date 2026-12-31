import { NextResponse } from "next/server";
import {
  applyRoleScopedWrite,
  canWriteOpsBoard,
  projectOpsForSession,
} from "@/lib/ops-authz";
import {
  assertSharedShape,
  loadOpsBoard,
  saveOpsBoard,
} from "@/lib/ops-board";
import { captureException } from "@/lib/error-tracking";
import { assertSameOriginMutation, toSharedOpsState } from "@/lib/ops-shared";
import {
  SESSION_COOKIE,
  decodeSignedSession,
  getSessionSecret,
} from "@/lib/session-auth";

function readCookie(request: Request, name: string): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

async function requireSession(request: Request) {
  const secret = getSessionSecret();
  if (!secret) {
    return {
      error: NextResponse.json(
        { error: "Session secret not configured" },
        { status: 503 },
      ),
    };
  }
  const session = await decodeSignedSession(
    secret,
    readCookie(request, SESSION_COOKIE),
  );
  if (!session) {
    return {
      error: NextResponse.json({ error: "Sign in required" }, { status: 401 }),
    };
  }
  return { session, secret };
}

/** Load shared ops board (orders, kitchen, stock, menu, …). */
export async function GET(request: Request) {
  const auth = await requireSession(request);
  if ("error" in auth && auth.error) return auth.error;

  try {
    const board = await loadOpsBoard();
    return NextResponse.json({
      state: projectOpsForSession(board.state, auth.session),
      version: board.version,
      seeded: board.seeded,
    });
  } catch (error) {
    void captureException(error, { tags: { route: "ops", method: "GET" } });
    console.error(
      "ops GET failed",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json(
      { error: "Could not load shared board" },
      { status: 500 },
    );
  }
}

/** Persist shared ops board from a signed-in staff device (role-scoped). */
export async function PUT(request: Request) {
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;

  const auth = await requireSession(request);
  if ("error" in auth && auth.error) return auth.error;

  if (!canWriteOpsBoard(auth.session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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
  const obj = body as { state?: unknown; version?: unknown };
  if (obj.state == null || typeof obj.state !== "object") {
    return NextResponse.json({ error: "state required" }, { status: 400 });
  }
  const version = Number(obj.version);
  if (!Number.isFinite(version) || version < 0) {
    return NextResponse.json({ error: "version required" }, { status: 400 });
  }

  try {
    assertSharedShape(obj.state);
    const incoming = toSharedOpsState(obj.state);
    // Load current row so non-owner writes cannot invent owner-only fields.
    const current = await loadOpsBoard();
    if (current.version !== version || incoming.dayClose?.date !== current.state.dayClose.date) {
      return NextResponse.json(
        {
          error: "Conflict",
          state: projectOpsForSession(current.state, auth.session),
          version: current.version,
        },
        { status: 409 },
      );
    }
    const merged = applyRoleScopedWrite(current.state, incoming, auth.session);
    const result = await saveOpsBoard(merged, version);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: "Conflict",
          state: projectOpsForSession(result.state, auth.session),
          version: result.version,
        },
        { status: 409 },
      );
    }
    return NextResponse.json({
      ok: true,
      version: result.version,
      state: projectOpsForSession(result.state, auth.session),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Invalid ops state")) {
      return NextResponse.json({ error: "Invalid state" }, { status: 400 });
    }
    void captureException(error, { tags: { route: "ops", method: "PUT" } });
    console.error("ops PUT failed", message || "error");
    return NextResponse.json(
      { error: "Could not save shared board" },
      { status: 500 },
    );
  }
}
