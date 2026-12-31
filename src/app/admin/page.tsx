"use client";

import dynamic from "next/dynamic";
import { memo, startTransition, useMemo, useState } from "react";
import { AuthGate } from "@/components/auth-gate";
import { BrandMark } from "@/components/brand-mark";
import { CostTargetsDashCard } from "@/components/cost-targets-dash-card";
import {
  CustomerReceipt,
  type CustomerReceiptData,
} from "@/components/customer-receipt";
import { PhoneNav, PhoneShell, type NavTab } from "@/components/phone-nav";
import {
  PaymentQrOwnerEditor,
  PaymentQrSettle,
} from "@/components/payment-qr-panel";
import { SoftNumberInput } from "@/components/soft-number-input";
import {
  attendanceLabel,
  kathmanduDate,
  kathmanduTime,
  majorExpenseCategoryIds,
  orderBillBreakdown,
  seedWeekSeries,
  payMethodLabel,
  stockStatusLabel,
  stockStatusSortRank,
  type PayMethod,
} from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

const panelFallback = (
  <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-[var(--garden-ink)]/50 ring-1 ring-[var(--garden-leaf)]/10">
    Loading…
  </p>
);

const CostTargetsPanel = dynamic(
  () =>
    import("@/components/cost-targets-panel").then((m) => m.CostTargetsPanel),
  { loading: () => panelFallback },
);
const FoodMenuPanel = dynamic(
  () => import("@/components/food-menu-panel").then((m) => m.FoodMenuPanel),
  { loading: () => panelFallback },
);
const StockItemsPanel = dynamic(
  () =>
    import("@/components/stock-items-panel").then((m) => m.StockItemsPanel),
  { loading: () => panelFallback },
);
const TablesPanel = dynamic(
  () => import("@/components/tables-panel").then((m) => m.TablesPanel),
  { loading: () => panelFallback },
);
const ManageStaffPanel = dynamic(
  () =>
    import("@/components/manage-staff-panel").then((m) => m.ManageStaffPanel),
  { loading: () => panelFallback },
);

