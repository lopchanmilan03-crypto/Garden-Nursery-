"use client";

import {
  createContext,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  SEED_TABLE_IDS,
  authRoleToOpsRole,
  buildDishCostRows,
  createSeedState,
  deductStockForLines,
  withDemoStockLevels,
  expenseHotspots,
  minutesBetween,
  monthlyTargetProgress,
  orderPayableTotal,
  orderSubtotal,
  overheadSummary,
  paySplit,
  profitByProduct,
  profitMarginPct,
  restoreStockForLines,
  stockAlertLevel,
  tableIsBusy,
  tableShortLabel,
  withPackStockLinks,
  todayKharcha,
  todaySale,
  topSellers,
  ALL_AREA_PERMISSIONS,
  EMPTY_ROLE_PASSCODES,
  mergeLoginPeople,
  normalizeLoginPerson,
  normalizeRolePasscodes,
  sessionForPerson,
  sessionForRole,
  withSeedRecipes,
  type AreaPermission,
  type AttendanceRecord,
  type AuthRole,
  type AuthSession,
  type BillSplit,
  type LoginPerson,
  applyClosedDayToCostTargets,
  buildDayRecord,
  createCostingForNewDish,
  dailyOverheadShare,
  estimateMonthlyDishVolume,
  freshDayClose,
  isOverheadExpenseId,
  kathmanduDate,
  kathmanduHour,
  kathmanduTime,
  monthKeyFromDate,
  normalizeCostTargets,
  overheadLineAmount,
  normalizePayMethod,
  SEED_ESEWA_QR,
  pruneBumpedKitchenTickets,
  pruneSettledOrders,
  releaseTablesForOrders,
  removeClosedDayFromCostTargets,
  rollCostTargetsToDate,
  syncOverheadExpenses,
  upsertDayHistory,
  syncCurrentMonthTarget,
  type CostTargetsConfig,
  type DayClose,
  type DayRecord,
  type DemoOrder,
  type DishCostRecipe,
  type DishIngredientUse,
  type Expense,
  type ExpenseCategory,
  type IngredientPack,
  type KitchenTicket,
  type MenuItem,
  type OpsSettings,
  type OpsState,
  type OverheadLine,
  type PayMethod,
  type RecipeLine,
  type Role,
  type StaffMember,
  type StockItem,
  type TableSeat,
  type Vendor,
} from "@/lib/demo-data";
import {
  maybeNotifyDailySales,
  maybeNotifyLowStock,
} from "@/lib/client-alerts";
import {
  mergeLoginPasscodes,
  toSharedOpsState,
  type SharedOpsState,
} from "@/lib/ops-shared";

/**
 * Current durable ops key. Bump only when seed baseline must force a soft
 * refresh — always migrate legacy → current (never delete-first).
 */
/** Soft-refresh v18: demo stock levels + Owner Out/Low correlation. */
const STORAGE_KEY = "garden-restaurant-ops-v18";
/** How often signed-in devices pull the shared Postgres board. */
const SHARED_BOARD_POLL_MS = 2500;
const LEGACY_STORAGE_KEYS = [
  "garden-restaurant-ops-v17",
  "garden-restaurant-ops-v16",
  "garden-restaurant-ops-v15",
  "garden-restaurant-ops-v14",
  "garden-restaurant-ops-v13",
  "garden-restaurant-ops-v12",
  "garden-restaurant-ops-v11",
  "garden-restaurant-ops-v10",
  "garden-restaurant-ops-v9",
  "garden-restaurant-ops-v8",
  "garden-restaurant-ops-v7",
];

/** Read current key first; fall back to legacy without wiping. */
function readOpsRawFromStorage(): { raw: string; fromLegacy: boolean } | null {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current) return { raw: current, fromLegacy: false };
    for (const key of LEGACY_STORAGE_KEYS) {
      const raw = localStorage.getItem(key);
      if (raw) return { raw, fromLegacy: true };
    }
  } catch {
    /* private mode / blocked */
  }
  return null;
}

function clearLegacyOpsKeys() {
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}

function writeOpsToStorage(state: OpsState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Persist off the critical path when the browser allows it. */
function schedulePersist(write: () => void): number {
  const ric = (
    window as Window & {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number;
    }
  ).requestIdleCallback;
  if (typeof ric === "function") {
    return ric(() => write(), { timeout: 700 });
  }
  return window.setTimeout(write, 450);
}

function cancelScheduledPersist(id: number) {
  const cancelRic = (
    window as Window & { cancelIdleCallback?: (id: number) => void }
  ).cancelIdleCallback;
  if (typeof cancelRic === "function") {
    cancelRic(id);
    return;
  }
  window.clearTimeout(id);
}

/**
 * Keep Owner-entered overhead amounts across seed/structure refreshes.
 * Seed defines the line list; saved amounts / staff × pay win per id (or kind).
 */
function mergeMonthlyOverheads(
  saved: OverheadLine[] | undefined,
  seed: OverheadLine[],
): OverheadLine[] {
  if (!saved?.length) return structuredClone(seed);
  const byId = new Map(saved.map((o) => [o.id, o]));
  const byKind = new Map(saved.map((o) => [o.kind, o]));
  const merged = seed.map((s) => {
    const hit = byId.get(s.id) ?? byKind.get(s.kind);
    if (!hit) return { ...s };
    const next: OverheadLine = {
      ...s,
      ...hit,
      id: s.id,
      kind: s.kind,
      label: hit.label?.trim() ? hit.label : s.label,
    };
    if (next.kind === "salary") {
      const count = next.staffCount ?? 0;
      const pay = next.payPerStaff ?? 0;
      next.staffCount = count;
      next.payPerStaff = pay;
      next.monthlyAmount = count * pay;
    }
    return next;
  });
  for (const row of saved) {
    if (merged.some((m) => m.id === row.id || m.kind === row.kind)) continue;
    merged.push(row);
  }
  return merged;
}

type PlaceOrderInput = {
  table: string | null;
  type: "dine-in" | "takeaway";
  guest: string;
  lines: { menuItemId: string; name: string; qty: number }[];
  notes?: string;
  total: number;
  source?: "waiter" | "guest";
  waiter?: string;
};

/** Result of minting a session or syncing credential hashes. */
export type SessionActionResult =
  | { ok: true }
  | { ok: false; error: string; needCredentials?: boolean };

function sessionFail(
  error: string,
  extra?: { needCredentials?: boolean },
): SessionActionResult {
  return { ok: false, error, ...extra };
}

/** Map API JSON errors to short, safe UI copy (no secrets / stack traces). */
function messageFromSessionApi(
  status: number,
  body: { error?: unknown; needCredentials?: unknown } | null,
): SessionActionResult {
  const raw = typeof body?.error === "string" ? body.error.trim() : "";
  const needCredentials = body?.needCredentials === true;
  if (/GARDEN_OWNER_PASSCODE|owner passcode not configured/i.test(raw)) {
    return sessionFail(
      "Owner passcode is not configured on the server — ask the cafe admin",
    );
  }
  if (status === 503 || /session secret not configured/i.test(raw)) {
    return sessionFail(
      "Server login is not configured (missing GARDEN_SESSION_SECRET)",
    );
  }
  // Never ask cafe staff to Sign in to Cursor — product auth is passcodes.
  if (status === 401 && /sign[_\s-]?in[_\s-]?required/i.test(raw)) {
    return sessionFail("Could not start session — try again");
  }
  if (needCredentials || /passcode not registered/i.test(raw)) {
    return sessionFail(
      "Passcode not registered on this device — Owner must open Manage Staff once",
      { needCredentials: true },
    );
  }
  if (/wrong passcode/i.test(raw)) {
    return sessionFail("Wrong passcode — try again");
  }
  if (/staffId and passcode required/i.test(raw)) {
    return sessionFail("Passcode required");
  }
  if (status === 403 || /owner session required/i.test(raw)) {
    return sessionFail("Owner must be signed in to update passcodes");
  }
  if (raw && raw.length < 120 && !/exception|stack|at\s+\//i.test(raw)) {
    return sessionFail(raw);
  }
  if (status >= 500) {
    return sessionFail("Server error — try again");
  }
  return sessionFail("Could not start session — try again");
}

async function readJsonSafe(
  res: Response,
): Promise<{ error?: unknown; needCredentials?: unknown } | null> {
  try {
    return (await res.json()) as {
      error?: unknown;
      needCredentials?: unknown;
    };
  } catch {
    return null;
  }
}

type OpsContextValue = {
  state: OpsState;
  ready: boolean;
  /** @deprecated Prefer enterAsPerson — kept for role resume / fallback. */
  enterAs: (
    role: AuthRole,
    passcode?: string,
  ) => Promise<SessionActionResult>;
  enterAsPerson: (
    personId: string,
    passcode?: string,
  ) => Promise<SessionActionResult>;
  /** Push passcode hashes to signed server credential cookie. */
  syncCredentials: (opts?: {
    bootstrap?: boolean;
  }) => Promise<SessionActionResult>;
  logout: () => Promise<void>;
  setRole: (role: Role) => void;
  setWaiterName: (name: string) => void;
  updateSettings: (patch: Partial<OpsSettings>) => void;
  updateLoginPerson: (
    id: string,
    patch: Partial<LoginPerson>,
    opts?: { sync?: boolean },
  ) => Promise<SessionActionResult>;
  addLoginPerson: (input: {
    name: string;
    primaryRole: Exclude<AuthRole, "owner">;
    permissions?: AreaPermission[];
    passcode?: string;
  }) => string | null;
  removeLoginPerson: (id: string) => boolean;
  updateCostTargets: (patch: Partial<CostTargetsConfig>) => void;
  updateMonthlyOverhead: (id: string, patch: Partial<OverheadLine>) => void;
  updateIngredientPack: (id: string, patch: Partial<IngredientPack>) => void;
  updateDishCostRecipe: (
    menuItemId: string,
    patch: Partial<DishCostRecipe> | { ingredients: DishIngredientUse[] },
  ) => void;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  updateRecipe: (menuItemId: string, recipe: RecipeLine[]) => void;
  addMenuItem: (
    item: MenuItem,
    costing?: {
      packCost?: number;
      yieldQty?: number;
      yieldLabel?: string;
      createPack?: boolean;
    },
  ) => void;
  addIngredientPack: (pack: IngredientPack) => void;
  removeIngredientPack: (id: string) => void;
  removeMenuItem: (id: string) => void;
  updateStock: (id: string, patch: Partial<StockItem>) => void;
  addStockItem: (item: StockItem) => void;
  removeStockItem: (id: string) => void;
  addTable: (input: { label: string; seats?: number }) => string | null;
  /** false reasons: missing | seed | busy */
  removeTable: (id: string) => boolean;
  updateStaff: (id: string, patch: Partial<StaffMember>) => void;
  addStaff: (member: StaffMember) => void;
  updateExpenseCategory: (id: string, patch: Partial<ExpenseCategory>) => void;
  addExpenseCategory: (cat: ExpenseCategory) => void;
  addExpense: (expense: Expense) => void;
  updateExpense: (id: string, patch: Partial<Expense>) => void;
  markExpensePaid: (id: string) => void;
  updateVendor: (id: string, patch: Partial<Vendor>) => void;
  addVendor: (vendor: Vendor) => void;
  payVendorDues: (id: string, amount?: number) => void;
  placeWaiterOrder: (input: PlaceOrderInput) => string;
  placeGuestOrder: (input: PlaceOrderInput) => string;
  bumpKitchenTicket: (id: string, status: KitchenTicket["status"]) => void;
  settleBill: (orderId: string, method: PayMethod, tip?: number) => void;
  applyDiscount: (orderId: string, discountPct: number) => void;
  voidOrder: (orderId: string, reason: string) => void;
  voidLine: (orderId: string, lineIndex: number, reason: string) => void;
  /** Staff verifies a sent ticket — kitchen board shows Confirmed */
  confirmStaffOrder: (orderId: string) => void;
  splitBill: (
    orderId: string,
    mode: "seats" | "amount",
    parts: { label: string; amount?: number; seats?: number }[],
  ) => void;
  paySplitPart: (orderId: string, splitId: string, method: PayMethod) => void;
  clockIn: (staffId: string) => void;
  clockOut: (staffId: string) => void;
  closeDay: (opts?: { auto?: boolean }) => void;
  reopenDay: () => void;
  resetDemo: () => void;
  payableTotal: (order: DemoOrder) => number;
  metrics: {
    sale: number;
    kharcha: number;
    profit: number;
    marginPct: number;
    split: { cash: number; esewa: number; khalti: number };
    lowStock: StockItem[];
    criticalStock: StockItem[];
    vendorDues: number;
    unpaidExpenses: number;
    /** Vendor dues + unpaid expenses with no vendor (avoids double-count). */
    payablesTotal: number;
    takeawayOpen: number;
    topSellers: ReturnType<typeof topSellers>;
    expenseHotspots: ReturnType<typeof expenseHotspots>;
    profitByProduct: ReturnType<typeof profitByProduct>;
    overhead: ReturnType<typeof overheadSummary> & {
      volumeSource: string;
      volumeRaw: number;
    };
    dishCosts: ReturnType<typeof buildDishCostRows>;
    monthlyTarget: ReturnType<typeof monthlyTargetProgress>;
  };
};

const OpsContext = createContext<OpsContextValue | null>(null);

function nowTime() {
  const d = new Date();
  return d.toLocaleTimeString("en-NP", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kathmandu",
  });
}

