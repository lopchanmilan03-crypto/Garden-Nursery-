// Run from the repository root with npx tsx --test tests/business-day.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { applyAutoClose } from "../src/lib/business-day";
import { createSeedState, freshDayClose, kathmanduDate, type DemoOrder } from "../src/lib/demo-data";

function fixture() {
  const state = createSeedState();
  state.dayClose = freshDayClose("2026-12-31");
  state.dayHistory = [];
  state.settings.dayClosingHour = 0;
  const coffee: DemoOrder = {
    id: "paid-coffee", table: null, guest: "Walk-in", items: ["Coffee"],
    total: 220, status: "paid", payMethod: "cash", placedAt: "17:00", type: "dine-in",
  };
  state.orders = [
    coffee,
    { ...coffee, id: "open", status: "served", payMethod: undefined },
  ];
  return state;
}

test("a fresh board starts on the Kathmandu business date", () => {
  assert.equal(createSeedState().dayClose.date, kathmanduDate());
});

test("midnight archives cash once and carries unpaid bills into the new year", () => {
  const state = fixture();
  const before = new Date("2026-12-31T18:14:59Z");
  const midnight = new Date("2026-12-31T18:15:00Z");
  assert.equal(applyAutoClose(state, before), state);
  const next = applyAutoClose(state, midnight);
  assert.equal(next.dayClose.date, "2027-01-01");
  assert.equal(next.dayClose.cash, 0);
  assert.equal(next.dayHistory.length, 1);
  assert.equal(next.dayHistory[0].date, "2026-12-31");
  assert.equal(next.dayHistory[0].cash, 220);
  assert.equal(next.dayHistory[0].sales, 220);
  assert.deepEqual(next.orders.map(order => order.id), ["open"]);
  assert.equal(applyAutoClose(next, midnight), next);
});

test("a scheduled close followed by rollover does not duplicate sales", () => {
  const state = fixture();
  state.settings.dayClosingHour = 22;
  const closed = applyAutoClose(state, new Date("2026-12-31T16:15:00Z"));
  assert.equal(closed.dayClose.closed, true);
  const next = applyAutoClose(closed, new Date("2026-12-31T18:15:00Z"));
  assert.equal(next.dayHistory.length, 1);
  assert.equal(next.dayHistory[0].sales, 220);
  assert.equal(next.dayClose.closed, false);
});
