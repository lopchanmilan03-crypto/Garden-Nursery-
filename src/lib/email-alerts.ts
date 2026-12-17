import "server-only";

/**
 * Resend email helpers for Owner low-stock + end-of-day sales alerts.
 * No-op when RESEND_API_KEY is unset (local / unbound publish).
 * Server-only — do not import from client components.
 */

export type LowStockAlertItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  lowAt: number;
  level: "low" | "critical";
};

export type DailySalesSummary = {
  date: string;
  closedAt: string;
  sales: number;
  expenses: number;
  profit: number;
  cash: number;
  esewa: number;
  khalti: number;
  openBills: number;
  auto?: boolean;
};

export type EmailSendResult =
  | { ok: true; sent: true; id?: string }
  | { ok: true; sent: false; reason: string }
  | { ok: false; error: string };

function resendApiKey(): string | null {
  const key = process.env.RESEND_API_KEY?.trim();
  return key || null;
}

/** From address — verify a domain in Resend, or use the onboarding sender. */
function resendFrom(): string {
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  return from || "Garden Restaurant <onboarding@resend.dev>";
}

function formatNprPlain(amount: number): string {
  return `NPR ${amount.toLocaleString("en-NP")}`;
}

async function sendResendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = resendApiKey();
  if (!apiKey) {
    return { ok: true, sent: false, reason: "RESEND_API_KEY unset" };
  }
  const to = input.to.trim();
  if (!to || !to.includes("@")) {
    return { ok: true, sent: false, reason: "invalid alert email" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resendFrom(),
        to: [to],
        subject: input.subject,
        text: input.text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(
        "resend send failed",
        res.status,
        body.slice(0, 200) || "error",
      );
      return { ok: false, error: "email provider rejected send" };
    }
    const json = (await res.json().catch(() => null)) as { id?: string } | null;
    return { ok: true, sent: true, id: json?.id };
  } catch (error) {
    console.error(
      "resend send error",
      error instanceof Error ? error.message : "error",
    );
    return { ok: false, error: "email send failed" };
  }
}

export async function sendLowStockAlertEmail(input: {
  to: string;
  items: LowStockAlertItem[];
  date: string;
}): Promise<EmailSendResult> {
  if (!input.items.length) {
    return { ok: true, sent: false, reason: "no low-stock items" };
  }
  const lines = input.items
    .map(
      (i) =>
        `· ${i.name}: ${i.qty} ${i.unit} (${i.level}; alert at ${i.lowAt})`,
    )
    .join("\n");
  return sendResendEmail({
    to: input.to,
    subject: `Garden · low stock (${input.items.length}) · ${input.date}`,
    text: [
      "Garden Restaurant — stock alert",
      `Date (Asia/Kathmandu): ${input.date}`,
      "",
      lines,
      "",
      "Open Owner → Stock to restock.",
    ].join("\n"),
  });
}

export async function sendDailySalesSummaryEmail(input: {
  to: string;
  summary: DailySalesSummary;
}): Promise<EmailSendResult> {
  const s = input.summary;
  return sendResendEmail({
    to: input.to,
    subject: `Garden · day close ${s.date}${s.auto ? " (auto)" : ""}`,
    text: [
      "Garden Restaurant — end-of-day sales",
      `Date: ${s.date} · closed ${s.closedAt} Asia/Kathmandu${s.auto ? " · auto" : ""}`,
      "",
      `Sales:    ${formatNprPlain(s.sales)}`,
      `Expenses: ${formatNprPlain(s.expenses)}`,
      `Profit:   ${formatNprPlain(s.profit)}`,
      "",
      `Cash:   ${formatNprPlain(s.cash)}`,
      `eSewa:  ${formatNprPlain(s.esewa)}`,
      `Khalti: ${formatNprPlain(s.khalti)}`,
      `Open bills left: ${s.openBills}`,
    ].join("\n"),
  });
}
