"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  defaultPackCost,
  ownerMenuCategories,
  type MenuCategory,
  type MenuItem,
} from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

const CATEGORIES = ownerMenuCategories;

const fieldClass =
  "h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-white px-3 text-sm font-semibold text-[var(--garden-deep)]";

const SUGGESTION_LIMIT = 8;
const CATEGORY_IDS = new Set<MenuCategory>(CATEGORIES.map((c) => c.id));

function matchesQuery(name: string, q: string) {
  return name.toLowerCase().includes(q);
}

function categoryLabel(id: MenuCategory) {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

function asMenuCategory(value: string): MenuCategory | null {
  return CATEGORY_IDS.has(value as MenuCategory)
    ? (value as MenuCategory)
    : null;
}

/** Owner Food tab — add/edit/delete dishes on the shared menu (staff / cashier / cost). */
export function FoodMenuPanel() {
  const {
    state,
    addMenuItem,
    removeMenuItem,
    updateMenuItem,
    updateIngredientPack,
  } = useOps();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<MenuCategory>("mains");
  const [filter, setFilter] = useState<MenuCategory | "all">("all");
  const [formOpen, setFormOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const addFormRef = useRef<HTMLElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exactMatchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAutoFocused = useRef<string | null>(null);
  const menuItemsRef = useRef(state.menuItems);
  const suggestOpenRef = useRef(suggestOpen);

  useEffect(() => {
    menuItemsRef.current = state.menuItems;
  }, [state.menuItems]);

  useEffect(() => {
    suggestOpenRef.current = suggestOpen;
  }, [suggestOpen]);

  const addCategory = filter === "all" ? category : filter;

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

  const listOpen = suggestOpen && trimmedQuery.length > 0;

  function flashHighlight(id: string) {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    setHighlightId(id);
    highlightTimer.current = setTimeout(() => {
      setHighlightId(null);
      highlightTimer.current = null;
    }, 1600);
  }

  function focusMenuItem(item: MenuItem, fillQuery: boolean) {
    setFilter((current) =>
      current !== "all" && current !== item.category ? item.category : current,
    );
    if (fillQuery) setQuery(item.name);
    setSuggestOpen(false);
    setActiveIndex(0);
    lastAutoFocused.current = item.id;
    flashHighlight(item.id);
    setPendingFocusId(item.id);
  }

  // Scroll to pending item after list/filter paints (DOM sync only).
  useEffect(() => {
    if (!pendingFocusId) return;
    const target = state.menuItems.find((m) => m.id === pendingFocusId);
    if (!target) return;
    const visible = filter === "all" || target.category === filter;
    if (!visible) return;

    const id = pendingFocusId;
    let cancelled = false;
    let attempts = 0;
    const run = () => {
      if (cancelled) return;
      const el = itemRefs.current.get(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setPendingFocusId(null);
        return;
      }
      attempts += 1;
      if (attempts > 12) {
        setPendingFocusId(null);
        return;
      }
      requestAnimationFrame(run);
    };
    const frame = requestAnimationFrame(() => requestAnimationFrame(run));
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [pendingFocusId, filter, state.menuItems]);

  // Exact name match while typing → jump once.
  useEffect(() => {
    if (exactMatchTimer.current) clearTimeout(exactMatchTimer.current);
    const q = trimmedQuery.toLowerCase();
    if (q.length < 2) return;

    exactMatchTimer.current = setTimeout(() => {
      if (!suggestOpenRef.current) return;
      const exact = menuItemsRef.current.find(
        (m) => m.name.toLowerCase() === q,
      );
      if (!exact || lastAutoFocused.current === exact.id) return;
      focusMenuItem(exact, false);
    }, 280);

    return () => {
      if (exactMatchTimer.current) clearTimeout(exactMatchTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jump on exact query only
  }, [trimmedQuery]);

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
      if (exactMatchTimer.current) clearTimeout(exactMatchTimer.current);
    };
  }, []);

  function selectFilter(next: MenuCategory | "all") {
    setFilter(next);
    if (next !== "all") setCategory(next);
  }

  function openAddForm() {
    setFormOpen(true);
    requestAnimationFrame(() => {
      addFormRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const input = addFormRef.current?.querySelector("input");
      if (input instanceof HTMLInputElement) input.focus();
    });
  }

  function addFood() {
    const trimmed = name.trim();
    const n = Number(price);
    if (!trimmed || !Number.isFinite(n) || n < 0) return;
    const id = `dish-${Date.now()}`;
    const item: MenuItem = {
      id,
      name: trimmed,
      description: "Owner-added food",
      price: n,
      cost: defaultPackCost(n),
      category: addCategory,
    };
    // Seed a Cost pack + attach it so Owner can link stockSkuId later (GR-72).
    addMenuItem(item, {
      createPack: true,
      packCost: defaultPackCost(n),
      yieldQty: 10,
      yieldLabel: "portion",
    });
    setName("");
    setPrice("");
    setJustAddedId(id);
    flashHighlight(id);
    setPendingFocusId(id);
    window.setTimeout(() => {
      setJustAddedId((current) => (current === id ? null : current));
    }, 5000);
  }

  function onSearchChange(value: string) {
    lastAutoFocused.current = null;
    setQuery(value);
    setActiveIndex(0);
    setSuggestOpen(value.trim().length > 0);
  }

  function pickSuggestion(item: MenuItem) {
    focusMenuItem(item, true);
  }

  function onSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!listOpen) {
      if (e.key === "Escape" && query) {
        e.preventDefault();
        setQuery("");
        setSuggestOpen(false);
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setActiveIndex((i) => (i + 1) % suggestions.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (suggestions.length === 0) return;
      setActiveIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const hit =
        suggestions[activeIndex] ??
        (suggestions.length === 1 ? suggestions[0] : null);
      if (hit) pickSuggestion(hit);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setSuggestOpen(false);
    }
  }

  const activeOptionId =
    listOpen && suggestions[activeIndex]
      ? `food-suggest-${suggestions[activeIndex].id}`
      : undefined;

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
          Food
        </h2>
        <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
          Shared menu for Staff, Cashier &amp; Kitchen · add food into a
          category chip, then link packs in Cost
        </p>
      </div>

      <div ref={searchWrapRef} className="relative space-y-2">
        <label className="block">
          <span className="sr-only">Search menu</span>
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
            placeholder="Find dish or drink…"
            value={query}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => {
              if (trimmedQuery.length > 0) setSuggestOpen(true);
            }}
            onKeyDown={onSearchKeyDown}
            aria-label="Search menu items"
            aria-expanded={listOpen}
            aria-controls="food-menu-suggestions"
            aria-haspopup="listbox"
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            role="combobox"
          />
        </label>
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => {
              lastAutoFocused.current = null;
              setQuery("");
              setActiveIndex(0);
              setSuggestOpen(false);
            }}
            className="absolute right-2 top-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-lg text-[var(--garden-ink)]/45"
            aria-label="Clear search"
          >
            ×
          </button>
        )}
        {listOpen && (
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
              suggestions.map((item, index) => (
                <li
                  key={item.id}
                  id={`food-suggest-${item.id}`}
                  role="option"
                  aria-selected={index === activeIndex}
                >
                  <button
                    type="button"
                    onClick={() => pickSuggestion(item)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm",
                      index === activeIndex && "bg-[var(--garden-fog)]",
                    )}
                  >
                    <span className="min-w-0 truncate font-semibold text-[var(--garden-deep)]">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-[11px] uppercase tracking-wide text-[var(--garden-ink)]/40">
                      {categoryLabel(item.category)}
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
          onClick={() => selectFilter("all")}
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
              onClick={() => selectFilter(c.id)}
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

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-[var(--garden-ink)]/55">
          {filter === "all"
            ? "Pick a category chip, then add food"
            : `Adding into ${categoryLabel(filter)}`}
        </p>
        {!formOpen && (
          <button
            type="button"
            onClick={openAddForm}
            className="shrink-0 rounded-xl bg-[var(--garden-deep)] px-3 py-2 text-xs font-semibold text-white"
          >
            Add food
          </button>
        )}
      </div>

      {formOpen && (
        <section
          ref={addFormRef}
          className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--garden-deep)]">Add food</p>
              <p className="mt-0.5 text-xs text-[var(--garden-ink)]/50">
                Goes on Staff order board · Cost pack starts ready to link
                stock
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="shrink-0 rounded-xl px-2 py-1 text-xs font-semibold text-[var(--garden-ink)]/45"
              aria-label="Hide add food form"
            >
              Hide
            </button>
          </div>
          <div className="mt-3 space-y-2">
            <input
              className={fieldClass}
              placeholder="Food name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Food name"
            />
            <input
              className={fieldClass}
              inputMode="decimal"
              placeholder="Sell price NPR"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              aria-label="Sell price NPR"
            />
            {filter === "all" ? (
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
            ) : (
              <p className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2 text-xs font-semibold text-[var(--garden-deep)]">
                Category · {categoryLabel(filter)}
              </p>
            )}
            <button
              type="button"
              onClick={addFood}
              className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
            >
              Add food to {categoryLabel(addCategory)}
            </button>
          </div>
        </section>
      )}

      {justAddedId && (
        <p className="rounded-2xl bg-[var(--garden-fog)]/80 px-4 py-3 text-sm text-[var(--garden-deep)]">
          Added. Link ingredients under{" "}
          <span className="font-semibold">Cost</span> when you are ready
          (stock deduct follows the pack).
        </p>
      )}

      {items.length === 0 ? (
        <p className="rounded-2xl bg-[var(--garden-fog)]/70 px-4 py-6 text-center text-sm text-[var(--garden-ink)]/50">
          No food in this category yet — use Add food above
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
                <div className="min-w-0 flex-1 space-y-2">
                  <label className="block text-[11px] text-[var(--garden-ink)]/50">
                    Name
                    <input
                      className={cn(fieldClass, "mt-1")}
                      defaultValue={item.name}
                      key={`${item.id}-name-${item.name}`}
                      onBlur={(e) => {
                        const next = e.target.value.trim();
                        if (!next) {
                          e.target.value = item.name;
                          return;
                        }
                        if (next === item.name) return;
                        updateMenuItem(item.id, { name: next });
                        const ownedPack = state.ingredientPacks.find(
                          (p) => p.ownedByMenuItemId === item.id,
                        );
                        if (ownedPack) {
                          updateIngredientPack(ownedPack.id, {
                            name: `${next} pack`,
                          });
                        }
                      }}
                      aria-label={`${item.name} name`}
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--garden-ink)]/50">
                    Category
                    <select
                      className={cn(fieldClass, "mt-1")}
                      value={item.category}
                      onChange={(e) => {
                        const next = asMenuCategory(e.target.value);
                        if (!next || next === item.category) return;
                        updateMenuItem(item.id, { category: next });
                        if (filter !== "all" && filter !== next) {
                          setFilter(next);
                        }
                      }}
                      aria-label={`${item.name} category`}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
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
                    if (justAddedId === item.id) setJustAddedId(null);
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
                  key={`${item.id}-price-${item.price}`}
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
                Live sell · {formatNpr(item.price)} · Staff can order this now
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