const tabs = [
  { id: "dash", label: "Dash" },
  { id: "cost", label: "Cost" },
  { id: "food", label: "Food" },
  { id: "bills", label: "Bills" },
  { id: "pay", label: "Payables" },
  { id: "exp", label: "Expenses" },
  { id: "stock", label: "Stock" },
  { id: "tables", label: "Tables" },
  { id: "staff", label: "Attendance" },
  { id: "people", label: "Manage Staff" },
  { id: "reports", label: "Reports" },
  { id: "more", label: "More" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export default function AdminPage() {
  return (
    <AuthGate allow={["owner"]} area="admin">
      <AdminInner />
    </AuthGate>
  );
}

function AdminInner() {
  const {
    state,
    metrics,
    updateSettings,
    addExpense,
    updateExpense,
    markExpensePaid,
    payVendorDues,
    settleBill,
    payableTotal,
    clockIn,
    clockOut,
    closeDay,
    reopenDay,
    resetDemo,
    ready,
  } = useOps();
  const [tab, setTab] = useState<TabId>("dash");
  const [payFor, setPayFor] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [expForm, setExpForm] = useState({
    label: "",
    amount: "",
    categoryId: "exp-rent",
    vendorId: "",
  });
  const [receipt, setReceipt] = useState<CustomerReceiptData | null>(null);

  function goTab(id: TabId) {
    startTransition(() => setTab(id));
  }

  const openBills = useMemo(
    () =>
      state.orders.filter(
        (o) => o.status !== "paid" && o.status !== "cancelled",
      ),
    [state.orders],
  );

  const opsDate = state.dayClose.date;
  const todayAttendance = useMemo(
    () => state.attendance.filter((a) => a.date === opsDate),
    [state.attendance, opsDate],
  );

  const weekChartPoints = useMemo(
    () =>
      seedWeekSeries.map((d, i) =>
        i === seedWeekSeries.length - 1
          ? { ...d, sales: metrics.sale, expenses: metrics.kharcha }
          : d,
      ),
    [metrics.sale, metrics.kharcha],
  );

  const outStockCount = useMemo(
    () => metrics.lowStock.filter((s) => s.qty <= 0).length,
    [metrics.lowStock],
  );

  const navTabs: NavTab[] = [
    {
      label: "Dash",
      active: tab === "dash",
      onClick: () => goTab("dash"),
    },
    {
      label: "Cashier",
      href: "/cashier",
      active: false,
    },
    {
      label: "Stock",
      active: tab === "stock",
      onClick: () => goTab("stock"),
    },
    {
      label: "More",
      active: [
        "bills",
        "pay",
        "exp",
        "cost",
        "food",
        "tables",
        "staff",
        "people",
        "reports",
        "more",
      ].includes(tab),
      onClick: () => goTab("more"),
    },
    { label: "Out", logout: true },
  ];

  if (!ready) {
    return (
      <PhoneShell footer={<PhoneNav tabs={navTabs} />}>
        <p className="flex flex-1 items-center justify-center text-sm opacity-60">
          Loading…
        </p>
      </PhoneShell>
    );
  }

  function addMajorExpense() {
    const amount = Number(expForm.amount);
    if (!expForm.label.trim() || !amount) return;
    addExpense({
      id: `ex-${Date.now()}`,
      categoryId: expForm.categoryId,
      label: expForm.label.trim(),
      amount,
      vendorId: expForm.vendorId || undefined,
      date: state.dayClose.date,
      paid: false,
    });
    setExpForm({
      label: "",
      amount: "",
      categoryId: "exp-rent",
      vendorId: "",
    });
  }

  return (
    <PhoneShell footer={<PhoneNav tabs={navTabs} />}>
      <header className="garden-sticky-header sticky top-0 z-20 border-b border-[var(--garden-leaf)]/10 bg-[#f2f5ef] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={36} decorative={false} />
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-display)] text-xl text-[var(--garden-deep)]">
                Owner
              </p>
              <p className="text-xs text-[var(--garden-ink)]/50">
                {state.session?.displayName} · {opsDate}
              </p>
            </div>
          </div>
          {metrics.lowStock.length > 0 && (
            <button
              type="button"
              onClick={() => goTab("stock")}
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-semibold",
                outStockCount > 0
                  ? "bg-red-100 text-red-900"
                  : "bg-amber-100 text-amber-950",
              )}
            >
              {outStockCount > 0
                ? `${outStockCount} out · ${metrics.lowStock.length - outStockCount} low`
                : `${metrics.lowStock.length} low`}
            </button>
          )}
        </div>
        <div className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => goTab(t.id)}
              className={cn(
                "shrink-0 rounded-xl px-3 py-2 text-xs font-semibold",
                tab === t.id
                  ? "bg-[var(--garden-deep)] text-white"
                  : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5">
          <LiveChip label="Sales" value={formatNpr(metrics.sale)} />
          <LiveChip label="Expenses" value={formatNpr(metrics.kharcha)} />
          <LiveChip label="Profit" value={formatNpr(metrics.profit)} />
          <LiveChip
            label="Payables"
            value={formatNpr(metrics.payablesTotal)}
          />
        </div>
        <p className="mt-1.5 text-center text-[10px] text-[var(--garden-ink)]/45">
          Live · updates as you edit Cost / Expenses / Stock
        </p>
      </header>

      <div className="space-y-3 px-4 pb-24 pt-4">
        {tab === "dash" && (
          <>
            <div className="grid grid-cols-1 gap-2">
              <Stat label="Today sales" value={formatNpr(metrics.sale)} />
              <Stat label="Today expenses" value={formatNpr(metrics.kharcha)} />
              <Stat
                label="Profit · margin"
                value={`${formatNpr(metrics.profit)} · ${metrics.marginPct}%`}
              />
            </div>
            <button
              type="button"
              onClick={() => goTab("more")}
              className="w-full rounded-2xl bg-[var(--garden-fog)] px-4 py-3 text-left text-xs text-[var(--garden-ink)]/65"
            >
              Fresh start · open{" "}
              <span className="font-semibold text-[var(--garden-deep)]">
                More → Reset demo data
              </span>{" "}
              to wipe this device to zero
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Quick
                label="Payables"
                value={formatNpr(metrics.payablesTotal)}
                onClick={() => goTab("pay")}
              />
              <Quick
                label="Cashier"
                value={`${openBills.length} open`}
                onClick={() => {
                  window.location.assign("/cashier");
                }}
              />
              <Quick
                label="Cost / Targets"
                value={`${metrics.monthlyTarget.pct}%`}
                onClick={() => goTab("cost")}
              />
              <Quick
                label="Out / Low"
                value={`${outStockCount} / ${metrics.lowStock.length - outStockCount}`}
                onClick={() => goTab("stock")}
              />
            </div>

            <CostTargetsDashCard onOpen={() => goTab("cost")} />
            {!state.dayClose.closed ? (
              <button
                type="button"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm(
                      "Close today and save sales, expenses, and open bills to day history?",
                    )
                  ) {
                    return;
                  }
                  closeDay();
                }}
                className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-base font-semibold text-white"
              >
                Close day
              </button>
            ) : (
              <div className="rounded-2xl bg-emerald-50 px-4 py-4 text-emerald-950 ring-1 ring-emerald-200/80">
                <p className="text-center text-sm font-medium">
                  Day closed · {state.dayClose.closedAt}
                  {state.dayClose.autoClosed ? " · auto" : ""}
                </p>
                <p className="mt-1 text-center text-xs text-emerald-900/70">
                  Accidental? Reopen clears today’s history snapshot.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      !window.confirm(
                        "Reopen today? This undoes the close and removes today’s day record.",
                      )
                    ) {
                      return;
                    }
                    reopenDay();
                  }}
                  className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                >
                  Undo · Reopen day
                </button>
              </div>
            )}

            <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Past days
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                Closed-day snapshots · Asia/Kathmandu
              </p>
              {state.dayHistory.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--garden-ink)]/50">
                  No closed days yet
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {state.dayHistory.slice(0, 5).map((day) => (
                    <li
                      key={day.date}
                      className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2.5 text-sm"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-[var(--garden-deep)]">
                          {day.date}
                        </span>
                        <span className="tabular-nums font-semibold">
                          {formatNpr(day.sales)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--garden-ink)]/50">
                        Closed {day.closedAt}
                        {day.auto ? " · auto" : ""} · exp{" "}
                        {formatNpr(day.expenses)} · profit{" "}
                        {formatNpr(day.profit)} · {day.openBills} open
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {state.dayHistory.length > 5 ? (
                <button
                  type="button"
                  onClick={() => goTab("more")}
                  className="mt-2 text-xs font-semibold text-[var(--garden-leaf)]"
                >
                  All day history →
                </button>
              ) : null}
            </section>

            <p className="pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--garden-leaf)]">
              At a glance
            </p>

            <SalesExpenseChart points={weekChartPoints} />

            <ReportBlock title="Top sellers">
              {metrics.topSellers.slice(0, 4).map((row, i) => (
                <RankRow
                  key={row.menuItemId}
                  rank={i + 1}
                  name={row.name}
                  meta={`×${row.qty}`}
                  value={formatNpr(row.revenue)}
                  bar={
                    metrics.topSellers[0]
                      ? (row.qty / metrics.topSellers[0].qty) * 100
                      : 0
                  }
                />
              ))}
              <button
                type="button"
                onClick={() => goTab("reports")}
                className="w-full pt-1 text-left text-xs font-semibold text-[var(--garden-leaf)]"
              >
                Full reports →
              </button>
            </ReportBlock>

            <ExpenseBreakdownChart rows={metrics.expenseHotspots.slice(0, 5)} />

            <ReportBlock title="Profit by product">
              {metrics.profitByProduct.slice(0, 4).map((row, i) => (
                <RankRow
                  key={row.menuItemId}
                  rank={i + 1}
                  name={row.name}
                  meta={`${row.marginPct}%`}
                  value={formatNpr(row.profit)}
                  bar={
                    metrics.profitByProduct[0]?.profit
                      ? (row.profit /
                          Math.max(metrics.profitByProduct[0].profit, 1)) *
                        100
                      : 0
                  }
                />
              ))}
            </ReportBlock>

            <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[var(--garden-deep)]">
                  Stock · Out / Low
                </p>
                <button
                  type="button"
                  onClick={() => goTab("stock")}
                  className="text-xs font-semibold text-[var(--garden-leaf)]"
                >
                  Stock →
                </button>
              </div>
              {metrics.lowStock.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--garden-ink)]/50">
                  All items above threshold
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {[...metrics.lowStock]
                    .sort(
                      (a, b) =>
                        stockStatusSortRank(a) - stockStatusSortRank(b),
                    )
                    .slice(0, 6)
                    .map((row) => {
                      const status = stockStatusLabel(row);
                      return (
                        <li
                          key={row.id}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <span className="min-w-0 truncate font-medium">
                            {row.name}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              status === "out"
                                ? "bg-red-100 text-red-900"
                                : "bg-amber-100 text-amber-950",
                            )}
                          >
                            {status === "out" ? "Out" : "Low"} · {row.qty}{" "}
                            {row.unit}
                          </span>
                        </li>
                      );
                    })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-[var(--garden-deep)]">
                  Pay soon
                </p>
                <button
                  type="button"
                  onClick={() => goTab("pay")}
                  className="text-xs font-semibold text-[var(--garden-leaf)]"
                >
                  Payables →
                </button>
              </div>
              <ul className="mt-3 space-y-2">
                {[
                  ...state.vendors
                    .filter((v) => v.dues > 0)
                    .map((v) => ({
                      id: v.id,
                      name: v.name,
                      amount: v.dues,
                      meta: v.category,
                    })),
                  ...state.expenses
                    .filter((e) => !e.paid && !e.vendorId)
                    .map((e) => ({
                      id: e.id,
                      name: e.label,
                      amount: e.amount,
                      meta:
                        state.expenseCategories.find(
                          (c) => c.id === e.categoryId,
                        )?.name ?? e.categoryId,
                    })),
                ]
                  .sort((a, b) => b.amount - a.amount)
                  .slice(0, 4)
                  .map((row) => (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        <span className="font-medium">{row.name}</span>
                        <span className="ml-1 text-[var(--garden-ink)]/45">
                          {row.meta}
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold">
                        {formatNpr(row.amount)}
                      </span>
                    </li>
                  ))}
              </ul>
            </section>
          </>
        )}

        {tab === "cost" && <CostTargetsPanel />}

        {tab === "food" && <FoodMenuPanel />}

        {tab === "bills" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              Billing
            </h2>
            {openBills.length === 0 ? (
              <Empty>No open bills</Empty>
            ) : (
              openBills.map((order) => {
                const due = payableTotal(order);
                const open = payFor === order.id;
                return (
                  <article
                    key={order.id}
                    className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--garden-deep)]">
                          {order.table ?? "Walk-in"} · {order.id}
                        </p>
                        <p className="text-xs text-[var(--garden-ink)]/50">
                          {order.status} · {order.placedAt}
                        </p>
                        <ul className="mt-2 space-y-0.5 text-sm text-[var(--garden-ink)]/70">
                          {order.items.map((item) => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <p className="font-[family-name:var(--font-display)] text-xl">
                        {formatNpr(due)}
                      </p>
                    </div>
                    {!open ? (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold"
                          onClick={() =>
                            setReceipt({
                              orderId: order.id,
                              table: order.table,
                              guest: order.guest,
                              bill: orderBillBreakdown(
                                order,
                                state.menuItems,
                                state.settings,
                              ),
                              paid: false,
                              date: kathmanduDate(),
                              time: kathmanduTime(),
                            })
                          }
                        >
                          Customer bill
                        </button>
                        <button
                          type="button"
                          className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                          onClick={() => setPayFor(order.id)}
                        >
                          Close bill
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2">
                        <PayMethods
                          value={payMethod}
                          onChange={setPayMethod}
                        />
                        <PaymentQrSettle
                          method={payMethod}
                          amount={due}
                          settings={state.settings}
                        />
                        <button
                          type="button"
                          className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-gold)] text-base font-semibold text-[var(--garden-deep)]"
                          onClick={async () => {
                            if (!(await settleBill(order.id, payMethod, 0))) return;
                            setPayFor(null);
                            setReceipt({
                              orderId: order.id,
                              table: order.table,
                              guest: order.guest,
                              bill: orderBillBreakdown(
                                order,
                                state.menuItems,
                                state.settings,
                              ),
                              paid: true,
                              payMethod,
                              date: kathmanduDate(),
                              time: kathmanduTime(),
                            });
                          }}
                        >
                          Confirm {formatNpr(due)}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
            {receipt ? (
              <CustomerReceipt
                data={receipt}
                onClose={() => setReceipt(null)}
              />
            ) : null}
          </>
        )}

        {tab === "pay" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              Payables
            </h2>
            <p className="text-sm text-[var(--garden-ink)]/55">
              Who to pay · how much
            </p>
            {state.vendors
              .filter((v) => v.dues > 0)
              .map((v) => (
                <div
                  key={v.id}
                  className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[var(--garden-deep)]">
                      {v.name}
                    </p>
                    <p className="text-xs text-[var(--garden-ink)]/50">
                      {v.category} · {v.phone}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatNpr(v.dues)}</p>
                    <button
                      type="button"
                      onClick={() => payVendorDues(v.id)}
                      className="mt-1 text-xs font-semibold text-[var(--garden-leaf)]"
                    >
                      Mark paid
                    </button>
                  </div>
                </div>
              ))}
            {state.expenses
              .filter((e) => !e.paid)
              .map((e) => {
                const cat = state.expenseCategories.find(
                  (c) => c.id === e.categoryId,
                );
                return (
                  <div
                    key={e.id}
                    className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[var(--garden-deep)]">
                        {e.label}
                      </p>
                      <p className="text-xs text-[var(--garden-ink)]/50">
                        {cat?.name ?? e.categoryId} · {e.date}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatNpr(e.amount)}</p>
                      <button
                        type="button"
                        onClick={() => markExpensePaid(e.id)}
                        className="mt-1 text-xs font-semibold text-[var(--garden-leaf)]"
                      >
                        Mark paid
                      </button>
                    </div>
                  </div>
                );
              })}
          </>
        )}

        {tab === "exp" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              Major expenses
            </h2>
            <p className="text-sm text-[var(--garden-ink)]/55">
              Rent · gas · vendor · salary — admin only
            </p>
            <div className="space-y-2 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <input
                className="h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm"
                placeholder="Label"
                value={expForm.label}
                onChange={(e) =>
                  setExpForm((f) => ({ ...f, label: e.target.value }))
                }
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  className="h-11 rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm"
                  placeholder="NPR"
                  value={expForm.amount}
                  onChange={(e) =>
                    setExpForm((f) => ({ ...f, amount: e.target.value }))
                  }
                />
                <select
                  className="h-11 rounded-xl border border-[var(--garden-leaf)]/15 px-2 text-sm"
                  value={expForm.categoryId}
                  onChange={(e) =>
                    setExpForm((f) => ({ ...f, categoryId: e.target.value }))
                  }
                >
                  {state.expenseCategories
                    .filter((c) =>
                      (majorExpenseCategoryIds as readonly string[]).includes(
                        c.id,
                      ),
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <select
                className="h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-2 text-sm"
                value={expForm.vendorId}
                onChange={(e) =>
                  setExpForm((f) => ({ ...f, vendorId: e.target.value }))
                }
              >
                <option value="">No vendor</option>
                {state.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addMajorExpense}
                className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
              >
                Add expense
              </button>
            </div>
            {state.expenses
              .filter((e) =>
                (majorExpenseCategoryIds as readonly string[]).includes(
                  e.categoryId,
                ),
              )
              .map((e) => {
                const cat = state.expenseCategories.find(
                  (c) => c.id === e.categoryId,
                );
                return (
                  <div
                    key={e.id}
                    className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <div className="flex justify-between gap-2">
                      <div>
                        <p className="font-medium">{e.label}</p>
                        <p className="text-xs text-[var(--garden-ink)]/50">
                          {cat?.name} · {e.date} · {e.paid ? "Paid" : "Due"}
                        </p>
                      </div>
                      <SoftNumberInput
                        className="h-10 w-24 rounded-xl border border-[var(--garden-leaf)]/15 px-2 text-right text-sm font-semibold"
                        value={e.amount}
                        onCommit={(n) =>
                          updateExpense(e.id, {
                            amount: Math.max(0, n),
                          })
                        }
                        aria-label={`${e.label} amount`}
                      />
                    </div>
                  </div>
                );
              })}
          </>
        )}

        {tab === "stock" && <StockItemsPanel />}

        {tab === "tables" && <TablesPanel />}

        {tab === "people" && <ManageStaffPanel />}

        {tab === "staff" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              Attendance
            </h2>
            <p className="text-sm text-[var(--garden-ink)]/55">
              Who is on time · hours today
            </p>
            {state.staff.map((member) => {
              const att = todayAttendance.find((a) => a.staffId === member.id);
              const hours =
                att?.clockIn && att.clockOut
                  ? (
                      minutesBetweenSafe(att.clockIn, att.clockOut) / 60
                    ).toFixed(1)
                  : att?.clockIn
                    ? "…"
                    : "—";
              return (
                <div
                  key={member.id}
                  className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                >
                  <div className="flex justify-between gap-2">
                    <div>
                      <p className="font-medium text-[var(--garden-deep)]">
                        {member.name}
                      </p>
                      <p className="text-xs text-[var(--garden-ink)]/50">
                        {member.shift} · {member.role}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "h-fit rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        att?.status === "late"
                          ? "bg-amber-100 text-amber-950"
                          : att?.clockIn
                            ? "bg-emerald-100 text-emerald-950"
                            : "bg-[var(--garden-fog)] text-[var(--garden-ink)]/60",
                      )}
                    >
                      {att ? attendanceLabel(att.status) : "Not in"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[var(--garden-ink)]/55">
                    In {att?.clockIn ?? "—"} · Out {att?.clockOut ?? "—"} ·{" "}
                    {hours}h
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => clockIn(member.id)}
                      className="min-h-11 rounded-xl bg-[var(--garden-fog)] text-sm font-semibold"
                    >
                      Clock in
                    </button>
                    <button
                      type="button"
                      onClick={() => clockOut(member.id)}
                      className="min-h-11 rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                    >
                      Clock out
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === "reports" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              Reports
            </h2>
            <ReportBlock title="Top sellers">
              {metrics.topSellers.map((row, i) => (
                <RankRow
                  key={row.menuItemId}
                  rank={i + 1}
                  name={row.name}
                  meta={`×${row.qty}`}
                  value={formatNpr(row.revenue)}
                  bar={
                    metrics.topSellers[0]
                      ? (row.qty / metrics.topSellers[0].qty) * 100
                      : 0
                  }
                />
              ))}
            </ReportBlock>
            <ReportBlock title="Expense hotspots">
              {metrics.expenseHotspots.map((row, i) => (
                <RankRow
                  key={row.categoryId}
                  rank={i + 1}
                  name={row.name}
                  meta=""
                  value={formatNpr(row.amount)}
                  bar={
                    metrics.expenseHotspots[0]
                      ? (row.amount / metrics.expenseHotspots[0].amount) * 100
                      : 0
                  }
                />
              ))}
            </ReportBlock>
            <ReportBlock title="Profit by product">
              {metrics.profitByProduct.map((row, i) => (
                <RankRow
                  key={row.menuItemId}
                  rank={i + 1}
                  name={row.name}
                  meta={`${row.marginPct}% margin`}
                  value={formatNpr(row.profit)}
                  bar={
                    metrics.profitByProduct[0]?.profit
                      ? (row.profit /
                          Math.max(metrics.profitByProduct[0].profit, 1)) *
                        100
                      : 0
                  }
                />
              ))}
            </ReportBlock>
          </>
        )}

        {tab === "more" && (
          <>
            <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
              More
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["people", "Manage Staff"],
                  ["food", "Food menu"],
                  ["cost", "Cost / Targets"],
                  ["pay", "Payables"],
                  ["exp", "Expenses"],
                  ["tables", "Tables"],
                  ["staff", "Attendance"],
                  ["reports", "Reports"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => goTab(id)}
                  className="flex min-h-14 items-center justify-center rounded-2xl bg-white text-sm font-semibold text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/10"
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="rounded-2xl bg-white px-4 py-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="text-sm font-medium text-[var(--garden-deep)]">
                Bills use menu prices
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                No VAT added — total equals item subtotal (plus tip if any).
              </p>
            </div>
            <PaymentQrOwnerEditor
              value={state.settings.paymentQr}
              onChange={(paymentQr) => updateSettings({ paymentQr })}
            />
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Email alerts
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                Low stock + optional end-of-day sales (Resend). Needs{" "}
                <span className="font-mono">RESEND_API_KEY</span> in app
                secrets — quiet when unset.
              </p>
              <label className="mt-3 block text-[11px] text-[var(--garden-ink)]/50">
                Alert email
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="owner@example.com"
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)]"
                  value={state.settings.alertEmail ?? ""}
                  onChange={(e) =>
                    updateSettings({ alertEmail: e.target.value })
                  }
                />
              </label>
              <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-[var(--garden-deep)]">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--garden-leaf)]"
                  checked={state.settings.emailLowStockAlerts !== false}
                  onChange={(e) =>
                    updateSettings({
                      emailLowStockAlerts: e.target.checked,
                    })
                  }
                />
                Email when stock hits low
              </label>
              <label className="mt-2 flex min-h-11 items-center gap-3 text-sm text-[var(--garden-deep)]">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--garden-leaf)]"
                  checked={Boolean(state.settings.emailDailySalesSummary)}
                  onChange={(e) =>
                    updateSettings({
                      emailDailySalesSummary: e.target.checked,
                    })
                  }
                />
                End-of-day sales summary
              </label>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Uptime monitor
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                Point Better Stack (or any free HTTP monitor) at{" "}
                <span className="font-mono">/api/health</span> — expects 200
                and a database ping. Example:{" "}
                <span className="font-mono break-all">
                  https://your-app-host/api/health
                </span>
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Auto day-close
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                Asia/Kathmandu · snapshots sales, expenses, profit, open bills
              </p>
              <label className="mt-3 block text-[11px] text-[var(--garden-ink)]/50">
                Closing hour (0 = midnight)
                <select
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 px-3 text-sm font-semibold text-[var(--garden-deep)]"
                  value={state.settings.dayClosingHour ?? 0}
                  onChange={(e) =>
                    updateSettings({
                      dayClosingHour: Number(e.target.value),
                    })
                  }
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {h === 0
                        ? "00:00 · midnight"
                        : `${String(h).padStart(2, "0")}:00`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Day history
              </p>
              {state.dayHistory.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--garden-ink)]/50">
                  No closed days yet
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {state.dayHistory.map((day) => (
                    <li
                      key={day.date}
                      className="rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2.5 text-sm"
                    >
                      <div className="flex justify-between gap-2 font-medium">
                        <span>{day.date}</span>
                        <span>{formatNpr(day.sales)}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--garden-ink)]/50">
                        {day.closedAt}
                        {day.auto ? " · auto" : ""} · exp{" "}
                        {formatNpr(day.expenses)} · profit{" "}
                        {formatNpr(day.profit)} · open {day.openBills}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Menu prices
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {state.menuItems.map((m) => (
                  <li key={m.id} className="flex justify-between gap-2">
                    <span className="truncate">{m.name}</span>
                    <span className="font-medium">{formatNpr(m.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                Reset demo data
              </p>
              <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
                Clears this phone’s saved ops (sales, bills, stock qty, expenses,
                day history, payables) back to zero. Keeps menu &amp; pack
                definitions. Uses localStorage key{" "}
                <span className="font-mono">garden-restaurant-ops-v17</span>.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (
                    typeof window !== "undefined" &&
                    window.confirm(
                      "Reset all sales, bills, stock, expenses, and day history to zero on this device?",
                    )
                  ) {
                    resetDemo();
                    goTab("dash");
                  }
                }}
                className="mt-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
              >
                Reset to zero
              </button>
            </div>
          </>
        )}
      </div>
    </PhoneShell>
  );
}

function minutesBetweenSafe(a: string, b: string): number {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return bh * 60 + bm - (ah * 60 + am);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white px-4 py-4 ring-1 ring-[var(--garden-leaf)]/10">
      <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--garden-leaf)]">
        {label}
      </p>
      <p className="mt-1 font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
        {value}
      </p>
    </div>
  );
}

