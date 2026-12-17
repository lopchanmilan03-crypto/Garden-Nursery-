import type { AuthSession, OpsState } from "@/lib/demo-data";
import { toSharedOpsState, type SharedOpsState } from "@/lib/ops-shared";

function isOwnerSession(session: AuthSession): boolean {
  return session.role === "owner" || session.staffId === "st-owner";
}

/** True when the session may call shared-board write APIs at all. */
export function canWriteOpsBoard(session: AuthSession): boolean {
  if (isOwnerSession(session)) return true;
  return session.permissions.some(
    (p) => p === "employee" || p === "kitchen" || p === "cashier",
  );
}

/**
 * Apply an incoming board write under the caller's role.
 * Owner may replace the full snapshot. Other roles may only update the
 * floor fields their areas need; owner-only config (payment QR, salaries,
 * menu, roster, …) always stays on the existing server row.
 */
export function applyRoleScopedWrite(
  existing: SharedOpsState,
  incoming: SharedOpsState,
  session: AuthSession,
): SharedOpsState {
  if (isOwnerSession(session)) {
    return toSharedOpsState(incoming as OpsState);
  }

  const perms = new Set(session.permissions);
  const next: SharedOpsState = {
    ...existing,
    session: null,
    role: existing.role,
    waiterName: "",
  };

  if (perms.has("employee")) {
    next.orders = incoming.orders;
    next.kitchenTickets = incoming.kitchenTickets;
    next.tables = incoming.tables;
    next.attendance = incoming.attendance;
  }
  if (perms.has("kitchen")) {
    next.kitchenTickets = incoming.kitchenTickets;
    next.orders = incoming.orders;
    next.stock = incoming.stock;
  }
  if (perms.has("cashier")) {
    next.orders = incoming.orders;
    next.tables = incoming.tables;
    next.dayClose = incoming.dayClose;
  }

  // Defense in depth: never accept owner-only keys from non-owner sessions.
  next.settings = existing.settings;
  next.loginPeople = existing.loginPeople;
  next.menuItems = existing.menuItems;
  next.ingredientPacks = existing.ingredientPacks;
  next.dishCostRecipes = existing.dishCostRecipes;
  next.monthlyOverheads = existing.monthlyOverheads;
  next.costTargets = existing.costTargets;
  next.expenses = existing.expenses;
  next.expenseCategories = existing.expenseCategories;
  next.vendors = existing.vendors;
  next.staff = existing.staff;
  next.dayHistory = existing.dayHistory;
  next.monthly = existing.monthly;

  return toSharedOpsState(next as OpsState);
}

/**
 * Trim sensitive owner fields for non-owner reads (salaries / passcodes).
 * Floor devices still get orders, kitchen, stock, and menu needed to operate.
 */
export function projectOpsForSession(
  state: SharedOpsState,
  session: AuthSession,
): SharedOpsState {
  if (isOwnerSession(session)) return state;
  return {
    ...state,
    loginPeople: state.loginPeople.map((p) => ({ ...p, passcode: "" })),
    monthlyOverheads: state.monthlyOverheads.map((o) =>
      o.kind === "salary"
        ? { ...o, monthlyAmount: 0, payPerStaff: 0 }
        : o,
    ),
    // Hide Owner inbox from floor devices (alerts still fire server-side).
    settings: {
      ...state.settings,
      alertEmail: undefined,
    },
  };
}
