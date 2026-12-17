import { NextResponse } from "next/server";
import { captureException } from "@/lib/error-tracking";
import { assertSameOriginMutation } from "@/lib/ops-shared";
import { allowRateLimited, clientKeyFromRequest } from "@/lib/rate-limit";

/**
 * Client → server error bridge. Forwards to Sentry/GlitchTip when SENTRY_DSN
 * is set; otherwise acknowledges and no-ops. Same-origin + rate-limited.
 */
export async function POST(request: Request) {
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;

  if (
    !allowRateLimited(
      clientKeyFromRequest(request, "errors"),
      30,
      60_000,
    )
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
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

  const obj = body as Record<string, unknown>;
  const message =
    typeof obj.message === "string" ? obj.message.slice(0, 2000) : "";
  if (!message) {
    return NextResponse.json({ error: "message required" }, { status: 400 });
  }
  const name =
    typeof obj.name === "string" ? obj.name.slice(0, 120) : "ClientError";
  const stack =
    typeof obj.stack === "string" ? obj.stack.slice(0, 4000) : undefined;
  const url = typeof obj.url === "string" ? obj.url.slice(0, 500) : undefined;

  const err = new Error(message);
  err.name = name;
  if (stack) err.stack = `${name}: ${message}\n${stack}`;

  const result = await captureException(err, {
    tags: { source: "client" },
    url,
    userAgent: request.headers.get("user-agent") ?? undefined,
    extra:
      obj.extra && typeof obj.extra === "object"
        ? (obj.extra as Record<string, unknown>)
        : undefined,
  });

  return NextResponse.json({
    ok: true,
    sent: result.sent,
    ...(result.reason ? { reason: result.reason } : {}),
  });
}
