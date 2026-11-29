"use client";

import { useState } from "react";
import type { StockItem } from "@/lib/demo-data";
import { stockAlertLevel } from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { SoftNumberInput } from "@/components/soft-number-input";
import { cn } from "@/lib/utils";

const UNITS = ["kg", "L", "pack", "bunch", "pcs", "bottle", "box", "bag"] as const;
const CATEGORIES = [
  "Dry",
  "Fresh",
  "Frozen",
  "Beverage",
  "Dairy",
  "Baking",
  "Other",
] as const;

const fieldClass =
  "h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-white px-3 text-sm font-semibold text-[var(--garden-deep)]";

/** Owner Stock tab — add/delete SKUs and edit live qty. */
export function StockItemsPanel() {
  const { state, metrics, updateStock, addStockItem, removeStockItem } =
    useOps();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("kg");
  const [qty, setQty] = useState("0");
  const [lowAt, setLowAt] = useState("1");
  const [category, setCategory] =
    useState<(typeof CATEGORIES)[number]>("Dry");

  function addItem() {
    const trimmed = name.trim();
    const qtyN = Number(qty);
    const lowN = Number(lowAt);
    if (!trimmed) return;
    if (!Number.isFinite(qtyN) || qtyN < 0) return;
    if (!Number.isFinite(lowN) || lowN < 0) return;
    const item: StockItem = {
      id: `sku-${Date.now()}`,
      name: trimmed,
      unit,
      qty: qtyN,
      lowAt: lowN,
      category,
    };
    addStockItem(item);
    setName("");
    setQty("0");
    setLowAt("1");
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
          Live stock
        </h2>
        <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
          Shared inventory for Staff, Kitchen &amp; Cashier · add or delete
          items
        </p>
      </div>

      {metrics.criticalStock.length > 0 && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
          Finishing soon:{" "}
          {metrics.criticalStock.map((s) => s.name).join(", ")}
        </p>
      )}

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="font-semibold text-[var(--garden-deep)]">Add stock item</p>
        <div className="mt-3 space-y-2">
          <input
            className={fieldClass}
            placeholder="Item name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Stock item name"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] text-[var(--garden-ink)]/50">
              Qty
              <input
                className={cn(fieldClass, "mt-1")}
                inputMode="decimal"
                placeholder="0"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                aria-label="Starting quantity"
              />
            </label>
            <label className="block text-[11px] text-[var(--garden-ink)]/50">
              Low at
              <input
                className={cn(fieldClass, "mt-1")}
                inputMode="decimal"
                placeholder="1"
                value={lowAt}
                onChange={(e) => setLowAt(e.target.value)}
                aria-label="Low stock threshold"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {UNITS.map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs font-semibold",
                  unit === u
                    ? "bg-[var(--garden-deep)] text-white"
                    : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
                )}
              >
                {u}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs font-semibold",
                  category === c
                    ? "bg-[var(--garden-deep)] text-white"
                    : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
                )}
              >
                {c}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={addItem}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
          >
            Add to stock
          </button>
        </div>
      </section>

      {state.stock.length === 0 ? (
        <p className="rounded-2xl bg-[var(--garden-fog)]/70 px-4 py-6 text-center text-sm text-[var(--garden-ink)]/50">
          No stock items yet — add one above
        </p>
      ) : (
        state.stock.map((row) => {
          const level = stockAlertLevel(row);
          return (
            <div
              key={row.id}
              className={cn(
                "rounded-2xl bg-white p-4 ring-1",
                level === "critical"
                  ? "ring-red-300 bg-red-50/50"
                  : level === "low"
                    ? "ring-amber-300 bg-amber-50/40"
                    : "ring-[var(--garden-leaf)]/10",
              )}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[var(--garden-deep)]">
                    {row.name}
                  </p>
                  <p className="text-xs text-[var(--garden-ink)]/50">
                    {row.category} · Low at {row.lowAt} {row.unit}
                    {level !== "ok" ? ` · ${level}` : ""}
                  </p>
                </div>
                <SoftNumberInput
                  step="0.1"
                  className="h-12 w-20 shrink-0 rounded-xl border border-[var(--garden-leaf)]/15 px-2 text-center text-sm font-semibold"
                  value={row.qty}
                  onCommit={(n) =>
                    updateStock(row.id, {
                      qty: Math.max(0, n),
                    })
                  }
                  aria-label={`${row.name} quantity`}
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 text-[11px] text-[var(--garden-ink)]/50">
                  Low at
                  <SoftNumberInput
                    step="0.1"
                    className="h-9 w-16 rounded-lg border border-[var(--garden-leaf)]/15 px-2 text-center text-xs font-semibold text-[var(--garden-deep)]"
                    value={row.lowAt}
                    onCommit={(n) =>
                      updateStock(row.id, {
                        lowAt: Math.max(0, n),
                      })
                    }
                    aria-label={`${row.name} low threshold`}
                  />
                  <span>{row.unit}</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm(`Delete ${row.name} from stock?`)
                    ) {
                      return;
                    }
                    removeStockItem(row.id);
                  }}
                  className="shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-red-800"
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