function Quick({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl bg-white px-4 py-4 text-left ring-1 ring-[var(--garden-leaf)]/10 active:scale-[0.99]"
    >
      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--garden-leaf)]">
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold text-[var(--garden-deep)]">
        {value}
      </p>
    </button>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-[var(--garden-ink)]/50 ring-1 ring-[var(--garden-leaf)]/10">
      {children}
    </p>
  );
}

function PayMethods({
  value,
  onChange,
}: {
  value: PayMethod;
  onChange: (m: PayMethod) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(["cash", "esewa", "khalti"] as PayMethod[]).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m)}
          className={cn(
            "min-h-12 rounded-xl text-sm font-semibold",
            value === m
              ? "bg-[var(--garden-deep)] text-white"
              : "bg-[var(--garden-fog)]",
          )}
        >
          {payMethodLabel(m)}
        </button>
      ))}
    </div>
  );
}

function ReportBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
      <p className="font-semibold text-[var(--garden-deep)]">{title}</p>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function RankRow({
  rank,
  name,
  meta,
  value,
  bar,
}: {
  rank: number;
  name: string;
  meta: string;
  value: string;
  bar: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 truncate">
          <span className="mr-2 text-[var(--garden-ink)]/40">{rank}.</span>
          {name}
          {meta ? (
            <span className="ml-1 text-[var(--garden-ink)]/45">{meta}</span>
          ) : null}
        </span>
        <span className="shrink-0 font-semibold">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--garden-fog)]">
        <div
          className="h-full rounded-full bg-[var(--garden-leaf)]"
          style={{ width: `${Math.min(100, Math.max(6, bar))}%` }}
        />
      </div>
    </div>
  );
}

