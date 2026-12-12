"use client";

import { useEffect, useRef, useState } from "react";
import { SoftNumberInput } from "@/components/soft-number-input";
import {
  defaultPackCost,
  ownerMenuCategories,
  yearSalesTargetSummary,
} from "@/lib/demo-data";
import type { MenuCategory } from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

const SCENARIO_QTY = [10, 50, 100] as const;

const fieldClass =
  "h-10 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-white px-2 text-sm font-semibold text-[var(--garden-deep)]";

function servingsLabel(yieldLabel: string): string {
  const unit = yieldLabel.trim() || "serving";
  const plural =
    unit.endsWith("s") || unit.endsWith("S") ? unit : `${unit}s`;
  return `${plural} from 1 pack`;
}

/** Owner-only Cost / Targets — editable packs, attach ingredients per dish. */
export function CostTargetsPanel() {
  const {
    state,
    metrics,
    updateCostTargets,
    updateMonthlyOverhead,
    updateIngredientPack,
    updateDishCostRecipe,
    updateMenuItem,
    addMenuItem,
    addIngredientPack,
    removeIngredientPack,
    removeMenuItem,
  } = useOps();
  const [openId, setOpenId] = useState<string | null>("chiya");
  const [newDish, setNewDish] = useState<{
    name: string;
    price: string;
    category: MenuCategory;
  }>({ name: "", price: "", category: "mains" });
  const [newPack, setNewPack] = useState({
    name: "",
    packCost: "",
    yieldQty: "10",
    packLabel: "pack",
    yieldLabel: "portion",
    stockSkuId: "",
  });
  const [packQuery, setPackQuery] = useState("");
  const [dishQuery, setDishQuery] = useState("");
  const [attachFor, setAttachFor] = useState<Record<string, string>>({});
  const [ohSaved, setOhSaved] = useState(false);
  const ohSnapshot = useRef<string | null>(null);
  const ohSavedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Fingerprint amounts only — avoid JSON.stringify on every keystroke.
    const key = state.monthlyOverheads
      .map(
        (o) =>
          `${o.id}:${o.monthlyAmount}:${o.staffCount ?? ""}:${o.payPerStaff ?? ""}`,
      )
      .join("|");
    if (ohSnapshot.current === null) {
      ohSnapshot.current = key;
      return;
    }
    if (ohSnapshot.current === key) return;
    ohSnapshot.current = key;
    setOhSaved(true);
    if (ohSavedTimer.current) clearTimeout(ohSavedTimer.current);
    ohSavedTimer.current = setTimeout(() => setOhSaved(false), 1400);
    return () => {
      if (ohSavedTimer.current) clearTimeout(ohSavedTimer.current);
    };
  }, [state.monthlyOverheads]);

  const target = metrics.monthlyTarget;
  const oh = metrics.overhead;
  const shopName =
    state.costTargets.shopName || "Garden Restaurant · Kathmandu";
  const [historyOpen, setHistoryOpen] = useState(true);
  const [browseKey, setBrowseKey] = useState<string | null>(null);
  const yearSummary = yearSalesTargetSummary(
    state.costTargets,
    target.actual,
    state.dayClose.date,
  );
  const browsed =
    yearSummary.months.find((m) => m.monthKey === browseKey) ??
    yearSummary.months.find((m) => m.isCurrent) ??
    yearSummary.months[0];

  const packQueryTrimmed = packQuery.trim();
  const packQueryLower = packQueryTrimmed.toLowerCase();
  const filteredPacks = packQueryLower
    ? state.ingredientPacks.filter((p) =>
        p.name.toLowerCase().includes(packQueryLower),
      )
    : state.ingredientPacks;

  const dishQueryTrimmed = dishQuery.trim();
  const dishQueryLower = dishQueryTrimmed.toLowerCase();
  const filteredDishes = dishQueryLower
    ? metrics.dishCosts.filter((d) =>
        d.name.toLowerCase().includes(dishQueryLower),
      )
    : metrics.dishCosts;

  function addFoodItem() {
    const name = newDish.name.trim();
    const price = Number(newDish.price);
    if (!name || !Number.isFinite(price) || price < 0) return;
    const id = `dish-${Date.now()}`;
    const packCost = defaultPackCost(price);
    addMenuItem(
      {
        id,
        name,
        description: "Owner-added food",
        price,
        cost: packCost,
        category: newDish.category,
      },
      {
        createPack: true,
        packCost,
        yieldQty: 10,
        yieldLabel: "portion",
      },
    );
    setNewDish({ name: "", price: "", category: newDish.category });
    setOpenId(id);
  }

  function addSharedPack() {
    const name = newPack.name.trim();
    if (!name) return;
    const id = `pack-${Date.now()}`;
    addIngredientPack({
      id,
      name,
      packCost: Number(newPack.packCost) || 0,
      packLabel: newPack.packLabel.trim() || "pack",
      yieldQty: Number(newPack.yieldQty) || 1,
      yieldLabel: newPack.yieldLabel.trim() || "portion",
      ...(newPack.stockSkuId
        ? { stockSkuId: newPack.stockSkuId }
        : {}),
    });
    setNewPack({
      name: "",
      packCost: "",
      yieldQty: "10",
      packLabel: "pack",
      yieldLabel: "portion",
      stockSkuId: "",
    });
  }

  function attachIngredient(menuItemId: string, packId: string) {
    if (!packId) return;
    const recipe = state.dishCostRecipes.find(
      (r) => r.menuItemId === menuItemId,
    );
    const ingredients = recipe?.ingredients ?? [];
    if (ingredients.some((i) => i.packId === packId)) return;
    updateDishCostRecipe(menuItemId, {
      ingredients: [...ingredients, { packId, unitsPerDish: 1 }],
    });
    setAttachFor((prev) => ({ ...prev, [menuItemId]: "" }));
  }

  function removeIngredient(menuItemId: string, packId: string) {
    const recipe = state.dishCostRecipes.find(
      (r) => r.menuItemId === menuItemId,
    );
    if (!recipe) return;
    updateDishCostRecipe(menuItemId, {
      ingredients: recipe.ingredients.filter((i) => i.packId !== packId),
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
          Cost / Targets
        </h2>
        <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
          Shared packs · attach ingredients per dish · NPR ·{" "}
          {target.monthLabel}
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--garden-leaf)]">
          Shop name
        </p>
        <input
          className={cn(fieldClass, "mt-2")}
          value={shopName}
          onChange={(e) => updateCostTargets({ shopName: e.target.value })}
          aria-label="Shop name"
        />
      </section>

      <section className="rounded-2xl bg-[var(--garden-deep)] px-4 py-4 text-white">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-white/60">
              Monthly sales target
            </p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-3xl">
              {formatNpr(target.target)}
            </p>
          </div>
          <p className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            {target.pct}%
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-[var(--garden-gold)] transition-[width]"
            style={{ width: `${target.pct}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-white/55">MTD actual</p>
            <p className="font-semibold">{formatNpr(target.actual)}</p>
          </div>
          <div>
            <p className="text-white/55">Still to earn</p>
            <p className="font-semibold text-[var(--garden-gold)]">
              {formatNpr(target.remaining)}
            </p>
          </div>
        </div>
        <div className="mt-3">
          <SoftNumberInput
            className="min-h-11 w-full rounded-xl border-0 bg-white/10 px-3 text-sm text-white placeholder:text-white/40"
            value={state.costTargets.monthlySalesTarget}
            onCommit={(n) =>
              updateCostTargets({ monthlySalesTarget: Math.max(0, n) })
            }
            aria-label="Monthly sales target NPR"
          />
          <p className="mt-1.5 text-[11px] text-white/50">
            Edits apply live · Dash target % updates as you type
          </p>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 text-left"
          onClick={() => setHistoryOpen((o) => !o)}
          aria-expanded={historyOpen}
        >
          <div>
            <p className="font-semibold text-[var(--garden-deep)]">
              Year sales history
            </p>
            <p className="mt-0.5 text-xs text-[var(--garden-ink)]/50">
              {yearSummary.year} · Asia/Kathmandu · compare months later
            </p>
          </div>
          <span className="text-xs font-semibold text-[var(--garden-leaf)]">
            {historyOpen ? "Hide" : "Show"}
          </span>
        </button>

        {historyOpen ? (
          <div className="mt-3 space-y-3">
            <div className="rounded-xl bg-[var(--garden-fog)]/80 px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--garden-ink)]/45">
                Best month so far
              </p>
              {yearSummary.best ? (
                <p className="mt-0.5 text-sm font-semibold text-[var(--garden-deep)]">
                  {yearSummary.best.label} · {formatNpr(yearSummary.best.actual)}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-[var(--garden-ink)]/55">
                  No closed sales yet this year
                </p>
              )}
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1">
              {yearSummary.months.map((m) => {
                const selected = browsed?.monthKey === m.monthKey;
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => setBrowseKey(m.monthKey)}
                    className={cn(
                      "min-h-9 shrink-0 rounded-lg px-2.5 text-xs font-semibold",
                      selected
                        ? "bg-[var(--garden-deep)] text-white"
                        : m.isCurrent
                          ? "bg-[var(--garden-leaf)]/15 text-[var(--garden-deep)]"
                          : "bg-[var(--garden-fog)] text-[var(--garden-ink)]/70",
                    )}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>

            {browsed ? (
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--garden-ink)]/45">
                    {browsed.label} target
                  </p>
                  <p className="mt-0.5 font-semibold tabular-nums text-[var(--garden-deep)]">
                    {formatNpr(browsed.target)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--garden-ink)]/45">
                    {browsed.isCurrent ? "MTD actual" : "Month actual"}
                  </p>
                  <p className="mt-0.5 font-semibold tabular-nums text-[var(--garden-deep)]">
                    {formatNpr(browsed.actual)}
                  </p>
                </div>
              </div>
            ) : null}

            <ul className="space-y-1.5" aria-label={`${yearSummary.year} sales by month`}>
              {yearSummary.months.map((m) => {
                const width =
                  yearSummary.maxActual > 0 && m.actual > 0
                    ? Math.max(4, (m.actual / yearSummary.maxActual) * 100)
                    : 0;
                return (
                  <li key={m.monthKey}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 text-left"
                      onClick={() => setBrowseKey(m.monthKey)}
                    >
                      <span
                        className={cn(
                          "w-8 shrink-0 text-[11px] font-semibold",
                          m.isCurrent
                            ? "text-[var(--garden-deep)]"
                            : "text-[var(--garden-ink)]/55",
                        )}
                      >
                        {m.shortLabel}
                      </span>
                      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--garden-fog)]">
                        <div
                          className={cn(
                            "h-full rounded-full transition-[width]",
                            m.isCurrent
                              ? "bg-[var(--garden-deep)]"
                              : "bg-[var(--garden-leaf)]/70",
                          )}
                          style={{ width: `${width}%` }}
                        />
                      </div>
                      <span className="w-[4.5rem] shrink-0 text-right text-[11px] font-semibold tabular-nums text-[var(--garden-deep)]">
                        {formatNpr(m.actual)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="text-[11px] text-[var(--garden-ink)]/45">
              Prior months keep their target + actual when the month rolls.
            </p>
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-semibold text-[var(--garden-deep)]">
            Monthly overhead
          </p>
          <p
            className={cn(
              "text-[11px] font-medium transition-opacity",
              ohSaved
                ? "text-[var(--garden-leaf)] opacity-100"
                : "opacity-0",
            )}
            aria-live="polite"
          >
            Saved
          </p>
        </div>
        <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
          Auto-saves on this phone · live on Dash (today expenses, profit,
          payables) · {formatNpr(oh.monthly)} / mo · ~{formatNpr(oh.daily)} /
          day · ~{formatNpr(oh.perUnit)} / dish
        </p>
        <p className="mt-2 rounded-xl bg-[var(--garden-fog)]/80 px-3 py-2 text-xs text-[var(--garden-ink)]/60">
          Est.{" "}
          <span className="font-semibold text-[var(--garden-deep)]">
            {oh.volume.toLocaleString("en-NP")}
          </span>{" "}
          dishes / mo {oh.volumeSource}. Overhead share = monthly overhead ÷
          that volume (never from a typed volume of 1).
        </p>
        <ul className="mt-3 space-y-3">
          {state.monthlyOverheads.map((row) => {
            if (row.kind === "salary") {
              const count = row.staffCount ?? 0;
              const pay = row.payPerStaff ?? 0;
              return (
                <li key={row.id} className="space-y-2">
                  <p className="text-sm font-medium text-[var(--garden-deep)]">
                    Salaries · {count} staff
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="text-[11px] text-[var(--garden-ink)]/50">
                      Staff count
                      <SoftNumberInput
                        className={cn(fieldClass, "mt-1")}
                        value={count}
                        onCommit={(n) =>
                          updateMonthlyOverhead(row.id, {
                            staffCount: Math.max(0, Math.round(n)),
                          })
                        }
                      />
                    </label>
                    <label className="text-[11px] text-[var(--garden-ink)]/50">
                      Pay / staff
                      <SoftNumberInput
                        className={cn(fieldClass, "mt-1")}
                        value={pay}
                        onCommit={(n) =>
                          updateMonthlyOverhead(row.id, {
                            payPerStaff: Math.max(0, n),
                          })
                        }
                      />
                    </label>
                  </div>
                  <p className="text-right text-sm font-semibold tabular-nums">
                    = {formatNpr(count * pay)} / mo
                  </p>
                </li>
              );
            }
            const rentLabel =
              row.kind === "rent" ? `Shop rent · ${shopName}` : row.label;
            return (
              <li
                key={row.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="min-w-0 truncate">{rentLabel}</span>
                <SoftNumberInput
                  className="h-10 w-24 rounded-xl border border-[var(--garden-leaf)]/15 px-2 text-right text-sm font-semibold"
                  value={row.monthlyAmount}
                  onCommit={(n) =>
                    updateMonthlyOverhead(row.id, {
                      monthlyAmount: Math.max(0, n),
                    })
                  }
                  aria-label={`${rentLabel} monthly NPR`}
                />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="font-semibold text-[var(--garden-deep)]">
          Ingredient packs
        </p>
        <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
          Shared list — link each pack to Stock; kitchen deducts on
          prepare/serve
        </p>
        <div className="relative mt-3">
          <input
            className={cn(
              fieldClass,
              "h-12 border-[var(--garden-leaf)]/20 bg-[var(--garden-fog)]/40 pr-10",
            )}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Find pack (e.g. Milk, Chiya)…"
            value={packQuery}
            onChange={(e) => setPackQuery(e.target.value)}
            aria-label="Search ingredient packs"
          />
          {packQueryTrimmed.length > 0 && (
            <button
              type="button"
              onClick={() => setPackQuery("")}
              className="absolute right-2 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-lg text-[var(--garden-ink)]/45"
              aria-label="Clear pack search"
            >
              ×
            </button>
          )}
        </div>
        <ul className="mt-3 space-y-3">
          {filteredPacks.length === 0 ? (
            <li className="rounded-xl bg-[var(--garden-fog)]/60 px-3 py-4 text-center text-sm text-[var(--garden-ink)]/45">
              {packQueryTrimmed
                ? `No pack matches “${packQueryTrimmed}”`
                : "No ingredient packs yet"}
            </li>
          ) : (
            filteredPacks.map((pack) => {
            const unit =
              pack.yieldQty > 0
                ? +(pack.packCost / pack.yieldQty).toFixed(2)
                : 0;
            return (
              <li
                key={pack.id}
                className="rounded-xl bg-[var(--garden-fog)]/60 p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    className={cn(fieldClass, "flex-1 bg-white")}
                    value={pack.name}
                    onChange={(e) =>
                      updateIngredientPack(pack.id, { name: e.target.value })
                    }
                    aria-label={`${pack.name} name`}
                  />
                  <button
                    type="button"
                    className="shrink-0 text-xs font-semibold text-red-800"
                    onClick={() => {
                      if (
                        typeof window !== "undefined" &&
                        !window.confirm(
                          `Delete pack “${pack.name}”? Removes it from any dishes too.`,
                        )
                      ) {
                        return;
                      }
                      removeIngredientPack(pack.id);
                    }}
                  >
                    Delete
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <label className="text-[10px] text-[var(--garden-ink)]/45">
                    NPR / {pack.packLabel}
                    <SoftNumberInput
                      className={cn(fieldClass, "mt-1")}
                      value={pack.packCost}
                      onCommit={(n) =>
                        updateIngredientPack(pack.id, {
                          packCost: Math.max(0, n),
                        })
                      }
                    />
                  </label>
                  <label className="text-[10px] text-[var(--garden-ink)]/45">
                    {servingsLabel(pack.yieldLabel)}
                    <SoftNumberInput
                      className={cn(fieldClass, "mt-1")}
                      value={pack.yieldQty}
                      onCommit={(n) =>
                        updateIngredientPack(pack.id, {
                          yieldQty: Math.max(0, n),
                        })
                      }
                    />
                  </label>
                  <label className="text-[10px] text-[var(--garden-ink)]/45">
                    Unit
                    <input
                      className={cn(fieldClass, "mt-1")}
                      value={pack.yieldLabel}
                      onChange={(e) =>
                        updateIngredientPack(pack.id, {
                          yieldLabel: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
                  <label className="mt-2 block text-[10px] text-[var(--garden-ink)]/45">
                  Stock item (kitchen deduct)
                  <select
                    className={cn(fieldClass, "mt-1")}
                    value={pack.stockSkuId ?? ""}
                    onChange={(e) =>
                      updateIngredientPack(pack.id, {
                        stockSkuId: e.target.value,
                      })
                    }
                    aria-label={`${pack.name} stock link`}
                  >
                    <option value="">Not linked</option>
                    {state.stock.map((sku) => (
                      <option key={sku.id} value={sku.id}>
                        {sku.name} ({sku.unit})
                      </option>
                    ))}
                  </select>
                </label>
                <p className="mt-2 text-right text-sm font-semibold tabular-nums text-[var(--garden-deep)]">
                  {formatNpr(unit)} / {pack.yieldLabel}
                </p>
              </li>
            );
          })
          )}
        </ul>
        <div className="mt-4 space-y-2 border-t border-[var(--garden-leaf)]/10 pt-3">
          <p className="text-xs font-semibold text-[var(--garden-deep)]">
            Add pack to shared list
          </p>
          <input
            className={fieldClass}
            placeholder="Pack name (e.g. Milk)"
            value={newPack.name}
            onChange={(e) =>
              setNewPack((p) => ({ ...p, name: e.target.value }))
            }
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              className={fieldClass}
              inputMode="decimal"
              placeholder="Pack NPR"
              value={newPack.packCost}
              onChange={(e) =>
                setNewPack((p) => ({ ...p, packCost: e.target.value }))
              }
            />
            <input
              className={fieldClass}
              inputMode="decimal"
              placeholder="Servings from 1 pack"
              value={newPack.yieldQty}
              onChange={(e) =>
                setNewPack((p) => ({ ...p, yieldQty: e.target.value }))
              }
            />
          </div>
          <select
            className={fieldClass}
            value={newPack.stockSkuId}
            onChange={(e) =>
              setNewPack((p) => ({ ...p, stockSkuId: e.target.value }))
            }
            aria-label="Link new pack to stock"
          >
            <option value="">Stock link (optional)</option>
            {state.stock.map((sku) => (
              <option key={sku.id} value={sku.id}>
                {sku.name} ({sku.unit})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addSharedPack}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold"
          >
            Add pack
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="font-semibold text-[var(--garden-deep)]">
          Add food item
        </p>
        <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
          Same as Food tab — seeds a Cost pack; link stock SKU on the pack
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <input
            className={cn(fieldClass, "col-span-2")}
            placeholder="Food name"
            value={newDish.name}
            onChange={(e) =>
              setNewDish((d) => ({ ...d, name: e.target.value }))
            }
          />
          <input
            className={cn(fieldClass, "col-span-2")}
            inputMode="decimal"
            placeholder="Sell NPR"
            value={newDish.price}
            onChange={(e) =>
              setNewDish((d) => ({ ...d, price: e.target.value }))
            }
          />
          <div className="col-span-2 flex flex-wrap gap-1.5">
            {ownerMenuCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setNewDish((d) => ({ ...d, category: c.id }))
                }
                className={cn(
                  "rounded-xl px-3 py-2 text-xs font-semibold",
                  newDish.category === c.id
                    ? "bg-[var(--garden-deep)] text-white"
                    : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={addFoodItem}
          className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
        >
          Add food
        </button>
      </section>

      <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--garden-leaf)]">
        Per dish · tap to expand
      </p>

      <div className="relative">
        <input
          className={cn(
            fieldClass,
            "h-12 border-[var(--garden-leaf)]/20 bg-[var(--garden-fog)]/40 pr-10",
          )}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Find dish (e.g. Americano, Chiya)…"
          value={dishQuery}
          onChange={(e) => setDishQuery(e.target.value)}
          aria-label="Search dishes"
        />
        {dishQueryTrimmed.length > 0 && (
          <button
            type="button"
            onClick={() => setDishQuery("")}
            className="absolute right-2 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-lg text-[var(--garden-ink)]/45"
            aria-label="Clear dish search"
          >
            ×
          </button>
        )}
      </div>

      {filteredDishes.length === 0 ? (
        <p className="rounded-2xl bg-white px-3 py-4 text-center text-sm text-[var(--garden-ink)]/45 ring-1 ring-[var(--garden-leaf)]/10">
          {dishQueryTrimmed
            ? `No dish matches “${dishQueryTrimmed}”`
            : "No dishes yet"}
        </p>
      ) : (
        filteredDishes.map((dish) => {
        const open = openId === dish.menuItemId;
        const recipe = state.dishCostRecipes.find(
          (r) => r.menuItemId === dish.menuItemId,
        );
        const attachedIds = new Set(
          recipe?.ingredients.map((i) => i.packId) ?? [],
        );
        const availablePacks = state.ingredientPacks.filter(
          (p) => !attachedIds.has(p.id),
        );
        const profitLabel =
          dish.lines[0]?.yieldLabel === "cup" ? "Profit / cup" : "Profit / unit";

        return (
          <article
            key={dish.menuItemId}
            className={cn(
              "rounded-2xl bg-white ring-1",
              dish.menuItemId === "chiya"
                ? "ring-emerald-200"
                : "ring-[var(--garden-leaf)]/10",
            )}
          >
            <button
              type="button"
              className="w-full px-4 py-4 text-left"
              onClick={() => setOpenId(open ? null : dish.menuItemId)}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--garden-leaf)]">
                  {open ? "Tap to close" : "Tap for detail"}
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-xl text-[var(--garden-deep)]">
                  {dish.name}
                </p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <MiniStat label="Sell" value={formatNpr(dish.sellPrice)} />
                <MiniStat
                  label="Ingredients"
                  value={formatNpr(dish.ingredientCost)}
                />
                <MiniStat label="True cost" value={formatNpr(dish.trueCost)} />
                <MiniStat
                  label={profitLabel}
                  value={formatNpr(dish.profitPerUnit)}
                  strong
                />
              </div>
            </button>

            {open ? (
              <div className="space-y-3 border-t border-[var(--garden-leaf)]/10 px-4 pb-4 pt-3">
                <label className="block text-[11px] text-[var(--garden-ink)]/50">
                  Sell price (NPR)
                  <SoftNumberInput
                    className={cn(fieldClass, "mt-1")}
                    value={dish.sellPrice}
                    onCommit={(n) =>
                      updateMenuItem(dish.menuItemId, {
                        price: Math.max(0, n),
                      })
                    }
                  />
                </label>

                <p className="text-xs font-semibold text-[var(--garden-deep)]">
                  Attached ingredients
                </p>
                {dish.lines.length === 0 ? (
                  <p className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-4 text-center text-sm text-[var(--garden-ink)]/50">
                    No ingredients yet — add from the shared pack list
                  </p>
                ) : (
                  dish.lines.map((line) => (
                    <div
                      key={`${dish.menuItemId}-${line.packId}`}
                      className="rounded-xl bg-[var(--garden-fog)]/70 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--garden-deep)]">
                          {line.packName}
                        </p>
                        <button
                          type="button"
                          className="text-xs font-semibold text-red-800"
                          onClick={() =>
                            removeIngredient(dish.menuItemId, line.packId)
                          }
                        >
                          Remove
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <label className="text-[10px] text-[var(--garden-ink)]/45">
                          Pack NPR
                          <SoftNumberInput
                            className={cn(fieldClass, "mt-1")}
                            value={line.packCost}
                            onCommit={(n) =>
                              updateIngredientPack(line.packId, {
                                packCost: Math.max(0, n),
                              })
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[var(--garden-ink)]/45">
                          {servingsLabel(line.yieldLabel)}
                          <SoftNumberInput
                            className={cn(fieldClass, "mt-1")}
                            value={line.yieldQty}
                            onCommit={(n) =>
                              updateIngredientPack(line.packId, {
                                yieldQty: Math.max(0, n),
                              })
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[var(--garden-ink)]/45">
                          Use / dish
                          <SoftNumberInput
                            className={cn(fieldClass, "mt-1")}
                            value={line.unitsPerDish}
                            onCommit={(n) => {
                              const ingredients = recipe?.ingredients ?? [];
                              updateDishCostRecipe(dish.menuItemId, {
                                ingredients: ingredients.map((ing) =>
                                  ing.packId === line.packId
                                    ? {
                                        ...ing,
                                        unitsPerDish: Math.max(0, n),
                                      }
                                    : ing,
                                ),
                              });
                            }}
                          />
                        </label>
                      </div>
                      <p className="mt-2 text-right text-xs font-semibold">
                        Line cost {formatNpr(line.cost)}
                      </p>
                    </div>
                  ))
                )}

                <div className="flex gap-2">
                  <select
                    className={cn(fieldClass, "flex-1")}
                    value={attachFor[dish.menuItemId] ?? ""}
                    onChange={(e) =>
                      setAttachFor((prev) => ({
                        ...prev,
                        [dish.menuItemId]: e.target.value,
                      }))
                    }
                  >
                    <option value="">Pick pack…</option>
                    {availablePacks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="min-h-10 shrink-0 rounded-xl bg-[var(--garden-deep)] px-3 text-sm font-semibold text-white"
                    onClick={() =>
                      attachIngredient(
                        dish.menuItemId,
                        attachFor[dish.menuItemId] ?? "",
                      )
                    }
                  >
                    Add ingredient
                  </button>
                </div>

                <div className="space-y-2 rounded-xl bg-[var(--garden-fog)]/70 px-3 py-3 text-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--garden-leaf)]">
                    True cost breakdown
                  </p>
                  <CostRow
                    label="Ingredient cost"
                    value={formatNpr(dish.ingredientCost)}
                  />
                  <CostRow
                    label="Overhead share"
                    value={`+ ${formatNpr(dish.overheadShare)}`}
                  />
                  <div className="border-t border-[var(--garden-leaf)]/15 pt-1">
                    <CostRow
                      label="True cost"
                      value={formatNpr(dish.trueCost)}
                      strong
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--garden-ink)]/55">
                    How calculated: ingredients from attached packs (pack NPR ÷
                    servings × use/dish). Overhead share = monthly overhead (
                    {formatNpr(oh.monthly)}) ÷ est.{" "}
                    {oh.volume.toLocaleString("en-NP")} dishes/mo. True cost =
                    ingredients + overhead share. Profit = sell − true cost.
                  </p>
                  <CostRow
                    label="Profit / unit"
                    value={formatNpr(dish.profitPerUnit)}
                    strong
                  />
                </div>
                <p className="text-xs text-[var(--garden-ink)]/55">
                  Break-even vs full monthly overhead:{" "}
                  <span className="font-semibold text-[var(--garden-deep)]">
                    {dish.breakEvenUnits.toLocaleString("en-NP")} units
                  </span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {SCENARIO_QTY.map((qty) => (
                    <div
                      key={qty}
                      className="rounded-xl bg-[var(--garden-fog)] px-2 py-2 text-center"
                    >
                      <p className="text-[10px] uppercase tracking-wide text-[var(--garden-ink)]/45">
                        {qty} sold
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[var(--garden-deep)]">
                        {formatNpr(dish.cashIfSold(qty))}
                      </p>
                      <p className="text-[10px] text-emerald-800">
                        +{formatNpr(dish.profitIfSold(qty))}
                      </p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm(`Delete ${dish.name}?`)
                    ) {
                      return;
                    }
                    removeMenuItem(dish.menuItemId);
                    setOpenId(null);
                  }}
                  className="w-full py-2 text-center text-sm font-semibold text-red-800"
                >
                  Delete dish
                </button>
              </div>
            ) : null}
          </article>
        );
      })
      )}
    </div>
  );
}

function MiniStat({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[var(--garden-fog)]/80 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-[var(--garden-ink)]/45">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 tabular-nums",
          strong
            ? "font-semibold text-[var(--garden-deep)]"
            : "font-medium text-[var(--garden-deep)]",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function CostRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-2",
        strong && "pt-0.5 font-semibold text-[var(--garden-deep)]",
      )}
    >
      <span className={strong ? undefined : "text-[var(--garden-ink)]/60"}>
        {label}
      </span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
