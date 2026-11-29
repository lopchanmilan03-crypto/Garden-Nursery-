"use client";

import { useState } from "react";
import type { MenuCategory, MenuItem } from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

const CATEGORIES: { id: MenuCategory; label: string }[] = [
  { id: "mains", label: "Mains" },
  { id: "sides", label: "Sides" },
  { id: "coffee", label: "Coffee" },
  { id: "coffee-alt", label: "Alternatives" },
  { id: "milkshake", label: "Milkshake" },
  { id: "iced-tea", label: "Iced Tea" },
  { id: "drinks", label: "Filter & chiya" },
  { id: "sweets", label: "Sweets" },
];

const fieldClass =
  "h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-white px-3 text-sm font-semibold text-[var(--garden-deep)]";

/** Owner Food tab — add/delete dishes on the shared menu (staff / cashier / cost). */
export function FoodMenuPanel() {
  const { state, addMenuItem, removeMenuItem, updateMenuItem } = useOps();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<MenuCategory>("mains");
  const [filter, setFilter] = useState<MenuCategory | "all">("all");

  const items = state.menuItems.filter(
    (m) => filter === "all" || m.category === filter,
  );

  function addDish() {
    const trimmed = name.trim();
    const n = Number(price);
    if (!trimmed || !Number.isFinite(n) || n < 0) return;
    const id = `dish-${Date.now()}`;
    const item: MenuItem = {
      id,
      name: trimmed,
      description: "Owner-added dish",
      price: n,
      category,
    };
    addMenuItem(item, { createPack: false });
    setName("");
    setPrice("");
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
          Food
        </h2>
        <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
          Shared menu for Staff, Cashier, Kitchen &amp; Cost · add or delete
          dishes
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="font-semibold text-[var(--garden-deep)]">Add dish</p>
        <div className="mt-3 space-y-2">
          <input
            className={fieldClass}
            placeholder="Dish name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Dish name"
          />
          <input
            className={fieldClass}
            inputMode="decimal"
            placeholder="Sell price NPR"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-label="Sell price NPR"
          />
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs font-semibold",
                  category === c.id
                    ? "bg-[var(--garden-deep)] text-white"
                    : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={addDish}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
          >
            Add to menu
          </button>
        </div>
      </section>

      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "shrink-0 rounded-xl px-3 py-2 text-xs font-semibold",
            filter === "all"
              ? "bg-[var(--garden-deep)] text-white"
              : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
          )}
        >
          All · {state.menuItems.length}
        </button>
        {CATEGORIES.map((c) => {
          const count = state.menuItems.filter(
            (m) => m.category === c.id,
          ).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setFilter(c.id)}
              className={cn(
                "shrink-0 rounded-xl px-3 py-2 text-xs font-semibold",
                filter === c.id
                  ? "bg-[var(--garden-deep)] text-white"
                  : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
              )}
            >
              {c.label} · {count}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <p className="rounded-2xl bg-[var(--garden-fog)]/70 px-4 py-6 text-center text-sm text-[var(--garden-ink)]/50">
          No dishes in this category
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--garden-deep)]">
                    {item.name}
                  </p>
                  <p className="text-[11px] uppercase tracking-wide text-[var(--garden-ink)]/45">
                    {item.category}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm(`Delete ${item.name} from the menu?`)
                    ) {
                      return;
                    }
                    removeMenuItem(item.id);
                  }}
                  className="shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-red-800"
                >
                  Delete
                </button>
              </div>
              <label className="mt-3 block text-[11px] text-[var(--garden-ink)]/50">
                Sell NPR
                <input
                  className={cn(fieldClass, "mt-1")}
                  inputMode="decimal"
                  defaultValue={String(item.price)}
                  key={`${item.id}-${item.price}`}
                  onBlur={(e) => {
                    const n = Number(e.target.value);
                    if (!Number.isFinite(n) || n < 0) {
                      e.target.value = String(item.price);
                      return;
                    }
                    if (n !== item.price) updateMenuItem(item.id, { price: n });
                  }}
                  aria-label={`${item.name} price`}
                />
              </label>
              <p className="mt-1.5 text-xs text-[var(--garden-ink)]/45">
                Live sell · {formatNpr(item.price)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