const SalesExpenseChart = memo(function SalesExpenseChart({
  points,
}: {
  points: { label: string; sales: number; expenses: number }[];
}) {
  // Keep last 5 days — fewer DOM bars on the phone shell.
  const shown = points.slice(-5);
  const max = Math.max(...shown.flatMap((p) => [p.sales, p.expenses]), 1);
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-[var(--garden-deep)]">
          Sales vs expenses
        </p>
        <p className="text-[11px] text-[var(--garden-ink)]/45">5 days</p>
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] font-medium">
        <span className="inline-flex items-center gap-1.5 text-[var(--garden-deep)]">
          <span className="h-2 w-2 rounded-full bg-[var(--garden-deep)]" />
          Sales
        </span>
        <span className="inline-flex items-center gap-1.5 text-orange-800">
          <span className="h-2 w-2 rounded-full bg-orange-500" />
          Expenses
        </span>
      </div>
      <div className="mt-3 flex h-24 items-end justify-between gap-2">
        {shown.map((p) => (
          <div
            key={p.label}
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
          >
            <div className="flex h-20 w-full items-end justify-center gap-0.5">
              <div
                className="w-[42%] rounded-t-sm bg-[var(--garden-deep)]"
                style={{
                  height: `${Math.max(4, (p.sales / max) * 100)}%`,
                }}
                title={`Sales ${formatNpr(p.sales)}`}
              />
              <div
                className="w-[42%] rounded-t-sm bg-gradient-to-t from-red-600 to-orange-400"
                style={{
                  height: `${Math.max(4, (p.expenses / max) * 100)}%`,
                }}
                title={`Expenses ${formatNpr(p.expenses)}`}
              />
            </div>
            <span className="text-[10px] font-medium text-[var(--garden-ink)]/50">
              {p.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
});

const ExpenseBreakdownChart = memo(function ExpenseBreakdownChart({
  rows,
}: {
  rows: { categoryId: string; name: string; amount: number }[];
}) {
  const max = rows[0]?.amount || 1;
  const total = rows.reduce((s, r) => s + r.amount, 0) || 1;
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
      <p className="font-semibold text-[var(--garden-deep)]">
        Expense breakdown
      </p>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-[var(--garden-fog)]">
        {rows.map((row, i) => {
          // GR-28 — expense palette stays warm (orange → red).
          const tones = [
            "bg-red-600",
            "bg-orange-500",
            "bg-orange-400",
            "bg-amber-500",
            "bg-red-400",
          ];
          return (
            <div
              key={row.categoryId}
              className={cn("h-full", tones[i % tones.length])}
              style={{ width: `${(row.amount / total) * 100}%` }}
              title={`${row.name} ${formatNpr(row.amount)}`}
            />
          );
        })}
      </div>
      <ul className="mt-3 space-y-2">
        {rows.map((row, i) => (
          <li key={row.categoryId}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate font-medium">{row.name}</span>
              <span className="shrink-0 font-semibold">
                {formatNpr(row.amount)}
              </span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--garden-fog)]">
              <div
                className={cn(
                  "h-full rounded-full",
                  i === 0
                    ? "bg-red-600"
                    : i === 1
                      ? "bg-orange-500"
                      : "bg-orange-400",
                )}
                style={{
                  width: `${Math.min(100, Math.max(6, (row.amount / max) * 100))}%`,
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
});

function LiveChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[var(--garden-fog)]/90 px-1.5 py-1.5 text-center">
      <p className="text-[9px] uppercase tracking-wide text-[var(--garden-ink)]/45">
        {label}
      </p>
      <p className="truncate text-[11px] font-semibold tabular-nums text-[var(--garden-deep)]">
        {value}
      </p>
    </div>
  );
}
