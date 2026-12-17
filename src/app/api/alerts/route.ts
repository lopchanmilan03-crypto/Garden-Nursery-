import { NextResponse } from "next/server";
import {
  sendDailySalesSummaryEmail,
  sendLowStockAlertEmail,
  type DailySalesSummary,
  type LowStockAlertItem,
} from "@/lib/email-alerts";
import { captureException } from "@/lib/error-tracking";
import { loadOpsBoard } from "@/lib/ops-board";
import { assertSameOriginMutation } from "@/lib/ops-shared";
import { allowRateLimited, clientKeyFromRequest } from "@/lib/rate-limit";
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
  return { session };
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isLowStockItem(value: unknown): value is LowStockAlertItem {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.name === "string" &&
    finiteNumber(o.qty) &&
    typeof o.unit === "string" &&
    finiteNumber(o.lowAt) &&
    (o.level === "low" || o.level === "critical")
  );
}

function isDailySummary(value: unknown): value is DailySalesSummary {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.date === "string" &&
    typeof o.closedAt === "string" &&
    finiteNumber(o.sales) &&
    finiteNumber(o.expenses) &&
    finiteNumber(o.profit) &&
    finiteNumber(o.cash) &&
    finiteNumber(o.esewa) &&
    finiteNumber(o.khalti) &&
    finiteNumber(o.openBills)
  );
}

/**
 * Signed-in staff may trigger Owner email alerts.
 * Recipient always comes from shared board settings.alertEmail (never body.to).
 * Resend no-ops when RESEND_API_KEY is unset.
 */
export async function POST(request: Request) {
  const originBlock = assertSameOriginMutation(request);
  if (originBlock) return originBlock;

  const auth = await requireSession(request);
  if ("error" in auth && auth.error) return auth.error;

  if (
    !allowRateLimited(
      clientKeyFromRequest(request, "alerts"),
      12,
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

  try {
    const board = await loadOpsBoard();
    const settings = board.state.settings;
    const to = settings.alertEmail?.trim() ?? "";
    if (!to || !to.includes("@") || to.length > 200) {
      return NextResponse.json({
        ok: true,
        sent: false,
        reason: "alert email not configured",
      });
    }

    if (obj.type === "low-stock") {
      if (settings.emailLowStockAlerts === false) {
        return NextResponse.json({
          ok: true,
          sent: false,
          reason: "low-stock alerts disabled",
        });
      }
      const date =
        typeof obj.date === "string" && obj.date.trim()
          ? obj.date.trim().slice(0, 32)
          : new Date().toLocaleDateString("en-CA", {
              timeZone: "Asia/Kathmandu",
            });
      const rawItems = Array.isArray(obj.items) ? obj.items : [];
      const items = rawItems.filter(isLowStockItem).slice(0, 40);
      if (!items.length) {
        return NextResponse.json({
          ok: true,
          sent: false,
          reason: "no items",
        });
      }
      const result = await sendLowStockAlertEmail({ to, items, date });
      if (!result.ok) {
        return NextResponse.json(
          { ok: false, error: result.error },
          { status: 502 },
        );
      }
      return NextResponse.json({
        ok: true,
        sent: result.sent,
        ...(result.sent ? { id: result.id } : { reason: result.reason }),
      });
    }

    if (obj.type === "daily-sales") {
      if (!settings.emailDailySalesSummary) {
        return NextResponse.json({
          ok: true,
          sent: false,
          reason: "daily sales email disabled",
        });
      }
      if (!isDailySummary(obj.summary)) {
        return NextResponse.json(
          { error: "summary required" },
          { status: 400 },
        );
      }
      const summary = obj.summary;
      const result = await sendDailySalesSummaryEmail({
        to,
        summary: {
          ...summary,
          auto: Boolean(summary.auto),
        },
      });
      if (!result.ok) {
        return NextResponse.json(
          { ok: false, error: result.error },
          { status: 502 },
        );
      }
      return NextResponse.json({
        ok: true,
        sent: result.sent,
        ...(result.sent ? { id: result.id } : { reason: result.reason }),
      });
    }

    return NextResponse.json({ error: "unknown type" }, { status: 400 });
  } catch (error) {
    void captureException(error, { tags: { route: "alerts" } });
    console.error(
      "alerts POST failed",
      error instanceof Error ? error.message : "error",
    );
    return NextResponse.json({ error: "Alert failed" }, { status: 500 });
  }
}