function scheduledStartFor(member: StaffMember | undefined): string {
  if (!member) return "09:00";
  const m = member.shift.match(/(\d{1,2})/);
  if (!m) return "09:00";
  const hour = Number(m[1]);
  return `${String(hour).padStart(2, "0")}:00`;
}

/** Drink-board menu categories — board price / recipe stay seed-authoritative. */
function isBoardDrinkCategory(category: MenuItem["category"]): boolean {
  return (
    category === "coffee" ||
    category === "coffee-alt" ||
    category === "milkshake" ||
    category === "iced-tea"
  );
}

/**
 * SKUs introduced with the drink-board release. Safe to auto-append on soft
 * refresh; never revive older SKUs the Owner may have deleted (sku-coffee, …).
 */
const DRINK_RELEASE_SKU_IDS = new Set([
  "sku-choc-syrup",
  "sku-caramel",
  "sku-ice-cream",
  "sku-oreo",
  "sku-mint",
  "sku-honey",
  "sku-sugar",
  "sku-soda",
  "sku-strawberry",
  "sku-mango",
  "sku-blueberry",
  "sku-green-tea",
  "sku-peach-syrup",
  "sku-apple-syrup",
  "sku-ice",
]);

/** Append seed rows missing from saved state (new drinks / packs / SKUs). */
function mergeMissingSeedMenu(saved: MenuItem[], seed: MenuItem[]): MenuItem[] {
  const have = new Set(saved.map((m) => m.id));
  const extras = seed.filter((m) => !have.has(m.id));
  if (!extras.length) return saved;
  return [...saved, ...extras];
}

function mergeMissingSeedPacks(
  saved: IngredientPack[],
  seed: IngredientPack[],
): IngredientPack[] {
  const have = new Set(saved.map((p) => p.id));
  const extras = seed.filter((p) => !have.has(p.id));
  if (!extras.length) return saved;
  return [...saved, ...extras];
}

/** Add missing seed recipes; refresh board-drink recipes from seed. */
function mergeSeedDishRecipes(
  saved: DishCostRecipe[],
  seedRecipes: DishCostRecipe[],
  menu: MenuItem[],
): DishCostRecipe[] {
  const boardIds = new Set(
    menu
      .filter(
        (m) => isBoardDrinkCategory(m.category) || m.id === "lemonade",
      )
      .map((m) => m.id),
  );
  const byId = new Map(saved.map((r) => [r.menuItemId, r]));
  for (const recipe of seedRecipes) {
    if (!byId.has(recipe.menuItemId) || boardIds.has(recipe.menuItemId)) {
      byId.set(recipe.menuItemId, recipe);
    }
  }
  return [...byId.values()];
}

/** One seed baseline for migrate/merge — avoids double structuredClone on hydrate. */
let mergeSeedCache: OpsState | null = null;
function mergeSeedBaseline(): OpsState {
  if (!mergeSeedCache) mergeSeedCache = createSeedState();
  return mergeSeedCache;
}

function mergeState(
  parsed: Partial<OpsState>,
  opts?: { applyDemoStock?: boolean },
): OpsState {
  const seed = mergeSeedBaseline();
  const baseMenu = parsed.menuItems?.length ? parsed.menuItems : seed.menuItems;
  // Soft-refresh: bring in new seed drinks / price updates for known ids
  const syncedMenu = mergeMissingSeedMenu(baseMenu, seed.menuItems).map(
    (item) => {
      const fromSeed = seed.menuItems.find((s) => s.id === item.id);
      if (!fromSeed) return item;
      // Board prices / categories for seed drinks stay authoritative
      if (isBoardDrinkCategory(fromSeed.category) || item.id === "lemonade") {
        return {
          ...item,
          name: fromSeed.name,
          description: fromSeed.description,
          price: fromSeed.price,
          cost: fromSeed.cost,
          category: fromSeed.category,
          stockSkuId: fromSeed.stockSkuId ?? item.stockSkuId,
          image: item.image || fromSeed.image,
        };
      }
      return item;
    },
  );
  const menuItems = withSeedRecipes(syncedMenu);
  const staff = (parsed.staff?.length ? parsed.staff : seed.staff).map((m) =>
    m.id === "st-owner" || m.role === "owner"
      ? { ...m, name: "Milan Lopchan" }
      : m,
  );
  const loginPeople = mergeLoginPeople(
    parsed.loginPeople,
    parsed.settings?.rolePasscodes,
    { resurrectMissingSeedRoles: Boolean(opts?.applyDemoStock) },
  );
  // Soft-fill demo qty only when migrating legacy zero-baseline → v18.
  // Never refill on every hydrate (Owner may intentionally empty stock).
  let stock = parsed.stock?.length ? parsed.stock : seed.stock;
  if (opts?.applyDemoStock) {
    stock = withDemoStockLevels(stock, seed.stock);
  }
  const rawPacks = mergeMissingSeedPacks(
    parsed.ingredientPacks?.length
      ? parsed.ingredientPacks
      : seed.ingredientPacks,
    seed.ingredientPacks,
  );
  // Match against seed+saved stock so migrate can resolve sku ids, then
  // only append drink-release SKUs packs link to (never revive Owner deletes).
  const linkPool = (() => {
    const byId = new Map(stock.map((row) => [row.id, row]));
    for (const row of seed.stock) {
      if (!byId.has(row.id) && DRINK_RELEASE_SKU_IDS.has(row.id)) {
        byId.set(row.id, row);
      }
    }
    return [...byId.values()];
  })();
  const ingredientPacks = withPackStockLinks(
    rawPacks,
    linkPool,
    seed.ingredientPacks,
  );
  const haveSku = new Set(stock.map((row) => row.id));
  for (const pack of ingredientPacks) {
    if (!pack.stockSkuId || haveSku.has(pack.stockSkuId)) continue;
    if (!DRINK_RELEASE_SKU_IDS.has(pack.stockSkuId)) continue;
    const row = seed.stock.find((s) => s.id === pack.stockSkuId);
    if (row) {
      stock = [...stock, row];
      haveSku.add(row.id);
    }
  }

  const dishCostRecipes = mergeSeedDishRecipes(
    parsed.dishCostRecipes?.length
      ? parsed.dishCostRecipes
      : seed.dishCostRecipes,
    seed.dishCostRecipes,
    menuItems,
  );

  const monthlyOverheads = mergeMonthlyOverheads(
    parsed.monthlyOverheads,
    seed.monthlyOverheads,
  );

  // Custom tables persist as-is; seed T1–T6 only when nothing saved yet.
  const tables = parsed.tables?.length ? parsed.tables : seed.tables;

  const dayHistory = (
    parsed.dayHistory?.length ? parsed.dayHistory : seed.dayHistory
  ).map(migrateDayPayFields);
  const dayClose = migrateDayPayFields(
    parsed.dayClose ?? seed.dayClose,
  ) as DayClose;
  const asOfDate = dayClose.date ?? seed.dayClose.date;
  const orders = (parsed.orders ?? seed.orders).map(migrateOrderPayMethods);
  // Do not let seed's empty salesMonthHistory shadow a legacy blob that only
  // had monthlySalesTarget / mtdSalesSeed — normalize builds history itself.
  const parsedTargets: Partial<CostTargetsConfig> = parsed.costTargets ?? {};
  const costTargets = normalizeCostTargets(
    {
      ...seed.costTargets,
      ...parsedTargets,
      salesMonthHistory: parsedTargets.salesMonthHistory,
    },
    dayHistory,
    asOfDate,
  );

  return {
    ...seed,
    ...parsed,
    menuItems,
    staff,
    loginPeople,
    stock,
    tables,
    orders,
    attendance: parsed.attendance?.length
      ? parsed.attendance
      : seed.attendance,
    ingredientPacks,
    dishCostRecipes,
    monthlyOverheads,
    costTargets,
    dayHistory,
    dayClose,
    expenses: syncOverheadExpenses(
      parsed.expenses?.length ? parsed.expenses : seed.expenses,
      monthlyOverheads,
      asOfDate,
      costTargets.shopName,
    ),
    settings: {
      ...seed.settings,
      ...(parsed.settings ?? {}),
      // Bills never add VAT — force off even if older local state had it on.
      vatEnabled: false,
      dayClosingHour:
        parsed.settings?.dayClosingHour ?? seed.settings.dayClosingHour,
      paymentQr: mergePaymentQrSettings(
        parsed.settings?.paymentQr,
        seed.settings.paymentQr,
      ),
      // Legacy role passcodes kept only for migrate into loginPeople.
      rolePasscodes: normalizeRolePasscodes(parsed.settings?.rolePasscodes),
    },
    session: sanitizeSession(parsed.session, loginPeople),
  };
}

