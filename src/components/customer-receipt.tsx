"use client";

import { useCallback } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  kathmanduDate,
  kathmanduTime,
  restaurant,
  type BillBreakdown,
  type PayMethod,
} from "@/lib/demo-data";
import { cn, formatNpr } from "@/lib/utils";

export type CustomerReceiptData = {
  orderId: string;
  table: string | null;
  guest?: string;
  bill: BillBreakdown;
  payMethod?: PayMethod;
  paid: boolean;
  /** Asia/Kathmandu date YYYY-MM-DD — defaults to now */
  date?: string;
  /** Asia/Kathmandu HH:MM — defaults to now */
  time?: string;
};

function payLabel(method?: PayMethod): string {
  if (!method) return "";
  if (method === "upi") return "UPI";
  return method.charAt(0).toUpperCase() + method.slice(1);
}

function receiptPlainText(data: CustomerReceiptData): string {
  const date = data.date ?? kathmanduDate();
  const time = data.time ?? kathmanduTime();
  const seat = data.table ?? data.guest ?? "Walk-in";
  const lines = [
    restaurant.name,
    restaurant.address,
    "————————",
    `Table ${seat}`,
    `${date} · ${time}`,
    `Bill ${data.orderId}`,
    "————————",
    ...data.bill.lines.map(
      (l) => `${l.name} ×${l.qty}  ${formatNpr(l.lineTotal)}`,
    ),
    "————————",
  ];
  if (data.bill.discountAmount > 0) {
    lines.push(
      `Discount ${data.bill.discountPct}%  −${formatNpr(data.bill.discountAmount)}`,
    );
  }
  if (data.bill.tip > 0) {
    lines.push(`Tip  ${formatNpr(data.bill.tip)}`);
  }
  lines.push(`TOTAL  ${formatNpr(data.bill.total)}`);
  if (data.paid && data.payMethod) {
    lines.push(`Paid · ${payLabel(data.payMethod)}`);
  } else {
    lines.push("Amount due");
  }
  lines.push("————————", "Thank you · Garden Restaurant");
  return lines.join("\n");
}

/** Clean paper bill for the guest — print / share, not ops UI. */
export function CustomerReceipt({
  data,
  onClose,
}: {
  data: CustomerReceiptData;
  onClose: () => void;
}) {
  const date = data.date ?? kathmanduDate();
  const time = data.time ?? kathmanduTime();
  const seat = data.table ?? data.guest ?? "Walk-in";

  const onPrint = useCallback(() => {
    window.print();
  }, []);

  const onShare = useCallback(async () => {
    const text = receiptPlainText(data);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${restaurant.name} bill`,
          text,
        });
        return;
      } catch (err) {
        const aborted =
          err instanceof DOMException && err.name === "AbortError";
        if (aborted) return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* clipboard blocked */
    }
  }, [data]);

  return (
    <div
      className="customer-receipt-overlay fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Customer bill"
    >
      <div className="customer-receipt-panel flex max-h-[min(92dvh,720px)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-[#f7f4ef] shadow-xl">
        <div className="customer-receipt-actions flex shrink-0 gap-2 border-b border-black/5 px-3 py-3 print:hidden">
          <button
            type="button"
            onClick={onPrint}
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
          >
            Print
          </button>
          <button
            type="button"
            onClick={() => void onShare()}
            className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)]"
          >
            Share
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-12 items-center justify-center rounded-xl px-4 text-sm font-semibold text-[var(--garden-leaf)]"
          >
            Done
          </button>
        </div>

        <div className="customer-receipt-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <article
            className={cn(
              "customer-receipt-sheet mx-auto w-full max-w-[22rem]",
              "bg-white px-5 py-6 text-[var(--garden-ink)]",
              "shadow-[0_1px_0_rgba(0,0,0,0.04)] ring-1 ring-black/5",
            )}
          >
            <header className="flex flex-col items-center text-center">
              <BrandMark size={56} decorative={false} className="rounded-full" />
              <h1 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--garden-deep)]">
                {restaurant.name}
              </h1>
              <p className="mt-1 text-xs text-black/55">{restaurant.address}</p>
              <p className="text-xs text-black/45">{restaurant.phone}</p>
            </header>

            <div className="my-4 border-t border-dashed border-black/20" />

            <div className="space-y-1 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-black/55">Table</span>
                <span className="font-semibold">{seat}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-black/55">Date</span>
                <span className="tabular-nums">
                  {date} · {time}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-black/55">Bill</span>
                <span className="truncate text-xs tabular-nums text-black/60">
                  {data.orderId}
                </span>
              </div>
            </div>

            <div className="my-4 border-t border-dashed border-black/20" />

            <ul className="space-y-2 text-sm">
              {data.bill.lines.length ? (
                data.bill.lines.map((line, i) => (
                  <li
                    key={`${line.name}-${i}`}
                    className="flex items-start justify-between gap-3"
                  >
                    <span className="min-w-0">
                      <span className="font-medium">{line.name}</span>
                      <span className="mt-0.5 block text-xs text-black/45">
                        {formatNpr(line.unitPrice)} × {line.qty}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums font-medium">
                      {formatNpr(line.lineTotal)}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-black/50">No items</li>
              )}
            </ul>

            <div className="my-4 border-t border-dashed border-black/20" />

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between gap-2 text-black/60">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatNpr(data.bill.subtotal)}
                </span>
              </div>
              {data.bill.discountAmount > 0 ? (
                <div className="flex justify-between gap-2 text-black/60">
                  <span>Discount {data.bill.discountPct}%</span>
                  <span className="tabular-nums">
                    −{formatNpr(data.bill.discountAmount)}
                  </span>
                </div>
              ) : null}
              {data.bill.tip > 0 ? (
                <div className="flex justify-between gap-2 text-black/60">
                  <span>Tip</span>
                  <span className="tabular-nums">
                    {formatNpr(data.bill.tip)}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between gap-2 pt-1 font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--garden-deep)]">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatNpr(data.bill.total)}
                </span>
              </div>
            </div>

            <div className="my-4 border-t border-dashed border-black/20" />

            <p className="text-center text-sm font-medium text-[var(--garden-deep)]">
              {data.paid && data.payMethod
                ? `Paid · ${payLabel(data.payMethod)}`
                : "Amount due"}
            </p>
            <p className="mt-3 text-center text-xs text-black/45">
              Thank you for visiting
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}
