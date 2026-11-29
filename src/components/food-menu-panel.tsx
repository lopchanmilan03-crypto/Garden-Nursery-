"use client";

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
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

const SUGGESTION_LIMIT = 8;

function matchesQuery(name: string, q: string) {
  return name.toLowerCase().includes(q);
}

/** Owner Food tab — add/delete dishes on the shared menu (staff / cashier / cost). */
export function FoodMenuPanel() {
  const { state, addMenuItem, removeMenuItem, updateMenuItem } = useOps();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<MenuCategory>("mains");
  const [filter, setFilter] = useState<MenuCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);

  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearMatchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const items = state.menuItems.filter(
    (m) => filter === "all" || m.category === filter,
  );

  const trimmedQuery = query.trim();
  const suggestions = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (q.length < 1) return [] as MenuItem[];
    return state.menuItems
      .filter((m) => matchesQuery(m.name, q))
      .slice(0, SUGGESTION_LIMIT);
  }, [trimmedQuery, state.menuItems]);

  const scrollToItem = useEffectEvent((id: string) => {
    const el = itemRefs.current.get(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const flashHighlight = useEffectEvent((id: string) => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    setHighlightId(id);
    highlightTimer.current = setTimeout(() => {
      setHighlightId(null);
      highlightTimer.current = null;
    }, 1600);
  });

  const focusMenuItem = useEffectEvent((item: MenuItem, fillQuery: boolean) => {
    if (filter !== "all" && filter !== item.category) {
      setFilter(item.category);
    }
    if (fillQuery) setQuery(item.name);
    setSuggestOpen(false);
    setPendingFocusId(item.id);
    flashHighlight(item.id);
  });

  // After category switch (or same filter), scroll once the row is mounted.
  useEffect(() => {
    if (!pendingFocusId) return;
    const visible =
      filter === "all" ||
      state.menuItems.find((m) => m.id === pendingFocusId)?.category === filter;
    if (!visible) return;
    const id = pendingFocusId;
    const frame = requestAnimationFrame(() => {
      scrollToItem(id);
      setPendingFocusId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingFocusId, filter, state.menuItems, scrollToItem]);

  // Clear match while typing: unique remaining hit (or exact name).
  useEffect(() => {
    if (clearMatchTimer.current) clearTimeout(clearMatchTimer.current);
    const q = trimmedQuery.toLowerCase();
    if (q.length < 2 || !suggestOpen) return;

    const exact = state.menuItems.find((m) => m.name.toLowerCase() === q);
    const clearHit =
      exact ??
      (suggestions.length === 1 && matchesQuery(suggestions[0].name, q)
        ? suggestions[0]
        : null);

    if (!clearHit) return;

    clearMatchTimer.current = setTimeout(() => {
      focusMenuItem(clearHit, false);
    }, 320);

    return () => {
      if (clearMatchTimer.current) clearTimeout(clearMatchTimer.current);
    };
  }, [
    trimmedQuery,
    suggestions,
    suggestOpen,
    state.menuItems,
    focusMenuItem,
  ]);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (!searchWrapRef.current?.contains(e.target as Node)) {
        setSuggestOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimer.current) clearTimeout(highlightTimer.current);
      if (clearMatchTimer.current) clearTimeout(clearMatchTimer.current);
    };
  }, []);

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

  function onSearchChange(value: string) {
    setQuery(value);
    setSuggestOpen(value.trim().length > 0);
  }

  function pickSuggestion(item: MenuItem) {
    focusMenuItem(item, true);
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

      <div ref={searchWrapRef} className="relative space-y-2">
        <label className="block">
          <span className="sr-only">Search menu</span>
          <input
            className={cn(
              fieldClass,
              "h-12 border-[var(--garden-leaf)]/20 bg-[var(--garden-fog)]/40 pr-10",
            )}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Find dish or drink…"
            value={query}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => {
              if (trimmedQuery.length > 0) setSuggestOpen(true);
            }}
            aria-label="Search menu items"
            aria-expanded={suggestOpen && suggestions.length > 0}
            aria-controls="food-menu-suggestions"
            role="combobox"
            aria-autocomplete="list"
          />
        </label>
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSuggestOpen(false);
            }}
            className="absolute right-2 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-lg text-[var(--garden-ink)]/45"
            aria-label="Clear search"
          >
            ×
          </button>
        )}
        {suggestOpen && trimmedQuery.length > 0 && (
          <ul
            id="food-menu-suggestions"
            role="listbox"
            className="absolute left-0 right-0 top-[calc(100%-0.25rem)] z-30 max-h-56 overflow-y-auto rounded-2xl bg-white py-1 shadow-lg ring-1 ring-[var(--garden-leaf)]/15"
          >
            {suggestions.length === 0 ? (
              <li className="px-3 py-3 text-sm text-[var(--garden-ink)]/45">
                No match for “{trimmedQuery}”
              </li>
            ) : (
              suggestions.map((item) => (
                <li key={item.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => pickSuggestion(item)}
                    className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm"
                  >
                    <span className="min-w-0 truncate font-semibold text-[var(--garden-deep)]">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-[11px] uppercase tracking-wide text-[var(--garden-ink)]/40">
                      {CATEGORIES.find((c) => c.id === item.category)?.label ??
                        item.category}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>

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
              ref={(el) => {
                if (el) itemRefs.current.set(item.id, el);
                else itemRefs.current.delete(item.id);
              }}
              data-menu-id={item.id}
              className={cn(
                "rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10 transition-[box-shadow,background-color] duration-300",
                highlightId === item.id &&
                  "bg-[var(--garden-fog)] ring-2 ring-[var(--garden-deep)] ring-offset-2 ring-offset-[var(--garden-paper)]",
              )}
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