/** Soft-refresh: keep Owner uploads; seed eSewa QR when missing. */
function mergePaymentQrSettings(
  parsed: OpsSettings["paymentQr"] | undefined,
  seed: OpsSettings["paymentQr"] | undefined,
): OpsSettings["paymentQr"] {
  // Owner upload wins fully (incl. cleared label/phone). Seed only when absent.
  const esewa = parsed?.esewa?.imageUrl
    ? {
        imageUrl: parsed.esewa.imageUrl,
        ...(parsed.esewa.label ? { label: parsed.esewa.label } : {}),
        ...(parsed.esewa.phone ? { phone: parsed.esewa.phone } : {}),
      }
    : {
        imageUrl:
          seed?.esewa?.imageUrl || SEED_ESEWA_QR.imageUrl,
        label: seed?.esewa?.label ?? SEED_ESEWA_QR.label,
        phone: seed?.esewa?.phone ?? SEED_ESEWA_QR.phone,
      };
  const khalti = parsed?.khalti?.imageUrl
    ? {
        imageUrl: parsed.khalti.imageUrl,
        ...(parsed.khalti.label ? { label: parsed.khalti.label } : {}),
        ...(parsed.khalti.phone ? { phone: parsed.khalti.phone } : {}),
      }
    : seed?.khalti?.imageUrl
      ? {
          imageUrl: seed.khalti.imageUrl,
          ...(seed.khalti.label ? { label: seed.khalti.label } : {}),
          ...(seed.khalti.phone ? { phone: seed.khalti.phone } : {}),
        }
      : undefined;
  return {
    esewa,
    ...(khalti ? { khalti } : {}),
  };
}

/** Soft-refresh: legacy UPI→eSewa, Card→Khalti on orders + splits. */
function migrateOrderPayMethods(order: DemoOrder): DemoOrder {
  const payMethod = normalizePayMethod(order.payMethod);
  const splits = order.splits?.map((sp) => {
    const method = normalizePayMethod(sp.payMethod);
    return method === sp.payMethod ? sp : { ...sp, payMethod: method };
  });
  if (payMethod === order.payMethod && splits === order.splits) return order;
  return {
    ...order,
    ...(payMethod !== undefined ? { payMethod } : {}),
    ...(splits ? { splits } : {}),
  };
}

/** Soft-refresh: dayClose / dayHistory card+upi → esewa+khalti. */
function migrateDayPayFields<T extends Record<string, unknown>>(
  row: T,
): T & { cash: number; esewa: number; khalti: number } {
  const legacy = row as T & {
    cash?: number;
    esewa?: number;
    khalti?: number;
    card?: number;
    upi?: number;
  };
  const cash = legacy.cash ?? 0;
  const esewa = legacy.esewa ?? legacy.upi ?? 0;
  const khalti = legacy.khalti ?? legacy.card ?? 0;
  const next = { ...row, cash, esewa, khalti } as T & {
    cash: number;
    esewa: number;
    khalti: number;
    card?: number;
    upi?: number;
  };
  delete next.card;
  delete next.upi;
  return next;
}

function sanitizeSession(
  session:
    | OpsState["session"]
    | (Partial<AuthSession> & { username?: string })
    | null
    | undefined,
  loginPeople: LoginPerson[],
): AuthSession | null {
  if (!session?.role || !session.staffId || !session.displayName) return null;
  const person = loginPeople.find((p) => p.id === session.staffId);
  if (person) {
    if (!person.active && person.primaryRole !== "owner") return null;
    return sessionForPerson(person);
  }
  if (session.role === "owner" || session.staffId === "st-owner") {
    return sessionForPerson(
      loginPeople.find((p) => p.id === "st-owner") ??
        normalizeLoginPerson({
          id: "st-owner",
          primaryRole: "owner",
          name: "Milan Lopchan",
        }),
    );
  }
  // Unknown person id after Manage Staff remove — drop session.
  return null;
}

/** Fold a shared Postgres snapshot into device state (keep session + passcodes). */
function mergeSharedBoard(
  local: OpsState,
  remote: SharedOpsState | Partial<OpsState>,
): OpsState {
  return mergeState({
    ...remote,
    loginPeople: mergeLoginPasscodes(remote.loginPeople, local.loginPeople),
    session: local.session,
    role: local.role,
    waiterName: local.waiterName,
  });
}

async function fetchSharedBoard(): Promise<{
  state: SharedOpsState;
  version: number;
  seeded: boolean;
} | null> {
  try {
    const res = await fetch("/api/ops", {
      method: "GET",
      credentials: "same-origin",
    });
    if (res.status === 401 || res.status === 503) return null;
    if (!res.ok) return null;
    const body = (await res.json()) as {
      state?: SharedOpsState;
      version?: unknown;
      seeded?: unknown;
    };
    if (!body.state || typeof body.state !== "object") return null;
    const version = Number(body.version);
    if (!Number.isFinite(version)) return null;
    return {
      state: body.state,
      version,
      seeded: body.seeded === true,
    };
  } catch {
    return null;
  }
}

async function putSharedBoard(
  state: OpsState,
  version: number,
): Promise<
  | { ok: true; version: number }
  | { ok: false; conflict?: { state: SharedOpsState; version: number } }
> {
  try {
    const res = await fetch("/api/ops", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        version,
        state: toSharedOpsState(state),
      }),
    });
    if (res.status === 409) {
      const body = (await res.json()) as {
        state?: SharedOpsState;
        version?: unknown;
      };
      const remoteVersion = Number(body.version);
      if (body.state && Number.isFinite(remoteVersion)) {
        return {
          ok: false,
          conflict: { state: body.state, version: remoteVersion },
        };
      }
      return { ok: false };
    }
    if (!res.ok) return { ok: false };
    const body = (await res.json()) as { version?: unknown };
    const nextVersion = Number(body.version);
    if (!Number.isFinite(nextVersion)) return { ok: false };
    return { ok: true, version: nextVersion };
  } catch {
    return { ok: false };
  }
}

