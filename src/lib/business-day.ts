import {
  type OpsState,
  applyClosedDayToCostTargets,
  buildDayRecord,
  freshDayClose,
  kathmanduDate,
  kathmanduHour,
  kathmanduTime,
  monthKeyFromDate,
  normalizeCostTargets,
  pruneBumpedKitchenTickets,
  pruneSettledOrders,
  releaseTablesForOrders,
  rollCostTargetsToDate,
  upsertDayHistory,
} from "@/lib/demo-data";

export function applyAutoClose(prev: OpsState, now = new Date()): OpsState {
  const today = kathmanduDate(now);
  const hour = kathmanduHour(now);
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
      closedAt: kathmanduTime(now),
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
