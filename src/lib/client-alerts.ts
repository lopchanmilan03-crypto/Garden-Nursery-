/**
 * Client helpers: fire-and-forget Owner email alerts via /api/alerts.
 * Cooldowns live in sessionStorage so one device does not spam Resend.
 */

import {
  stockAlertLevel,
  type DayRecord,
  type OpsSettings,
  type StockItem,
} from "@/lib/demo-data";

type AlertResponse = {
  ok?: boolean;
  sent?: boolean;
  reason?: string;
  error?: string;
};

/** Client hint only — server always reads alertEmail from the shared board. */
function alertsLikelyConfigured(settings: OpsSettings): boolean {
  // Owner devices see alertEmail; floor devices get it stripped but may still
  // trigger — server decides. Skip obvious no-ops when Owner left email empty.
  if (settings.alertEmail !== undefined && !settings.alertEmail.trim()) {
    return false;
  }
  return true;
}

function readJsonIds(key: string): Set<string> {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

function writeJsonIds(key: string, ids: Set<string>) {
  try {
    sessionStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* private mode */
  }
}

async function postAlert(body: Record<string, unknown>): Promise<AlertResponse> {
  try {
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    return (await res.json().catch(() => ({}))) as AlertResponse;
  } catch {
    return { ok: false, error: "network" };
  }
}

/** Notify Owner when SKUs newly cross into low/critical (once per SKU per day). */
export function maybeNotifyLowStock(
  stock: StockItem[],
  settings: OpsSettings,
  date: string,
): void {
  if (settings.emailLowStockAlerts === false) return;
  if (!alertsLikelyConfigured(settings)) return;

  const key = `garden-low-stock-alerted-${date}`;
  const already = readJsonIds(key);
  const fresh = stock.filter((row) => {
    const level = stockAlertLevel(row);
    if (level === "ok") return false;
    return !already.has(row.id);
  });
  if (!fresh.length) return;

  void postAlert({
    type: "low-stock",
    date,
    items: fresh.map((row) => ({
      id: row.id,
      name: row.name,
      qty: row.qty,
      unit: row.unit,
      lowAt: row.lowAt,
      level: stockAlertLevel(row) === "critical" ? "critical" : "low",
    })),
  }).then((res) => {
    if (res.ok && (res.sent || res.reason === "RESEND_API_KEY unset")) {
      for (const row of fresh) already.add(row.id);
      writeJsonIds(key, already);
    }
  });
}

/** End-of-day sales summary — once per closed date per device session. */
export function maybeNotifyDailySales(
  record: DayRecord,
  settings: OpsSettings,
): void {
  if (!settings.emailDailySalesSummary) return;
  if (!alertsLikelyConfigured(settings)) return;

  const key = `garden-daily-summary-${record.date}`;
  try {
    if (sessionStorage.getItem(key) === "1") return;
  } catch {
    /* continue once */
  }

  void postAlert({
    type: "daily-sales",
    summary: {
      date: record.date,
      closedAt: record.closedAt,
      sales: record.sales,
      expenses: record.expenses,
      profit: record.profit,
      cash: record.cash,
      esewa: record.esewa,
      khalti: record.khalti,
      openBills: record.openBills,
      auto: record.auto,
    },
  }).then((res) => {
    if (res.ok && (res.sent || res.reason === "RESEND_API_KEY unset")) {
      try {
        sessionStorage.setItem(key, "1");
      } catch {
        /* ignore */
      }
    }
  });
}