export function OpsProvider({ children }: { children: ReactNode }) {
  // Clone the shared merge baseline once — avoid a second full seed build.
  const [state, setState] = useState<OpsState>(() =>
    structuredClone(mergeSeedBaseline()),
  );
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  const readyRef = useRef(false);
  /** Shared Postgres board version for optimistic concurrency. */
  const boardVersionRef = useRef(0);
  /** True after first successful GET/PUT while signed in. */
  const serverSyncedRef = useRef(false);
  /** Last shared JSON we pulled or successfully pushed (skip echo writes). */
  const lastSharedJsonRef = useRef("");
  const serverPushInFlightRef = useRef(false);
  /** Coalesce pushes that arrive while a PUT is in flight. */
  const pendingServerPushRef = useRef(false);

  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  /** Commit next state + keep stateRef aligned for hide/flush races. */
  const commitState = useCallback((next: OpsState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const hasUnsyncedSharedEdits = useCallback(() => {
    const sharedJson = JSON.stringify(toSharedOpsState(stateRef.current));
    return sharedJson !== lastSharedJsonRef.current;
  }, []);

  const adoptSharedBoard = useCallback(
    (remote: SharedOpsState, version: number) => {
      const merged = mergeSharedBoard(stateRef.current, remote);
      boardVersionRef.current = version;
      lastSharedJsonRef.current = JSON.stringify(toSharedOpsState(merged));
      commitState(merged);
      try {
        writeOpsToStorage(merged);
        clearLegacyOpsKeys();
      } catch {
        /* ignore */
      }
    },
    [commitState],
  );

  const pushSharedBoardNow = useCallback(async () => {
    if (!readyRef.current || !serverSyncedRef.current) return;
    if (!stateRef.current.session) return;
    if (serverPushInFlightRef.current) {
      pendingServerPushRef.current = true;
      return;
    }
    const sharedJson = JSON.stringify(toSharedOpsState(stateRef.current));
    if (sharedJson === lastSharedJsonRef.current) return;
    serverPushInFlightRef.current = true;
    try {
      const result = await putSharedBoard(
        stateRef.current,
        boardVersionRef.current,
      );
      if (result.ok) {
        boardVersionRef.current = result.version;
        lastSharedJsonRef.current = sharedJson;
      } else if (result.conflict) {
        // Prefer not to clobber local unsynced edits: retry once on next tick
        // after adopting only when we had no local drift beyond the conflict base.
        adoptSharedBoard(result.conflict.state, result.conflict.version);
        pendingServerPushRef.current = false;
      }
    } finally {
      serverPushInFlightRef.current = false;
      if (pendingServerPushRef.current) {
        pendingServerPushRef.current = false;
        void pushSharedBoardNow();
      }
    }
  }, [adoptSharedBoard]);

  const persistNow = useCallback(() => {
    if (!readyRef.current) return;
    try {
      writeOpsToStorage(stateRef.current);
      clearLegacyOpsKeys();
    } catch {
      /* quota / private mode */
    }
    void pushSharedBoardNow();
  }, [pushSharedBoardNow]);

  useEffect(() => {
    // Hydrate once from localStorage (client-only; avoid SSR mismatch).
    // Migrate legacy → v14 without delete-first (payment QR + prior pay methods).
    try {
      const found = readOpsRawFromStorage();
      if (found) {
        const merged = mergeState(
          JSON.parse(found.raw) as Partial<OpsState>,
          { applyDemoStock: found.fromLegacy },
        );
        // Role passcodes already folded into loginPeople by mergeLoginPeople.
        // Clear legacy role secrets from settings so they aren't re-applied later.
        if (found.fromLegacy) {
          merged.settings = {
            ...merged.settings,
            rolePasscodes: { ...EMPTY_ROLE_PASSCODES },
          };
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional one-shot hydrate
        commitState(merged);
        try {
          writeOpsToStorage(merged);
          if (found.fromLegacy) clearLegacyOpsKeys();
        } catch {
          /* keep in-memory; retry on next persist */
        }
      }
    } catch {
      /* keep seed — do not persist seed over a corrupt key here */
    }
    readyRef.current = true;
    setReady(true);
  }, [commitState]);

  // Debounce + idle persistence — SoftNumberInput / live Dash edits fire often.
  // Avoid stringify-blocking the main thread on every keystroke commit.
  useEffect(() => {
    if (!ready) return;
    const id = schedulePersist(() => {
      persistNow();
    });
    return () => cancelScheduledPersist(id);
  }, [state, ready, persistNow]);

  useEffect(() => {
    // Sync write: SoftNumberInput listens in capture and commitState()s
    // into stateRef before this bubble-phase flush runs.
    function flush() {
      if (!readyRef.current) return;
      try {
        writeOpsToStorage(stateRef.current);
        clearLegacyOpsKeys();
      } catch {
        /* ignore */
      }
      // keepalive so last kitchen/stock edits can still reach Postgres on hide.
      if (
        !serverSyncedRef.current ||
        !stateRef.current.session ||
        !hasUnsyncedSharedEdits()
      ) {
        return;
      }
      try {
        void fetch("/api/ops", {
          method: "PUT",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          keepalive: true,
          body: JSON.stringify({
            version: boardVersionRef.current,
            state: toSharedOpsState(stateRef.current),
          }),
        }).then(async (res) => {
          if (!res.ok) return;
          const body = (await res.json()) as { version?: unknown };
          const nextVersion = Number(body.version);
          if (Number.isFinite(nextVersion)) {
            boardVersionRef.current = nextVersion;
            lastSharedJsonRef.current = JSON.stringify(
              toSharedOpsState(stateRef.current),
            );
          }
        });
      } catch {
        /* best-effort */
      }
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") flush();
    }
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush();
    };
  }, [hasUnsyncedSharedEdits]);

  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        commitState(mergeState(JSON.parse(e.newValue) as Partial<OpsState>));
      } catch {
        /* ignore */
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commitState]);

  /**
   * After passcode login: hydrate from shared Postgres so Owner/Staff/Kitchen
   * phones share one board. Empty DB seeds demo data; first device can push
   * its localStorage board when the server was just seeded.
   */
  useEffect(() => {
    if (!ready || !state.session) {
      serverSyncedRef.current = false;
      return;
    }

    let cancelled = false;

    async function syncFromServer() {
      const board = await fetchSharedBoard();
      if (cancelled || !board) return;

      if (board.seeded) {
        // Fresh DB — keep this device's local board and publish it.
        boardVersionRef.current = board.version;
        lastSharedJsonRef.current = JSON.stringify(board.state);
        serverSyncedRef.current = true;
        await pushSharedBoardNow();
        return;
      }

      adoptSharedBoard(board.state, board.version);
      serverSyncedRef.current = true;
    }

    void syncFromServer();

    const pollId = window.setInterval(() => {
      if (cancelled || !serverSyncedRef.current) return;
      if (serverPushInFlightRef.current) return;
      void (async () => {
        // Dirty local board: push first instead of clobbering kitchen/stock edits.
        if (hasUnsyncedSharedEdits()) {
          await pushSharedBoardNow();
          return;
        }
        const board = await fetchSharedBoard();
        if (cancelled || !board) return;
        if (board.version <= boardVersionRef.current) return;
        adoptSharedBoard(board.state, board.version);
      })();
    }, SHARED_BOARD_POLL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [
    ready,
    state.session?.staffId,
    adoptSharedBoard,
    pushSharedBoardNow,
    hasUnsyncedSharedEdits,
  ]);

  /** Auto day-close + roll forward in Asia/Kathmandu. */
  useEffect(() => {
    if (!ready) return;

    function applyAutoClose(prev: OpsState): OpsState {
      const today = kathmanduDate();
      const hour = kathmanduHour();
      const closingHour = prev.settings.dayClosingHour ?? 0;
      let next = prev;

      // Past calendar day still open → snapshot, fold month sales, prune, roll
      if (next.dayClose.date < today && !next.dayClose.closed) {
        const record = buildDayRecord(next, {
          auto: true,
          closedAt: "23:59",
        });
        const withClose = {
          ...next,
          dayHistory: upsertDayHistory(next.dayHistory, record),
          costTargets: applyClosedDayToCostTargets(
            next.costTargets,
            record.date,
            record.sales,
          ),
        };
        {
          const orders = pruneSettledOrders(withClose.orders);
          next = {
            ...withClose,
            orders,
            tables: releaseTablesForOrders(withClose.tables, orders),
            kitchenTickets: pruneBumpedKitchenTickets(
              withClose.kitchenTickets,
              orders,
            ),
            costTargets: rollCostTargetsToDate(withClose.costTargets, today),
            dayClose: freshDayClose(today),
          };
        }
      } else if (next.dayClose.date < today && next.dayClose.closed) {
        // Already closed earlier — fold if month actual lags dayHistory, then roll.
        const existing = next.dayHistory.find(
          (h) => h.date === next.dayClose.date,
        );
        let costTargets = next.costTargets;
        if (existing) {
          const monthKey = monthKeyFromDate(existing.date);
          const monthActual =
            costTargets.salesMonthHistory?.find((m) => m.monthKey === monthKey)
              ?.actual ?? costTargets.mtdSalesSeed;
          const historySum = next.dayHistory
            .filter((h) => monthKeyFromDate(h.date) === monthKey)
            .reduce((s, h) => s + h.sales, 0);
          if (monthActual + 0.001 < historySum) {
            costTargets = normalizeCostTargets(
              costTargets,
              next.dayHistory,
              next.dayClose.date,
            );
          }
        }
        {
          const orders = pruneSettledOrders(next.orders);
          next = {
            ...next,
            orders,
            tables: releaseTablesForOrders(next.tables, orders),
            kitchenTickets: pruneBumpedKitchenTickets(
              next.kitchenTickets,
              orders,
            ),
            costTargets: rollCostTargetsToDate(costTargets, today),
            dayClose: freshDayClose(today),
          };
        }
      }

      // Same day past closing hour → close (midnight = hour 0 next day handled above)
      if (
        next.dayClose.date === today &&
        !next.dayClose.closed &&
        closingHour > 0 &&
        hour >= closingHour
      ) {
        const record = buildDayRecord(next, {
          auto: true,
          closedAt: kathmanduTime(),
        });
        next = {
          ...next,
          dayHistory: upsertDayHistory(next.dayHistory, record),
          costTargets: applyClosedDayToCostTargets(
            next.costTargets,
            record.date,
            record.sales,
          ),
          dayClose: {
            ...next.dayClose,
            cash: record.cash,
            esewa: record.esewa,
            khalti: record.khalti,
            expenses: record.expenses,
            closed: true,
            closedAt: record.closedAt,
            autoClosed: true,
          },
        };
      }

      return next;
    }

    setState((prev) => {
      const next = applyAutoClose(prev);
      if (next === prev) return prev;
      stateRef.current = next;
      return next;
    });

    const id = window.setInterval(() => {
      setState((prev) => {
        const next = applyAutoClose(prev);
        if (next === prev) return prev;
        stateRef.current = next;
        return next;
      });
    }, 60_000);

    return () => window.clearInterval(id);
  }, [ready]);

  /**
   * Owner email alerts via Resend (no-op without RESEND_API_KEY / alert email).
   * Low-stock: once per SKU per Kathmandu day (sessionStorage).
   * Daily summary: on closed transition only (skip first hydrate).
   */
  const dayClosedAlertRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready || !state.session) return;
    maybeNotifyLowStock(
      state.stock,
      state.settings,
      state.dayClose.date,
    );

    const closed = state.dayClose.closed;
    if (dayClosedAlertRef.current === null) {
      dayClosedAlertRef.current = closed;
      return;
    }
    if (closed && !dayClosedAlertRef.current) {
      const snap = stateRef.current;
      const record =
        snap.dayHistory.find((h) => h.date === snap.dayClose.date) ??
        buildDayRecord(snap, {
          auto: snap.dayClose.autoClosed,
          closedAt: snap.dayClose.closedAt ?? kathmanduTime(),
        });
      maybeNotifyDailySales(record, snap.settings);
    }
    dayClosedAlertRef.current = closed;
  }, [
    ready,
    state.session,
    state.stock,
    state.settings,
    state.dayClose.closed,
    state.dayClose.date,
  ]);

  /**
   * Eager stateRef so SoftNumberInput capture → pagehide flush sees latest.
   * Functional setState replays when auto-close / overhead sync landed first,
   * so absolute snapshots cannot clobber concurrent ops updates.
   */
  const patch = useCallback((fn: (prev: OpsState) => OpsState) => {
    const base = stateRef.current;
    const next = fn(base);
    stateRef.current = next;
    setState((prev) => {
      if (prev === base) return next;
      const replayed = fn(prev);
      stateRef.current = replayed;
      return replayed;
    });
  }, []);

  const syncCredentials = useCallback(
    async (opts?: { bootstrap?: boolean }): Promise<SessionActionResult> => {
      const people = stateRef.current.loginPeople
        .filter((p) => p.active || p.primaryRole === "owner")
        .map((p) => ({
          id: p.id,
          name: p.name,
          primaryRole: p.primaryRole,
          permissions: p.permissions,
          passcode: p.passcode,
        }));
      try {
        const res = await fetch("/api/credentials", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            people,
            bootstrap: Boolean(opts?.bootstrap),
          }),
        });
        if (res.ok) return { ok: true };
        return messageFromSessionApi(res.status, await readJsonSafe(res));
      } catch {
        return sessionFail("Could not reach login server — check connection");
      }
    },
    [],
  );

  const applySession = useCallback(
    async (
      session: AuthSession,
      opts?: { passcode?: string; refresh?: boolean },
    ): Promise<SessionActionResult> => {
      const previous = stateRef.current;

      const commitClientSession = (nextSession: AuthSession | null) => {
        const merged = {
          ...stateRef.current,
          session: nextSession,
          role: nextSession
            ? authRoleToOpsRole(nextSession.role)
            : stateRef.current.role,
          waiterName:
            nextSession &&
            (nextSession.role === "staff" ||
              nextSession.role === "owner" ||
              nextSession.role === "cashier")
              ? nextSession.displayName
              : stateRef.current.waiterName,
        };
        commitState(merged);
        try {
          writeOpsToStorage(merged);
        } catch {
          /* ignore */
        }
      };

      // Optimistic client session for snappy UI; rolled back if mint fails.
      commitClientSession(session);

      const postSession = async (): Promise<SessionActionResult> => {
        try {
          const body = opts?.refresh
            ? { refresh: true }
            : {
                staffId: session.staffId,
                passcode: opts?.passcode ?? "",
              };
          const res = await fetch("/api/session", {
            method: "POST",
            headers: { "content-type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify(body),
          });
          if (res.ok) return { ok: true };
          return messageFromSessionApi(res.status, await readJsonSafe(res));
        } catch {
          return sessionFail("Could not reach login server — check connection");
        }
      };

      const result = await postSession();

      // Owner re-bind on a wiped cookie is handled by /api/session itself
      // (GARDEN_OWNER_PASSCODE). Do not open-claim via /api/credentials.

      if (!result.ok) {
        // Restore prior client session so a failed login does not half-enter.
        commitState(previous);
        try {
          writeOpsToStorage(previous);
        } catch {
          /* ignore */
        }
        return result;
      }

      // After a successful Owner login, push every staff hash so other roles
      // can mint sessions without waiting for Manage Staff. Await so a
      // following navigation does not abort the credentials POST.
      if (
        opts?.passcode &&
        (session.role === "owner" || session.staffId === "st-owner")
      ) {
        const fullSync = await syncCredentials();
        if (!fullSync.ok) {
          // Session cookie is already valid; staff sync can retry from Manage Staff.
          // Do not fail Owner login for a secondary sync hiccup.
        }
      }

      return result;
    },
    [commitState, syncCredentials],
  );

  const enterAsPerson = useCallback(
    async (
      personId: string,
      passcode?: string,
    ): Promise<SessionActionResult> => {
      const person = stateRef.current.loginPeople.find((p) => p.id === personId);
      if (!person || (!person.active && person.primaryRole !== "owner")) {
        return sessionFail("Person not found or inactive");
      }
      const session = sessionForPerson(person);
      // Resume existing client session without re-entering passcode.
      if (!passcode) {
        return applySession(session, { refresh: true });
      }
      return applySession(session, { passcode });
    },
    [applySession],
  );

  const enterAs = useCallback(
    async (
      role: AuthRole,
      passcode?: string,
    ): Promise<SessionActionResult> => {
      // Prefer live Manage Staff person for this role (Owner / resume).
      const person =
        stateRef.current.loginPeople.find(
          (p) =>
            p.active &&
            (role === "owner"
              ? p.id === "st-owner" || p.primaryRole === "owner"
              : p.primaryRole === role),
        ) ?? null;
      if (person) return enterAsPerson(person.id, passcode);
      const session = sessionForRole(role);
      if (!session) return sessionFail("Role not available");
      if (!passcode) return applySession(session, { refresh: true });
      return applySession(session, { passcode });
    },
    [applySession, enterAsPerson],
  );

  const logout = useCallback(async () => {
    // Clear client session first so role UI unlocks even if cookie DELETE is slow
    // (iOS back-swipe / bfcache can otherwise leave a half-session zombie).
    const cleared = { ...stateRef.current, session: null };
    commitState(cleared);
    try {
      writeOpsToStorage(cleared);
    } catch {
      /* ignore */
    }
    try {
      await fetch("/api/session", {
        method: "DELETE",
        credentials: "same-origin",
      });
    } catch {
      /* cookie is best-effort */
    }
  }, [commitState]);

  const setRole = useCallback(
    (role: Role) => patch((s) => ({ ...s, role })),
    [patch],
  );
  const setWaiterName = useCallback(
    (waiterName: string) => patch((s) => ({ ...s, waiterName })),
    [patch],
  );
  const updateSettings = useCallback(
    (settingsPatch: Partial<OpsSettings>) =>
      patch((s) => ({
        ...s,
        settings: {
          ...s.settings,
          ...settingsPatch,
          rolePasscodes: settingsPatch.rolePasscodes
            ? normalizeRolePasscodes(settingsPatch.rolePasscodes)
            : normalizeRolePasscodes(s.settings.rolePasscodes),
        },
      })),
    [patch],
  );

  const updateCostTargets = useCallback(
    (targetsPatch: Partial<CostTargetsConfig>) =>
      patch((s) => {
        let costTargets = { ...s.costTargets, ...targetsPatch };
        if (targetsPatch.monthlySalesTarget != null) {
          costTargets = syncCurrentMonthTarget(
            costTargets,
            targetsPatch.monthlySalesTarget,
            s.dayClose.date,
          );
        }
        return {
          ...s,
          costTargets,
          expenses: syncOverheadExpenses(
            s.expenses,
            s.monthlyOverheads,
            s.dayClose.date,
            costTargets.shopName,
          ),
        };
      }),
    [patch],
  );

  const updateMonthlyOverhead = useCallback(
    (id: string, ohPatch: Partial<OverheadLine>) =>
      patch((s) => {
        const monthlyOverheads = s.monthlyOverheads.map((o) => {
          if (o.id !== id) return o;
          const next = { ...o, ...ohPatch };
          if (
            next.kind === "salary" &&
            (ohPatch.staffCount != null || ohPatch.payPerStaff != null)
          ) {
            const count = next.staffCount ?? 0;
            const pay = next.payPerStaff ?? 0;
            next.monthlyAmount = count * pay;
          }
          return next;
        });
        // Live Dash kharcha reads monthlyOverheads directly — defer the
        // expenses[] rebuild so SoftNumberInput typing stays snappy.
        return { ...s, monthlyOverheads };
      }),
    [patch],
  );

  // Fold overhead edits into Expenses tab rows after typing settles.
  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => {
      setState((prev) => {
        const expenses = syncOverheadExpenses(
          prev.expenses,
          prev.monthlyOverheads,
          prev.dayClose.date,
          prev.costTargets.shopName,
        );
        if (expenses === prev.expenses) return prev;
        // Cheap equality: same length + matching oh ids/amounts
        const prevOh = prev.expenses.filter((e) => isOverheadExpenseId(e.id));
        const nextOh = expenses.filter((e) => isOverheadExpenseId(e.id));
        if (
          prevOh.length === nextOh.length &&
          prevOh.every(
            (e, i) =>
              e.id === nextOh[i]?.id &&
              e.amount === nextOh[i]?.amount &&
              e.label === nextOh[i]?.label,
          )
        ) {
          return prev;
        }
        const next = { ...prev, expenses };
        stateRef.current = next;
        return next;
      });
    }, 360);
    return () => window.clearTimeout(id);
  }, [ready, state.monthlyOverheads, state.dayClose.date, state.costTargets.shopName]);

  const updateIngredientPack = useCallback(
    (id: string, packPatch: Partial<IngredientPack>) =>
      patch((s) => ({
        ...s,
        ingredientPacks: s.ingredientPacks.map((p) =>
          p.id === id ? { ...p, ...packPatch } : p,
        ),
      })),
    [patch],
  );

  const updateDishCostRecipe = useCallback(
    (
      menuItemId: string,
      recipePatch: Partial<DishCostRecipe> | { ingredients: DishIngredientUse[] },
    ) =>
      patch((s) => {
        const exists = s.dishCostRecipes.some(
          (r) => r.menuItemId === menuItemId,
        );
        if (!exists) {
          return {
            ...s,
            dishCostRecipes: [
              ...s.dishCostRecipes,
              {
                menuItemId,
                ingredients: [],
                ...recipePatch,
              },
            ],
          };
        }
        return {
          ...s,
          dishCostRecipes: s.dishCostRecipes.map((r) =>
            r.menuItemId === menuItemId ? { ...r, ...recipePatch } : r,
          ),
        };
      }),
    [patch],
  );

  const updateMenuItem = useCallback(
    (id: string, menuPatch: Partial<MenuItem>) =>
      patch((s) => ({
        ...s,
        menuItems: s.menuItems.map((m) =>
          m.id === id ? { ...m, ...menuPatch } : m,
        ),
      })),
    [patch],
  );

  const updateRecipe = useCallback(
    (menuItemId: string, recipe: RecipeLine[]) =>
      patch((s) => ({
        ...s,
        menuItems: s.menuItems.map((m) =>
          m.id === menuItemId ? { ...m, recipe } : m,
        ),
      })),
    [patch],
  );

  const addMenuItem = useCallback(
    (
      item: MenuItem,
      costingOpts?: {
        packCost?: number;
        yieldQty?: number;
        yieldLabel?: string;
        /**
         * When not false and packCost is set, create a Cost pack and attach it
         * so Kitchen stock deduct / Cost tab can reuse GR-72 patterns.
         */
        createPack?: boolean;
      },
    ) =>
      patch((s) => {
        const nextPacks = [...s.ingredientPacks];
        let recipeIngredients: DishIngredientUse[] = [];
        let recipeNote: string | undefined;
        let nextStock = s.stock;
        if (costingOpts?.createPack !== false && costingOpts?.packCost != null) {
          const costing = createCostingForNewDish(item);
          if (costingOpts.packCost != null) {
            costing.pack.packCost = costingOpts.packCost;
          }
          if (costingOpts.yieldQty != null) {
            const y = costingOpts.yieldQty;
            costing.pack.yieldQty = y;
            costing.stockItem = {
              ...costing.stockItem,
              qty: y * 2,
              lowAt: y,
            };
          }
          if (costingOpts.yieldLabel) {
            costing.pack.yieldLabel = costingOpts.yieldLabel;
            costing.stockItem = {
              ...costing.stockItem,
              unit: costingOpts.yieldLabel,
            };
          }
          nextPacks.push(costing.pack);
          recipeIngredients = costing.recipe.ingredients;
          recipeNote = costing.recipe.note;
          // Attach Stock SKU so Kitchen deduct actually moves qty (GR-72).
          if (!s.stock.some((row) => row.id === costing.stockItem.id)) {
            nextStock = [...s.stock, costing.stockItem];
          }
        }
        return {
          ...s,
          menuItems: [...s.menuItems, { recipe: [], ...item }],
          ingredientPacks: nextPacks,
          stock: nextStock,
          dishCostRecipes: [
            ...s.dishCostRecipes,
            {
              menuItemId: item.id,
              ingredients: recipeIngredients,
              ...(recipeNote ? { note: recipeNote } : {}),
            },
          ],
        };
      }),
    [patch],
  );

  const addIngredientPack = useCallback(
    (pack: IngredientPack) =>
      patch((s) => ({
        ...s,
        ingredientPacks: [...s.ingredientPacks, pack],
      })),
    [patch],
  );

  const removeIngredientPack = useCallback(
    (id: string) =>
      patch((s) => ({
        ...s,
        ingredientPacks: s.ingredientPacks.filter((p) => p.id !== id),
        dishCostRecipes: s.dishCostRecipes.map((r) => ({
          ...r,
          ingredients: r.ingredients.filter((i) => i.packId !== id),
        })),
      })),
    [patch],
  );

  const removeMenuItem = useCallback(
    (id: string) =>
      patch((s) => {
        const removedRecipe = s.dishCostRecipes.find(
          (r) => r.menuItemId === id,
        );
        const removedPackIds = new Set(
          removedRecipe?.ingredients.map((i) => i.packId) ?? [],
        );
        const stillUsed = new Set(
          s.dishCostRecipes
            .filter((r) => r.menuItemId !== id)
            .flatMap((r) => r.ingredients.map((i) => i.packId)),
        );
        return {
          ...s,
          menuItems: s.menuItems.filter((m) => m.id !== id),
          dishCostRecipes: s.dishCostRecipes.filter(
            (r) => r.menuItemId !== id,
          ),
          ingredientPacks: s.ingredientPacks.filter((p) => {
            if (p.ownedByMenuItemId === id) return false;
            if (removedPackIds.has(p.id) && !stillUsed.has(p.id)) return false;
            return true;
          }),
        };
      }),
    [patch],
  );

  const updateStock = useCallback(
    (id: string, stockPatch: Partial<StockItem>) =>
      patch((s) => ({
        ...s,
        stock: s.stock.map((row) =>
          row.id === id ? { ...row, ...stockPatch } : row,
        ),
      })),
    [patch],
  );

  const addStockItem = useCallback(
    (item: StockItem) =>
      patch((s) => ({
        ...s,
        stock: [...s.stock, item],
      })),
    [patch],
  );

  const removeStockItem = useCallback(
    (id: string) =>
      patch((s) => ({
        ...s,
        stock: s.stock.filter((row) => row.id !== id),
        ingredientPacks: s.ingredientPacks.map((p) =>
          p.stockSkuId === id ? { ...p, stockSkuId: "" } : p,
        ),
        menuItems: s.menuItems.map((m) => {
          const nextRecipe = (m.recipe ?? []).filter((r) => r.skuId !== id);
          const clearedSku =
            m.stockSkuId === id ? { stockSkuId: undefined } : {};
          return {
            ...m,
            ...clearedSku,
            recipe: nextRecipe,
          };
        }),
      })),
    [patch],
  );

  const addTable = useCallback(
    (input: { label: string; seats?: number }) => {
      const label = input.label.trim().replace(/\s+/g, " ");
      if (!label) return null;
      const short = tableShortLabel(label);
      if (!short) return null;
      const seats =
        input.seats != null && Number.isFinite(input.seats) && input.seats > 0
          ? Math.floor(input.seats)
          : 4;
      const slug =
        short
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "table";
      // Stamp outside patch so replay stays pure under concurrent updaters.
      const id = `t-${slug}-${Date.now().toString(36)}`;
      let createdId: string | null = null;
      patch((s) => {
        const taken = s.tables.some((t) => {
          const existing = tableShortLabel(t.label).toLowerCase();
          return (
            existing === short.toLowerCase() ||
            t.label.trim().toLowerCase() === label.toLowerCase()
          );
        });
        if (taken) return s;
        const row: TableSeat = {
          id,
          label,
          seats,
          status: "open",
        };
        createdId = id;
        return { ...s, tables: [...s.tables, row] };
      });
      return createdId;
    },
    [patch],
  );

  const removeTable = useCallback(
    (id: string) => {
      let removed = false;
      patch((s) => {
        const row = s.tables.find((t) => t.id === id);
        if (!row) return s;
        // Keep seed T1–T6 — only custom seats are removable.
        if (SEED_TABLE_IDS.has(row.id)) return s;
        if (tableIsBusy(row, s.orders)) return s;
        removed = true;
        return { ...s, tables: s.tables.filter((t) => t.id !== id) };
      });
      return removed;
    },
    [patch],
  );

  const updateStaff = useCallback(
    (id: string, staffPatch: Partial<StaffMember>) =>
      patch((s) => ({
        ...s,
        staff: s.staff.map((row) =>
          row.id === id ? { ...row, ...staffPatch } : row,
        ),
      })),
    [patch],
  );

  const addStaff = useCallback(
    (member: StaffMember) =>
      patch((s) => ({ ...s, staff: [...s.staff, member] })),
    [patch],
  );

  const updateLoginPerson = useCallback(
    async (
      id: string,
      personPatch: Partial<LoginPerson>,
      opts?: { sync?: boolean },
    ): Promise<SessionActionResult> => {
      const previous = stateRef.current;
      patch((s) => {
        const loginPeople = s.loginPeople.map((row) => {
          if (row.id !== id) return row;
          // Owner stays Milan with full access; passcode may be set/changed.
          if (row.id === "st-owner" || row.primaryRole === "owner") {
            const nextPass =
              typeof personPatch.passcode === "string"
                ? personPatch.passcode.trim()
                : row.passcode;
            return normalizeLoginPerson(
              {
                ...row,
                id: "st-owner",
                primaryRole: "owner",
                name: "Milan Lopchan",
                permissions: [...ALL_AREA_PERMISSIONS],
                passcode: nextPass,
                active: true,
              },
              row,
            );
          }
          return normalizeLoginPerson({ ...row, ...personPatch, id: row.id }, row);
        });
        let session = s.session;
        if (session?.staffId === id) {
          const nextPerson = loginPeople.find((p) => p.id === id);
          session = nextPerson ? sessionForPerson(nextPerson) : null;
        }
        return { ...s, loginPeople, session };
      });
      // Await hash sync so Manage Staff "Save passcode" only succeeds when
      // the signed credential cookie was updated (no Cursor identity needed).
      // Callers that bootstrap / await syncCredentials themselves pass { sync: false }.
      if (opts?.sync === false) return { ok: true };
      const result = await syncCredentials();
      if (!result.ok) {
        // Match applySession: do not leave a local passcode that never reached
        // the credential cookie (a later staff sync would otherwise push it).
        commitState(previous);
        try {
          writeOpsToStorage(previous);
        } catch {
          /* ignore */
        }
      }
      return result;
    },
    [commitState, patch, syncCredentials],
  );

  const addLoginPerson = useCallback(
    (input: {
      name: string;
      primaryRole: Exclude<AuthRole, "owner">;
      permissions?: AreaPermission[];
      passcode?: string;
    }) => {
      const name = input.name.trim().replace(/\s+/g, " ");
      if (!name) return null;
      const id = `st-${Date.now().toString(36)}`;
      const person = normalizeLoginPerson({
        id,
        name,
        primaryRole: input.primaryRole,
        permissions: input.permissions,
        passcode: input.passcode ?? "",
        active: true,
      });
      patch((s) => ({ ...s, loginPeople: [...s.loginPeople, person] }));
      void syncCredentials();
      return id;
    },
    [patch, syncCredentials],
  );

  const removeLoginPerson = useCallback(
    (id: string) => {
      let removed = false;
      patch((s) => {
        const row = s.loginPeople.find((p) => p.id === id);
        if (!row) return s;
        if (row.id === "st-owner" || row.primaryRole === "owner") return s;
        removed = true;
        const loginPeople = s.loginPeople.filter((p) => p.id !== id);
        const session =
          s.session?.staffId === id ? null : s.session;
        return { ...s, loginPeople, session };
      });
      if (removed) void syncCredentials();
      return removed;
    },
    [patch, syncCredentials],
  );

  const updateExpenseCategory = useCallback(
    (id: string, catPatch: Partial<ExpenseCategory>) =>
      patch((s) => ({
        ...s,
        expenseCategories: s.expenseCategories.map((c) =>
          c.id === id ? { ...c, ...catPatch } : c,
        ),
      })),
    [patch],
  );

  const addExpenseCategory = useCallback(
    (cat: ExpenseCategory) =>
      patch((s) => ({
        ...s,
        expenseCategories: [...s.expenseCategories, cat],
      })),
    [patch],
  );

  const addExpense = useCallback(
    (expense: Expense) =>
      patch((s) => {
        let vendors = s.vendors;
        if (expense.vendorId && !expense.paid) {
          vendors = vendors.map((v) =>
            v.id === expense.vendorId
              ? { ...v, dues: v.dues + expense.amount }
              : v,
          );
        }
        return { ...s, expenses: [expense, ...s.expenses], vendors };
      }),
    [patch],
  );

  const updateExpense = useCallback(
    (id: string, expensePatch: Partial<Expense>) =>
      patch((s) => ({
        ...s,
        expenses: s.expenses.map((e) =>
          e.id === id ? { ...e, ...expensePatch } : e,
        ),
      })),
    [patch],
  );

  const markExpensePaid = useCallback(
    (id: string) =>
      patch((s) => {
        const expense = s.expenses.find((e) => e.id === id);
        if (!expense || expense.paid) return s;
        let vendors = s.vendors;
        if (expense.vendorId) {
          vendors = vendors.map((v) =>
            v.id === expense.vendorId
              ? { ...v, dues: Math.max(0, v.dues - expense.amount) }
              : v,
          );
        }
        return {
          ...s,
          vendors,
          expenses: s.expenses.map((e) =>
            e.id === id ? { ...e, paid: true } : e,
          ),
        };
      }),
    [patch],
  );

  const updateVendor = useCallback(
    (id: string, vendorPatch: Partial<Vendor>) =>
      patch((s) => ({
        ...s,
        vendors: s.vendors.map((v) =>
          v.id === id ? { ...v, ...vendorPatch } : v,
        ),
      })),
    [patch],
  );

  const addVendor = useCallback(
    (vendor: Vendor) =>
      patch((s) => ({ ...s, vendors: [...s.vendors, vendor] })),
    [patch],
  );

  const payVendorDues = useCallback(
    (id: string, amount?: number) =>
      patch((s) => ({
        ...s,
        vendors: s.vendors.map((v) => {
          if (v.id !== id) return v;
          const pay = amount ?? v.dues;
          return { ...v, dues: Math.max(0, +(v.dues - pay).toFixed(0)) };
        }),
      })),
    [patch],
  );

  const placeOrder = useCallback(
    (input: PlaceOrderInput) => {
      const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
      const orderId = `ord-${stamp}`;
      const ticketId = `kt-${stamp}`;
      const placedAt = nowTime();
      const items = input.lines.map((l) => `${l.name} ×${l.qty}`);
      const source = input.source ?? "waiter";

      let placed = false;
      patch((s) => {
        // Block second send on a busy seat — otherwise orderId overwrite orphans the open bill.
        if (input.table) {
          const seat = s.tables.find((t) => {
            const short = t.label.split(" · ")[0];
            return short === input.table || t.id === input.table;
          });
          if (seat && tableIsBusy(seat, s.orders)) return s;
        }
        const ticket: KitchenTicket = {
          id: ticketId,
          orderId,
          table: input.table,
          type: input.type,
          guest: input.guest,
          waiter:
            input.waiter ??
            (source === "guest"
              ? "Guest QR"
              : (s.session?.displayName ?? s.waiterName)),
          lines: input.lines,
          status: "queued",
          placedAt,
          total: input.total,
          notes: input.notes,
        };
        const order: DemoOrder = {
          id: orderId,
          table: input.table,
          guest: input.guest,
          items,
          lines: input.lines,
          total: input.total,
          status: "new",
          placedAt,
          type: input.type,
          source,
          stockDeducted: false,
        };
        const tables = s.tables.map((t) => {
          if (!input.table) return t;
          const short = t.label.split(" · ")[0];
          if (short !== input.table && t.id !== input.table) return t;
          return { ...t, status: "ordered" as const, orderId };
        });
        placed = true;
        return {
          ...s,
          kitchenTickets: [ticket, ...s.kitchenTickets],
          orders: [order, ...s.orders],
          tables,
        };
      });
      return placed ? orderId : "";
    },
    [patch],
  );

  const placeWaiterOrder = useCallback(
    (input: PlaceOrderInput) => placeOrder({ ...input, source: "waiter" }),
    [placeOrder],
  );

  const placeGuestOrder = useCallback(
    (input: PlaceOrderInput) => placeOrder({ ...input, source: "guest" }),
    [placeOrder],
  );

  const bumpKitchenTicket = useCallback(
    (id: string, status: KitchenTicket["status"]) =>
      patch((s) => {
        const ticket = s.kitchenTickets.find((t) => t.id === id);
        if (!ticket) return s;
        const linkedOrder = s.orders.find(
          (o) =>
            (ticket.orderId && o.id === ticket.orderId) ||
            (!ticket.orderId &&
              o.placedAt === ticket.placedAt &&
              o.guest === ticket.guest),
        );
        const consuming =
          status === "preparing" ||
          status === "ready" ||
          status === "bumped";
        const lines = (
          ticket.lines?.length
            ? ticket.lines
            : (linkedOrder?.lines ?? [])
        ).filter((l) => !l.voided);
        // Require a linked order — otherwise stockDeducted never sticks and
        // Start → Ready → Served would deduct three times.
        const shouldDeduct =
          consuming &&
          !!linkedOrder &&
          lines.length > 0 &&
          !linkedOrder.stockDeducted;
        const stock = shouldDeduct
          ? deductStockForLines(
              s.stock,
              s.menuItems,
              lines,
              s.ingredientPacks,
              s.dishCostRecipes,
            )
          : s.stock;
        const map: Record<string, DemoOrder["status"]> = {
          queued: "new",
          preparing: "preparing",
          ready: "ready",
          bumped: "served",
        };
        return {
          ...s,
          stock,
          kitchenTickets: s.kitchenTickets.map((t) =>
            t.id === id ? { ...t, status } : t,
          ),
          orders: s.orders.map((o) => {
            const linked =
              (ticket.orderId && o.id === ticket.orderId) ||
              (!ticket.orderId &&
                o.placedAt === ticket.placedAt &&
                o.guest === ticket.guest);
            if (!linked) return o;
            return {
              ...o,
              status: map[status] ?? o.status,
              ...(shouldDeduct ? { stockDeducted: true } : {}),
            };
          }),
        };
      }),
    [patch],
  );

  const settleBill = useCallback(
    (orderId: string, method: PayMethod, tip = 0) =>
      patch((s) => {
        const target = s.orders.find((o) => o.id === orderId);
        if (
          !target ||
          target.status === "cancelled" ||
          target.status === "paid"
        ) {
          return s;
        }
        const withTip = { ...target, tip };
        const payable = orderPayableTotal(withTip, s.menuItems, s.settings);
        // Split parts already taken — only book the remainder (no double-count).
        const alreadyCollected = (target.splits ?? [])
          .filter((sp) => sp.paid)
          .reduce((sum, sp) => sum + sp.amount, 0);
        const amount = Math.max(
          0,
          +(payable - alreadyCollected).toFixed(2),
        );
        const orders = s.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "paid" as const,
                payMethod: method,
                tip,
                total: orderSubtotal(o, s.menuItems),
                splits: o.splits?.map((sp) =>
                  sp.paid ? sp : { ...sp, paid: true, payMethod: method },
                ),
              }
            : o,
        );
        const dayClose =
          amount > 0
            ? {
                ...s.dayClose,
                [method]: s.dayClose[method] + amount,
              }
            : s.dayClose;
        const tables = s.tables.map((t) =>
          t.orderId === orderId
            ? { ...t, status: "open" as const, orderId: undefined }
            : t,
        );
        return { ...s, orders, dayClose, tables };
      }),
    [patch],
  );

  const applyDiscount = useCallback(
    (orderId: string, discountPct: number) =>
      patch((s) => ({
        ...s,
        orders: s.orders.map((o) =>
          o.id === orderId
            ? { ...o, discountPct: Math.min(100, Math.max(0, discountPct)) }
            : o,
        ),
      })),
    [patch],
  );

  const voidOrder = useCallback(
    (orderId: string, reason: string) =>
      patch((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (
          !order ||
          order.status === "cancelled" ||
          order.status === "paid" ||
          order.status === "served"
        ) {
          return s;
        }
        const linesToRestore =
          order.stockDeducted && order.lines?.length
            ? order.lines.filter((l) => !l.voided)
            : [];
        const stock = linesToRestore.length
          ? restoreStockForLines(
              s.stock,
              s.menuItems,
              linesToRestore,
              s.ingredientPacks,
              s.dishCostRecipes,
            )
          : s.stock;
        const tables = s.tables.map((t) =>
          t.orderId === orderId
            ? { ...t, status: "open" as const, orderId: undefined }
            : t,
        );
        return {
          ...s,
          stock,
          tables,
          orders: s.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: "cancelled" as const,
                  voidReason: reason,
                  stockDeducted: false,
                  staffConfirmed: false,
                  staffConfirmedAt: undefined,
                  lines: (o.lines ?? []).map((l) => ({
                    ...l,
                    voided: true,
                    voidReason: reason,
                  })),
                }
              : o,
          ),
          kitchenTickets: s.kitchenTickets.map((t) => {
            const linked =
              t.orderId === orderId ||
              (!t.orderId &&
                t.placedAt === order.placedAt &&
                t.guest === order.guest);
            if (!linked) return t;
            return {
              ...t,
              status: "bumped" as const,
              notes: `VOID: ${reason}`,
              staffConfirmed: false,
              staffConfirmedAt: undefined,
            };
          }),
        };
      }),
    [patch],
  );

  const voidLine = useCallback(
    (orderId: string, lineIndex: number, reason: string) =>
      patch((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (
          !order ||
          order.status === "cancelled" ||
          order.status === "paid" ||
          order.status === "served" ||
          !order.lines?.[lineIndex] ||
          order.lines[lineIndex].voided
        ) {
          return s;
        }
        const line = order.lines[lineIndex];
        const stock = order.stockDeducted
          ? restoreStockForLines(
              s.stock,
              s.menuItems,
              [line],
              s.ingredientPacks,
              s.dishCostRecipes,
            )
          : s.stock;
        const lines = order.lines.map((l, i) =>
          i === lineIndex ? { ...l, voided: true, voidReason: reason } : l,
        );
        const active = lines.filter((l) => !l.voided);
        const allVoided = active.length === 0;
        const nextTotal = orderSubtotal({ ...order, lines }, s.menuItems);
        const tables = allVoided
          ? s.tables.map((t) =>
              t.orderId === orderId
                ? { ...t, status: "open" as const, orderId: undefined }
                : t,
            )
          : s.tables;
        return {
          ...s,
          stock,
          tables,
          orders: s.orders.map((o) => {
            if (o.id !== orderId) return o;
            return {
              ...o,
              lines,
              items: active.map((l) => `${l.name} ×${l.qty}`),
              total: nextTotal,
              ...(allVoided
                ? {
                    status: "cancelled" as const,
                    voidReason: reason,
                    stockDeducted: false,
                    staffConfirmed: false,
                    staffConfirmedAt: undefined,
                  }
                : {}),
            };
          }),
          kitchenTickets: s.kitchenTickets.map((t) => {
            const linked =
              t.orderId === orderId ||
              (!t.orderId &&
                t.placedAt === order.placedAt &&
                t.guest === order.guest);
            if (!linked) return t;
            const ticketLines = (t.lines ?? []).map((l, i) =>
              i === lineIndex ? { ...l, voided: true, voidReason: reason } : l,
            );
            if (allVoided) {
              return {
                ...t,
                lines: ticketLines,
                total: 0,
                status: "bumped" as const,
                notes: `VOID: ${reason}`,
                staffConfirmed: false,
                staffConfirmedAt: undefined,
              };
            }
            const voidNote = `Line void: ${line.name}`;
            const notes =
              !t.notes || t.notes.startsWith("VOID") || t.notes.startsWith("Line void")
                ? voidNote
                : `${t.notes} · ${voidNote}`;
            return {
              ...t,
              lines: ticketLines,
              total: nextTotal,
              notes,
            };
          }),
        };
      }),
    [patch],
  );

  const confirmStaffOrder = useCallback(
    (orderId: string) =>
      patch((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (
          !order ||
          order.staffConfirmed ||
          order.status === "cancelled" ||
          order.status === "paid" ||
          order.status === "served"
        ) {
          return s;
        }
        const activeLines = (order.lines ?? []).filter((l) => !l.voided);
        if (activeLines.length === 0) return s;
        const linkedTickets = s.kitchenTickets.filter((t) => {
          const linked =
            t.orderId === orderId ||
            (!t.orderId &&
              t.placedAt === order.placedAt &&
              t.guest === order.guest);
          return linked && t.status !== "bumped";
        });
        if (linkedTickets.length === 0) return s;
        const confirmedAt = nowTime();
        const linkedIds = new Set(linkedTickets.map((t) => t.id));
        return {
          ...s,
          orders: s.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  staffConfirmed: true,
                  staffConfirmedAt: confirmedAt,
                }
              : o,
          ),
          kitchenTickets: s.kitchenTickets.map((t) =>
            linkedIds.has(t.id)
              ? {
                  ...t,
                  staffConfirmed: true,
                  staffConfirmedAt: confirmedAt,
                }
              : t,
          ),
        };
      }),
    [patch],
  );

  const splitBill = useCallback(
    (
      orderId: string,
      mode: "seats" | "amount",
      parts: { label: string; amount?: number; seats?: number }[],
    ) =>
      patch((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (!order) return s;
        const payable = orderPayableTotal(order, s.menuItems, s.settings);
        let splits: BillSplit[] = [];
        if (mode === "seats") {
          const totalSeats =
            parts.reduce((sum, p) => sum + (p.seats ?? 1), 0) || 1;
          splits = parts.map((p, i) => {
            const seats = p.seats ?? 1;
            return {
              id: `split-${orderId}-${i}`,
              label: p.label,
              seats,
              amount: +((payable * seats) / totalSeats).toFixed(2),
              paid: false,
            };
          });
        } else {
          splits = parts.map((p, i) => ({
            id: `split-${orderId}-${i}`,
            label: p.label,
            amount: +(p.amount ?? 0).toFixed(2),
            paid: false,
          }));
        }
        return {
          ...s,
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, splits } : o,
          ),
        };
      }),
    [patch],
  );

  const paySplitPart = useCallback(
    (orderId: string, splitId: string, method: PayMethod) =>
      patch((s) => {
        const order = s.orders.find((o) => o.id === orderId);
        if (!order?.splits || order.status === "paid") return s;
        const part = order.splits.find((sp) => sp.id === splitId);
        if (!part || part.paid) return s;
        const splits = order.splits.map((sp) =>
          sp.id === splitId ? { ...sp, paid: true, payMethod: method } : sp,
        );
        const allPaid = splits.every((sp) => sp.paid);
        const dayClose = {
          ...s.dayClose,
          [method]: s.dayClose[method] + part.amount,
        };
        const tables = allPaid
          ? s.tables.map((t) =>
              t.orderId === orderId
                ? { ...t, status: "open" as const, orderId: undefined }
                : t,
            )
          : s.tables;
        return {
          ...s,
          dayClose,
          tables,
          orders: s.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  splits,
                  status: allPaid ? ("paid" as const) : o.status,
                  payMethod: allPaid ? method : o.payMethod,
                }
              : o,
          ),
        };
      }),
    [patch],
  );

  const clockIn = useCallback(
    (staffId: string) =>
      patch((s) => {
        const opsDate = s.dayClose.date;
        const member = s.staff.find((m) => m.id === staffId);
        const time = nowTime();
        const scheduled = scheduledStartFor(member);
        const late = minutesBetween(scheduled, time) > 5;
        const existing = s.attendance.find(
          (a) => a.staffId === staffId && a.date === opsDate,
        );
        const record: AttendanceRecord = {
          id: existing?.id ?? `att-${staffId}-${Date.now()}`,
          staffId,
          date: opsDate,
          clockIn: time,
          clockOut: undefined,
          scheduledStart: scheduled,
          status: late ? "late" : "working",
        };
        const attendance = existing
          ? s.attendance.map((a) => (a.id === existing.id ? record : a))
          : [record, ...s.attendance];
        return {
          ...s,
          attendance,
          staff: s.staff.map((m) =>
            m.id === staffId ? { ...m, presentToday: true } : m,
          ),
        };
      }),
    [patch],
  );

  const clockOut = useCallback(
    (staffId: string) =>
      patch((s) => {
        const opsDate = s.dayClose.date;
        const time = nowTime();
        return {
          ...s,
          attendance: s.attendance.map((a) => {
            if (a.staffId !== staffId || a.date !== opsDate) return a;
            const wasLate = a.status === "late";
            return {
              ...a,
              clockOut: time,
              status: wasLate ? "late" : "on-time",
            };
          }),
        };
      }),
    [patch],
  );

  const closeDay = useCallback(
    (opts?: { auto?: boolean }) =>
      patch((s) => {
        if (s.dayClose.closed) return s;
        const record = buildDayRecord(s, {
          auto: opts?.auto,
          closedAt: kathmanduTime(),
        });
        return {
          ...s,
          dayHistory: upsertDayHistory(s.dayHistory, record),
          costTargets: applyClosedDayToCostTargets(
            s.costTargets,
            record.date,
            record.sales,
          ),
          dayClose: {
            ...s.dayClose,
            cash: record.cash,
            esewa: record.esewa,
            khalti: record.khalti,
            expenses: record.expenses,
            closed: true,
            closedAt: record.closedAt,
            autoClosed: !!opts?.auto,
          },
        };
      }),
    [patch],
  );

  const reopenDay = useCallback(
    () =>
      patch((s) => {
        if (!s.dayClose.closed) return s;
        const date = s.dayClose.date;
        const record = s.dayHistory.find((h) => h.date === date);
        return {
          ...s,
          dayHistory: s.dayHistory.filter((h) => h.date !== date),
          costTargets: record
            ? removeClosedDayFromCostTargets(
                s.costTargets,
                record.date,
                record.sales,
              )
            : s.costTargets,
          dayClose: {
            ...s.dayClose,
            closed: false,
            closedAt: undefined,
            autoClosed: undefined,
          },
        };
      }),
    [patch],
  );

  const resetDemo = useCallback(() => {
    const session = stateRef.current.session;
    const next = { ...structuredClone(mergeSeedBaseline()), session };
    try {
      clearLegacyOpsKeys();
      writeOpsToStorage(next);
    } catch {
      /* ignore quota / private mode */
    }
    // Force a shared push even if seed matches a prior pull.
    lastSharedJsonRef.current = "";
    commitState(next);
    if (session && serverSyncedRef.current) {
      void pushSharedBoardNow();
    }
  }, [commitState, pushSharedBoardNow]);

  const payableTotal = useCallback(
    (order: DemoOrder) =>
      orderPayableTotal(order, state.menuItems, state.settings),
    [state.menuItems, state.settings],
  );

  // Cheap live chips stay eager; heavy Cost/Reports rows defer while typing.
  const deferredState = useDeferredValue(state);

  const liveMetrics = useMemo(() => {
    const sale = todaySale(state.orders, state.menuItems, state.settings);
    const opsKharcha = todayKharcha(
      state.expenses.filter((e) => !isOverheadExpenseId(e.id)),
      state.dayClose.date,
    );
    const dailyOh = dailyOverheadShare(state.monthlyOverheads);
    const kharcha = +(opsKharcha + dailyOh).toFixed(2);
    const lowStock = state.stock.filter((s) => stockAlertLevel(s) !== "ok");
    const criticalStock = state.stock.filter(
      (s) => stockAlertLevel(s) === "critical",
    );
    return {
      sale,
      kharcha,
      profit: sale - kharcha,
      marginPct: profitMarginPct(sale, kharcha),
      split: paySplit(state.orders, state.menuItems, state.settings),
      lowStock,
      criticalStock,
      vendorDues: state.vendors.reduce((sum, v) => sum + v.dues, 0),
      unpaidExpenses: state.expenses
        .filter((e) => !e.paid)
        .reduce((sum, e) => sum + e.amount, 0),
      // Vendor-linked unpaid expenses already bump vendor.dues — count once.
      payablesTotal:
        state.vendors.reduce((sum, v) => sum + v.dues, 0) +
        state.expenses
          .filter((e) => !e.paid && !e.vendorId && !isOverheadExpenseId(e.id))
          .reduce((sum, e) => sum + e.amount, 0),
      takeawayOpen: state.kitchenTickets.filter(
        (t) => t.type === "takeaway" && t.status !== "bumped",
      ).length,
      monthlyTarget: monthlyTargetProgress(state.costTargets, sale, {
        dayClosed: state.dayClose.closed,
      }),
    };
  }, [
    state.orders,
    state.menuItems,
    state.settings,
    state.expenses,
    state.dayClose.date,
    state.dayClose.closed,
    state.monthlyOverheads,
    state.stock,
    state.vendors,
    state.kitchenTickets,
    state.costTargets,
  ]);

  const deferredSale = useMemo(() => {
    if (deferredState === state) return liveMetrics.sale;
    return todaySale(
      deferredState.orders,
      deferredState.menuItems,
      deferredState.settings,
    );
  }, [deferredState, state, liveMetrics.sale]);

  const costMetrics = useMemo(() => {
    const monthlyOh = deferredState.monthlyOverheads.reduce(
      (s, o) => s + overheadLineAmount(o),
      0,
    );
    const volumeEst = estimateMonthlyDishVolume({
      orders: deferredState.orders,
      dayHistory: deferredState.dayHistory,
      menu: deferredState.menuItems,
      mtdSalesSeed: deferredState.costTargets.mtdSalesSeed,
      // Seed already includes today once the ops day is closed.
      todaySales: deferredState.dayClose.closed ? 0 : deferredSale,
      monthlyOverhead: monthlyOh,
    });
    const overhead = {
      ...overheadSummary(deferredState.monthlyOverheads, volumeEst.volume),
      volumeSource: volumeEst.source,
      volumeRaw: volumeEst.raw,
    };
    return {
      overhead,
      dishCosts: buildDishCostRows(
        deferredState.menuItems,
        deferredState.ingredientPacks,
        deferredState.dishCostRecipes,
        overhead.perUnit,
        overhead.monthly,
      ),
    };
  }, [
    deferredState.orders,
    deferredState.dayHistory,
    deferredState.menuItems,
    deferredState.costTargets.mtdSalesSeed,
    deferredState.dayClose.closed,
    deferredState.monthlyOverheads,
    deferredState.ingredientPacks,
    deferredState.dishCostRecipes,
    deferredSale,
  ]);

  const reportMetrics = useMemo(
    () => ({
      topSellers: topSellers(deferredState.orders, deferredState.menuItems),
      expenseHotspots: expenseHotspots(
        deferredState.expenses,
        deferredState.expenseCategories,
      ),
      profitByProduct: profitByProduct(
        deferredState.orders,
        deferredState.menuItems,
      ),
    }),
    [
      deferredState.orders,
      deferredState.menuItems,
      deferredState.expenses,
      deferredState.expenseCategories,
    ],
  );

  const metrics = useMemo(
    () => ({
      ...liveMetrics,
      ...costMetrics,
      ...reportMetrics,
    }),
    [liveMetrics, costMetrics, reportMetrics],
  );

  const value = useMemo<OpsContextValue>(
    () => ({
      state,
      ready,
      enterAs,
      enterAsPerson,
      syncCredentials,
      logout,
      setRole,
      setWaiterName,
      updateSettings,
      updateLoginPerson,
      addLoginPerson,
      removeLoginPerson,
      updateCostTargets,
      updateMonthlyOverhead,
      updateIngredientPack,
      updateDishCostRecipe,
      updateMenuItem,
      updateRecipe,
      addMenuItem,
      addIngredientPack,
      removeIngredientPack,
      removeMenuItem,
      updateStock,
      addStockItem,
      removeStockItem,
      addTable,
      removeTable,
      updateStaff,
      addStaff,
      updateExpenseCategory,
      addExpenseCategory,
      addExpense,
      updateExpense,
      markExpensePaid,
      updateVendor,
      addVendor,
      payVendorDues,
      placeWaiterOrder,
      placeGuestOrder,
      bumpKitchenTicket,
      settleBill,
      applyDiscount,
      voidOrder,
      voidLine,
      confirmStaffOrder,
      splitBill,
      paySplitPart,
      clockIn,
      clockOut,
      closeDay,
      reopenDay,
      resetDemo,
      payableTotal,
      metrics,
    }),
    [
      state,
      ready,
      enterAs,
      enterAsPerson,
      syncCredentials,
      logout,
      setRole,
      setWaiterName,
      updateSettings,
      updateLoginPerson,
      addLoginPerson,
      removeLoginPerson,
      updateCostTargets,
      updateMonthlyOverhead,
      updateIngredientPack,
      updateDishCostRecipe,
      updateMenuItem,
      updateRecipe,
      addMenuItem,
      addIngredientPack,
      removeIngredientPack,
      removeMenuItem,
      updateStock,
      addStockItem,
      removeStockItem,
      addTable,
      removeTable,
      updateStaff,
      addStaff,
      updateExpenseCategory,
      addExpenseCategory,
      addExpense,
      updateExpense,
      markExpensePaid,
      updateVendor,
      addVendor,
      payVendorDues,
      placeWaiterOrder,
      placeGuestOrder,
      bumpKitchenTicket,
      settleBill,
      applyDiscount,
      voidOrder,
      voidLine,
      confirmStaffOrder,
      splitBill,
      paySplitPart,
      clockIn,
      clockOut,
      closeDay,
      reopenDay,
      resetDemo,
      payableTotal,
      metrics,
    ],
  );

  return <OpsContext.Provider value={value}>{children}</OpsContext.Provider>;
}

export function useOps() {
  const ctx = useContext(OpsContext);
  if (!ctx) throw new Error("useOps must be used within OpsProvider");
  return ctx;
}

export function useSession(): AuthSession | null {
  return useOps().state.session;
}
