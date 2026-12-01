"use client";

import { useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  kathmanduDate,
  kathmanduTime,
  restaurant,
  type BillBreakdown,
  type PayMethod,
  type PreferredBillPrinter,
} from "@/lib/demo-data";
import {
  clearPrinterPreference,
  connectBluetoothPrinter,
  connectSerialPrinter,
  detectPrinterCapability,
  printBillToPreferred,
  receiptPlainText,
  type PrinterCapability,
} from "@/lib/bill-printer";
import { useOps } from "@/lib/ops-store";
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

/** Clean paper bill for the guest — connect / print / share, not ops UI. */
export function CustomerReceipt({
  data,
  onClose,
}: {
  data: CustomerReceiptData;
  onClose: () => void;
}) {
  const { state, updateSettings } = useOps();
  const preferred = state.settings.preferredPrinter ?? null;
  const [caps, setCaps] = useState<PrinterCapability | null>(null);
  const [busy, setBusy] = useState<"connect" | "print" | "share" | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [showConnectMenu, setShowConnectMenu] = useState(false);

  const date = data.date ?? kathmanduDate();
  const time = data.time ?? kathmanduTime();
  const seat = data.table ?? data.guest ?? "Walk-in";

  useEffect(() => {
    setCaps(detectPrinterCapability());
  }, []);

  const savePreferred = useCallback(
    (printer: PreferredBillPrinter | null) => {
      updateSettings({ preferredPrinter: printer });
    },
    [updateSettings],
  );

  const onConnectBluetooth = useCallback(async () => {
    setBusy("connect");
    setStatus(null);
    try {
      const printer = await connectBluetoothPrinter();
      savePreferred(printer);
      setStatus(`Connected · ${printer.name}`);
      setShowConnectMenu(false);
    } catch (err) {
      const aborted =
        err instanceof DOMException && err.name === "NotFoundError";
      if (aborted) {
        setStatus("No printer picked.");
      } else {
        setStatus(
          err instanceof Error ? err.message : "Could not connect printer.",
        );
      }
    } finally {
      setBusy(null);
    }
  }, [savePreferred]);

  const onConnectSerial = useCallback(async () => {
    setBusy("connect");
    setStatus(null);
    try {
      const printer = await connectSerialPrinter();
      savePreferred(printer);
      setStatus(`Connected · ${printer.name}`);
      setShowConnectMenu(false);
    } catch (err) {
      const aborted =
        err instanceof DOMException && err.name === "NotFoundError";
      if (aborted) {
        setStatus("No printer picked.");
      } else {
        setStatus(
          err instanceof Error ? err.message : "Could not connect printer.",
        );
      }
    } finally {
      setBusy(null);
    }
  }, [savePreferred]);

  const onUseSystemPrinter = useCallback(() => {
    savePreferred({
      id: "system-print",
      name: "System / browser print",
      kind: "system",
    });
    setStatus("Saved · system Print (AirPrint / nearby)");
    setShowConnectMenu(false);
  }, [savePreferred]);

  const onClearPrinter = useCallback(() => {
    clearPrinterPreference();
    savePreferred(null);
    setStatus("Printer cleared.");
    setShowConnectMenu(false);
  }, [savePreferred]);

  const onPrint = useCallback(async () => {
    setBusy("print");
    setStatus(null);
    try {
      const result = await printBillToPreferred(data, preferred);
      if (result.mode === "system") {
        window.print();
        setStatus("Opened system print…");
      } else {
        setStatus(`Printed on ${result.printerName}`);
      }
    } catch (err) {
      // Keep cashier moving — fall back to browser print.
      window.print();
      setStatus(
        err instanceof Error
          ? `${err.message} Opened system print instead.`
          : "Opened system print instead.",
      );
    } finally {
      setBusy(null);
    }
  }, [data, preferred]);

  const onShare = useCallback(async () => {
    setBusy("share");
    setStatus(null);
    const text = receiptPlainText(data);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${restaurant.name} bill`,
          text,
        });
        setStatus("Shared.");
        setBusy(null);
        return;
      } catch (err) {
        const aborted =
          err instanceof DOMException && err.name === "AbortError";
        if (aborted) {
          setBusy(null);
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Bill copied.");
    } catch {
      setStatus("Share unavailable — copy failed.");
    } finally {
      setBusy(null);
    }
  }, [data]);

  const canConnect = Boolean(caps?.bluetooth || caps?.serial);
  const connectLabel = preferred
    ? `Printer · ${preferred.name}`
    : "Connect printer";

  return (
    <div
      className="customer-receipt-overlay fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Customer bill"
    >
      <div className="customer-receipt-panel flex max-h-[min(92dvh,720px)] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-[#f7f4ef] shadow-xl">
        <div className="customer-receipt-actions flex shrink-0 flex-col gap-2 border-b border-black/5 px-3 py-3 print:hidden">
          <button
            type="button"
            onClick={() => setShowConnectMenu((v) => !v)}
            className="flex min-h-12 w-full items-center justify-center rounded-xl border border-[var(--garden-leaf)]/25 bg-white px-3 text-sm font-semibold text-[var(--garden-deep)]"
            aria-expanded={showConnectMenu}
          >
            {busy === "connect" ? "Connecting…" : connectLabel}
          </button>

          {showConnectMenu ? (
            <div className="space-y-2 rounded-xl bg-white/80 p-2 ring-1 ring-black/5">
              {caps?.bluetooth ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void onConnectBluetooth()}
                  className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
                >
                  Scan Bluetooth
                </button>
              ) : null}
              {caps?.serial ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void onConnectSerial()}
                  className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
                >
                  USB / serial printer
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy !== null}
                onClick={onUseSystemPrinter}
                className="flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
              >
                System / nearby print
              </button>
              {preferred ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={onClearPrinter}
                  className="flex min-h-10 w-full items-center justify-center rounded-lg text-sm font-medium text-black/55"
                >
                  Clear saved printer
                </button>
              ) : null}
              {!canConnect ? (
                <p className="px-1 pb-1 text-center text-xs leading-snug text-black/55">
                  {caps?.platformNote ??
                    "Bluetooth connect isn’t available on this device."}
                </p>
              ) : (
                <p className="px-1 pb-1 text-center text-xs leading-snug text-black/45">
                  {caps?.platformNote}
                </p>
              )}
            </div>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void onPrint()}
              className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy === "print" ? "Printing…" : "Print"}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void onShare()}
              className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
            >
              {busy === "share" ? "…" : "Share"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-12 items-center justify-center rounded-xl px-4 text-sm font-semibold text-[var(--garden-leaf)]"
            >
              Done
            </button>
          </div>

          {status ? (
            <p
              className="text-center text-xs leading-snug text-[var(--garden-deep)]/80"
              role="status"
            >
              {status}
            </p>
          ) : caps && !showConnectMenu ? (
            <p className="text-center text-[11px] leading-snug text-black/45">
              {preferred?.kind === "bluetooth" || preferred?.kind === "serial"
                ? `Print sends ESC/POS to ${preferred.name}. Share stays available.`
                : caps.platformNote}
            </p>
          ) : null}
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
