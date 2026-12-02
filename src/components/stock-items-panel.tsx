"use client";

import { useMemo, useState } from "react";
import type { StockItem } from "@/lib/demo-data";
import {
  menuNamesUsingStockSku,
  stockStatusLabel,
  stockStatusSortRank,
} from "@/lib/demo-data";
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

function statusBadge(status: "out" | "low" | "ok") {
  if (status === "out") {
    return {
      label: "Out",
      className: "bg-red-100 text-red-900",
    };
  }
  if (status === "low") {
    return {
      label: "Low",
      className: "bg-amber-100 text-amber-950",
    };
  }
  return {
    label: "OK",
    className: "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
  };
}

/** Owner Stock tab — levels, Out/Low, recipe usage, add/delete SKUs. */
export function StockItemsPanel() {
  const { state, updateStock, addStockItem, removeStockItem } = useOps();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<(typeof UNITS)[number]>("kg");
  const [qty, setQty] = useState("0");
  const [lowAt, setLowAt] = useState("1");
  const [category, setCategory] =
    useState<(typeof CATEGORIES)[number]>("Dry");
  const [filter, setFilter] = useState<"all" | "out" | "low" | "ok">("all");

  const sorted = useMemo(() => {
    return [...state.stock].sort((a, b) => {
      const rank = stockStatusSortRank(a) - stockStatusSortRank(b);
      if (rank !== 0) return rank;
      return a.name.localeCompare(b.name);
    });
  }, [state.stock]);

  const counts = useMemo(() => {
    let out = 0;
    let low = 0;
    for (const row of state.stock) {
      const s = stockStatusLabel(row);
      if (s === "out") out += 1;
      else if (s === "low") low += 1;
    }
    return { out, low, ok: state.stock.length - out - low };
  }, [state.stock]);

  const visible = useMemo(() => {
    if (filter === "out" || filter === "low" || filter === "ok") {
      return sorted.filter((row) => stockStatusLabel(row) === filter);
    }
    return sorted;
  }, [sorted, filter]);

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
          Ingredients tied to Cost recipes · kitchen Start deducts from orders
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setFilter(filter === "out" ? "all" : "out")}
          className={cn(
            "rounded-2xl px-3 py-3 text-left ring-1",
            counts.out > 0 || filter === "out"
              ? "bg-red-50 ring-red-200"
              : "bg-white ring-[var(--garden-leaf)]/10",
          )}
        >
          <p className="text-[11px] font-semibold text-red-900/70">Out</p>
          <p className="text-xl font-semibold text-red-950">{counts.out}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === "low" ? "all" : "low")}
          className={cn(
            "rounded-2xl px-3 py-3 text-left ring-1",
            counts.low > 0 || filter === "low"
              ? "bg-amber-50 ring-amber-200"
              : "bg-white ring-[var(--garden-leaf)]/10",
          )}
        >
          <p className="text-[11px] font-semibold text-amber-950/70">Low</p>
          <p className="text-xl font-semibold text-amber-950">{counts.low}</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter(filter === "ok" ? "all" : "ok")}
          className="rounded-2xl bg-white px-3 py-3 text-left ring-1 ring-[var(--garden-leaf)]/10"
        >
          <p className="text-[11px] font-semibold text-[var(--garden-ink)]/50">
            OK
          </p>
          <p className="text-xl font-semibold text-[var(--garden-deep)]">
            {counts.ok}
          </p>
        </button>
      </div>

      {(counts.out > 0 || counts.low > 0) && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
          Restock soon:{" "}
          {sorted
            .filter((s) => stockStatusLabel(s) !== "ok")
            .map((s) => s.name)
            .join(", ")}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All"],
            ["out", "Out"],
            ["low", "Low"],
            ["ok", "OK"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn(
              "rounded-xl px-3 py-2 text-xs font-semibold",
              filter === id
                ? "bg-[var(--garden-deep)] text-white"
                : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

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

      {visible.length === 0 ? (
        <p className="rounded-2xl bg-[var(--garden-fog)]/70 px-4 py-6 text-center text-sm text-[var(--garden-ink)]/50">
          {state.stock.length === 0
            ? "No stock items yet — add one above"
            : "Nothing in this filter"}
        </p>
      ) : (
        visible.map((row) => {
          const status = stockStatusLabel(row);
          const badge = statusBadge(status);
          const usedIn = menuNamesUsingStockSku(
            row.id,
            state.menuItems,
            state.ingredientPacks,
            state.dishCostRecipes,
          );
          return (
            <div
              key={row.id}
              className={cn(
                "rounded-2xl bg-white p-4 ring-1",
                status === "out"
                  ? "bg-red-50/50 ring-red-300"
                  : status === "low"
                    ? "bg-amber-50/40 ring-amber-300"
                    : "ring-[var(--garden-leaf)]/10",
              )}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--garden-deep)]">
                      {row.name}
                    </p>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        badge.className,
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--garden-ink)]/50">
                    {row.category} · Low at {row.lowAt} {row.unit}
                  </p>
                  <p className="mt-1 text-xs text-[var(--garden-ink)]/55">
                    {usedIn.length
                      ? `Used in: ${usedIn.slice(0, 4).join(", ")}${
                          usedIn.length > 4 ? ` +${usedIn.length - 4}` : ""
                        }`
                      : "Not linked to a dish recipe yet — link in Cost"}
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
