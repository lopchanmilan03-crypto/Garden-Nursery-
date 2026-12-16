import { NextResponse } from "next/server";
import { loadOpsBoard, saveOpsBoard } from "@/lib/ops-board";
import { assertSameOriginMutation } from "@/lib/ops-shared";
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
      state: board.state,
      version: board.version,
      seeded: board.seeded,
    });
  } catch (error) {
    console.error("ops GET failed", error instanceof Error ? error.message : "error");
    return NextResponse.json(
      { error: "Could not load shared board" },
      { status: 500 },
    );
  }
}

/** Persist shared ops board from a signed-in staff device. */
export async function PUT(request: Request) {
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;

  const auth = await requireSession(request);
  if ("error" in auth && auth.error) return auth.error;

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
    const result = await saveOpsBoard(obj.state, version);
    if (!result.ok) {
      return NextResponse.json(
        {
          error: "Conflict",
          state: result.state,
          version: result.version,
        },
        { status: 409 },
      );
    }
    return NextResponse.json({
      ok: true,
      version: result.version,
      state: result.state,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Invalid ops state")) {
      return NextResponse.json({ error: "Invalid state" }, { status: 400 });
    }
    console.error("ops PUT failed", message || "error");
    return NextResponse.json(
      { error: "Could not save shared board" },
      { status: 500 },
    );
  }
}
