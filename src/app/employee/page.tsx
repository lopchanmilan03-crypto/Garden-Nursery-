"use client";

import { useMemo, useState } from "react";
import { AuthGate } from "@/components/auth-gate";
import { BrandMark } from "@/components/brand-mark";
import {
  CustomerReceipt,
  type CustomerReceiptData,
} from "@/components/customer-receipt";
import { PaymentQrSettle } from "@/components/payment-qr-panel";
import {
  PhoneNav,
  PhoneShell,
  opsShellWidth,
  type NavTab,
} from "@/components/phone-nav";
import {
  attendanceLabel,
  kathmanduDate,
  kathmanduTime,
  menuCategories,
  orderBillBreakdown,
  payMethodLabel,
  stockAlertLevel,
  tableIsBusy,
  type PayMethod,
} from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

type Tab = "order" | "stock" | "shift" | "bills";
type Step = "seat" | "menu" | "done";

export default function EmployeePage() {
  return (
    <AuthGate allow={["staff", "owner"]} area="employee">
      <EmployeeInner />
    </AuthGate>
  );
}

function EmployeeInner() {
  const {
    state,
    placeWaiterOrder,
    settleBill,
    payableTotal,
    voidOrder,
    voidLine,
    confirmStaffOrder,
    clockIn,
    clockOut,
    metrics,
    ready,
    addTable,
  } = useOps();
  const [tab, setTab] = useState<Tab>("order");
  const [step, setStep] = useState<Step>("seat");
  const [tableId, setTableId] = useState<string | "walk-in">("walk-in");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [category, setCategory] = useState("all");
  const [orderId, setOrderId] = useState("");
  const [orderTotal, setOrderTotal] = useState(0);
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [paid, setPaid] = useState(false);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CustomerReceiptData | null>(null);
  const [fixNote, setFixNote] = useState("");
  const [addingTable, setAddingTable] = useState(false);
  const [newTableLabel, setNewTableLabel] = useState("");
  const [tableAddError, setTableAddError] = useState("");

  const staffId = state.session?.staffId ?? "st-sita";
  const opsDate = state.dayClose.date;
  /** Owner (and Cashier on /cashier) settle — Staff takes orders only. */
  const canCollectPay = state.session?.role === "owner";
  const myAttendance = state.attendance.find(
    (a) => a.staffId === staffId && a.date === opsDate,
  );

  const lines = useMemo(
    () =>
      Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .map(([menuItemId, qty]) => {
          const item = state.menuItems.find((m) => m.id === menuItemId)!;
          return { item, qty };
        }),
    [cart, state.menuItems],
  );
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.qty, 0);
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  const filtered =
    category === "all"
      ? state.menuItems
      : state.menuItems.filter((m) => m.category === category);

  const seatLabel =
    tableId === "walk-in"
      ? "Walk-in"
      : (state.tables.find((t) => t.id === tableId)?.label ?? tableId);

  const openBills = useMemo(
    () =>
      state.orders.filter(
        (o) => o.status !== "paid" && o.status !== "cancelled",
      ),
    [state.orders],
  );

  const sentOrder = useMemo(
    () => state.orders.find((o) => o.id === orderId) ?? null,
    [state.orders, orderId],
  );
  const sentLines = sentOrder?.lines ?? [];
  const sentActive = sentLines.filter((l) => !l.voided);
  const sentCancelled = sentOrder?.status === "cancelled";
  const sentConfirmed = Boolean(sentOrder?.staffConfirmed);
  const sentLocked =
    sentOrder?.status === "paid" ||
    sentOrder?.status === "served" ||
    paid;
  /** Void until kitchen serves / paid — still allowed after staff confirm. */
  const canVoidSent = Boolean(orderId) && !sentCancelled && !sentLocked;
  /** Edit (void+resend) only before staff confirms the ticket. */
  const canEditSent = canVoidSent && !sentConfirmed;
  const canConfirmSent =
    canVoidSent && !sentConfirmed && sentActive.length > 0;
  const sentDue = sentOrder ? payableTotal(sentOrder) : orderTotal;

  const onShift = state.attendance.filter(
    (a) =>
      a.date === opsDate &&
      a.clockIn &&
      !a.clockOut &&
      (a.status === "working" || a.status === "late"),
  );

  const navTabs: NavTab[] = [
    {
      label: "Order",
      active: tab === "order",
      onClick: () => setTab("order"),
    },
    {
      label: "Stock",
      active: tab === "stock",
      onClick: () => setTab("stock"),
    },
    {
      label: "Shift",
      active: tab === "shift",
      onClick: () => setTab("shift"),
    },
    { label: "Out", logout: true },
  ];

  function bump(id: string, delta: number) {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      const copy = { ...prev };
      if (!next) delete copy[id];
      else copy[id] = next;
      return copy;
    });
  }

  async function sendOrder() {
    if (!lines.length) return;
    const seat =
      tableId === "walk-in"
        ? null
        : state.tables.find((t) => t.id === tableId) ?? null;
    if (seat && tableIsBusy(seat, state.orders)) {
      setFixNote("Table already has an open order — settle or void first");
      return;
    }
    const tableCode = seat ? seat.label.split(" · ")[0] : null;
    const id = await placeWaiterOrder({
      table: tableCode,
      type: "dine-in",
      guest: tableCode ? `Table · ${tableCode}` : "Walk-in",
      lines: lines.map((l) => ({
        menuItemId: l.item.id,
        name: l.item.name,
        qty: l.qty,
      })),
      total: subtotal,
      source: "waiter",
      waiter: state.session?.displayName,
    });
    if (!id) {
      setFixNote("Order not confirmed. Check the kitchen board before resending.");
      return;
    }
    const draft = {
      id,
      table: tableCode,
      guest: tableCode ? `Table · ${tableCode}` : "Walk-in",
      items: lines.map((l) => `${l.item.name} ×${l.qty}`),
      lines: lines.map((l) => ({
        menuItemId: l.item.id,
        name: l.item.name,
        qty: l.qty,
      })),
      total: subtotal,
      status: "new" as const,
      placedAt: "",
      type: "dine-in" as const,
    };
    setOrderId(id);
    setOrderTotal(payableTotal(draft));
    setCart({});
    setStep("done");
    setPaid(false);
    setFixNote("");
  }

  function resetOrder() {
    setStep("menu");
    setCart({});
    setOrderId("");
    setOrderTotal(0);
    setPaid(false);
    setFixNote("");
    setCategory("all");
  }

  function voidSentLine(index: number) {
    if (!canVoidSent) return;
    voidLine(orderId, index, "Wrong item — staff");
    setFixNote("Line removed · kitchen board updated");
  }

  function voidSentOrder() {
    if (!canVoidSent) return;
    voidOrder(orderId, "Wrong order — staff");
    setOrderTotal(0);
    setFixNote("Order voided · kitchen cleared · stock restored if started");
  }

  function editSentOrder() {
    if (!canEditSent) return;
    const nextCart: Record<string, number> = {};
    for (const line of sentActive) {
      nextCart[line.menuItemId] =
        (nextCart[line.menuItemId] ?? 0) + line.qty;
    }
    voidOrder(orderId, "Staff edit — resend");
    setCart(nextCart);
    setOrderId("");
    setOrderTotal(0);
    setPaid(false);
    setFixNote("");
    setStep("menu");
  }

  function confirmSentOrder() {
    if (!canConfirmSent) return;
    confirmStaffOrder(orderId);
    setFixNote("Confirmed · kitchen sees verified ticket");
  }

  if (!ready) {
    return (
      <PhoneShell footer={<PhoneNav tabs={navTabs} />}>
        <p className="flex flex-1 items-center justify-center text-sm opacity-60">
          Loading…
        </p>
      </PhoneShell>
    );
  }

  const showCartBar = tab === "order" && step === "menu";

  return (
    <PhoneShell
      footer={
        showCartBar ? (
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--garden-leaf)]/12 bg-[var(--garden-paper)]/97 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
            <div
              className={cn(
                "mx-auto flex w-full items-center gap-3 px-4 py-3",
                opsShellWidth,
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[var(--garden-ink)]/50">
                  {itemCount} items · {seatLabel}
                </p>
                <p className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
                  {formatNpr(subtotal)}
                </p>
              </div>
              <button
                type="button"
                disabled={!itemCount}
                onClick={sendOrder}
                className="flex h-14 min-w-[8.5rem] items-center justify-center rounded-2xl bg-[var(--garden-deep)] px-5 text-base font-semibold text-white disabled:opacity-40"
              >
                Send
              </button>
            </div>
          </div>
        ) : (
          <PhoneNav tabs={navTabs} />
        )
      }
    >
      <header className="garden-sticky-header sticky top-0 z-20 border-b border-[var(--garden-leaf)]/10 bg-[#f2f5ef] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={36} decorative={false} />
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-display)] text-xl text-[var(--garden-deep)]">
                Staff
              </p>
              <p className="text-xs text-[var(--garden-ink)]/50">
                {state.session?.displayName}
              </p>
            </div>
          </div>
          {metrics.lowStock.length > 0 && tab !== "stock" && (
            <button
              type="button"
              onClick={() => setTab("stock")}
              className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold text-amber-950"
            >
              {metrics.lowStock.length} finishing
            </button>
          )}
        </div>
      </header>

      <div className={cn("px-4 pt-4", showCartBar ? "pb-28" : "pb-24")}>
        {tab === "order" && step === "seat" && (
          <section>
            <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
              Table
            </h1>
            <button
              type="button"
              onClick={() => setTableId("walk-in")}
              className={cn(
                "mt-4 flex min-h-14 w-full items-center rounded-2xl px-4 text-left text-base font-semibold",
                tableId === "walk-in"
                  ? "bg-[var(--garden-deep)] text-white"
                  : "bg-white text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/12",
              )}
            >
              Walk-in / counter
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {state.tables.map((t) => {
                const short = t.label.split(" · ")[0];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTableId(t.id)}
                    className={cn(
                      "flex min-h-14 items-center justify-center rounded-2xl px-3 text-base font-semibold",
                      tableId === t.id
                        ? "bg-[var(--garden-deep)] text-white"
                        : "bg-white text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/12",
                    )}
                  >
                    {short}
                  </button>
                );
              })}
            </div>
            {addingTable ? (
              <div className="mt-3 space-y-2 rounded-2xl bg-white p-3 ring-1 ring-[var(--garden-leaf)]/12">
                <p className="text-sm font-semibold text-[var(--garden-deep)]">
                  Add table
                </p>
                <input
                  className="h-12 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-[var(--garden-fog)] px-3 text-base font-semibold text-[var(--garden-deep)]"
                  placeholder="T7 or Patio 2"
                  value={newTableLabel}
                  onChange={(e) => {
                    setNewTableLabel(e.target.value);
                    if (tableAddError) setTableAddError("");
                  }}
                  aria-label="New table name"
                  autoFocus
                />
                {tableAddError ? (
                  <p className="text-xs font-medium text-red-700">
                    {tableAddError}
                  </p>
                ) : null}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = newTableLabel.trim();
                      if (!trimmed) {
                        setTableAddError("Enter a name like T7 or Patio 2");
                        return;
                      }
                      const id = addTable({ label: trimmed });
                      if (!id) {
                        setTableAddError("That table already exists");
                        return;
                      }
                      setTableId(id);
                      setNewTableLabel("");
                      setTableAddError("");
                      setAddingTable(false);
                    }}
                    className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                  >
                    Save table
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTable(false);
                      setNewTableLabel("");
                      setTableAddError("");
                    }}
                    className="min-h-12 rounded-xl px-4 text-sm font-medium text-[var(--garden-leaf)]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingTable(true)}
                className="mt-3 flex min-h-12 w-full items-center justify-center rounded-2xl border border-dashed border-[var(--garden-leaf)]/30 bg-white text-sm font-semibold text-[var(--garden-leaf)]"
              >
                + Add table
              </button>
            )}
            <button
              type="button"
              onClick={() => setStep("menu")}
              className="mt-6 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-gold)] text-base font-semibold text-[var(--garden-deep)]"
            >
              Next · Menu
            </button>
          </section>
        )}

        {tab === "order" && step === "menu" && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
                Menu
              </h1>
              <button
                type="button"
                onClick={() => setStep("seat")}
                className="min-h-10 rounded-xl px-3 text-sm font-medium text-[var(--garden-leaf)]"
              >
                {seatLabel} ✎
              </button>
            </div>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              <Chip
                active={category === "all"}
                onClick={() => setCategory("all")}
                label="All"
              />
              {menuCategories.map((c) => (
                <Chip
                  key={c.id}
                  active={category === c.id}
                  onClick={() => setCategory(c.id)}
                  label={c.label}
                />
              ))}
            </div>
            <ul className="mt-3 space-y-2">
              {filtered.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl bg-white px-3 py-3 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[var(--garden-deep)]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[var(--garden-leaf)]">
                        {formatNpr(item.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!qty}
                        onClick={() => bump(item.id, -1)}
                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-xl font-medium disabled:opacity-30"
                      >
                        −
                      </button>
                      <span className="w-6 text-center tabular-nums text-base font-semibold">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => bump(item.id, 1)}
                        className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-xl font-medium text-white"
                      >
                        +
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {tab === "order" && step === "done" && (
          <section>
            <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
              {sentCancelled ? "Order voided" : "Sent to kitchen"}
            </h1>
            <p className="mt-1 text-sm text-[var(--garden-ink)]/60">
              {orderId} · {seatLabel}
              {sentCancelled
                ? " — cleared from kitchen"
                : " — live on kitchen board"}
            </p>

            <ul className="mt-4 space-y-2 rounded-2xl bg-white p-3 ring-1 ring-[var(--garden-leaf)]/10">
              {sentLines.length === 0 ? (
                <li className="px-1 py-3 text-center text-sm text-[var(--garden-ink)]/50">
                  No lines on this order
                </li>
              ) : (
                sentLines.map((line, index) => {
                  const unit =
                    state.menuItems.find((m) => m.id === line.menuItemId)
                      ?.price ?? 0;
                  const lineTotal = unit * line.qty;
                  return (
                    <li
                      key={`${line.menuItemId}-${index}`}
                      className={cn(
                        "flex items-center gap-2 rounded-xl px-2 py-2",
                        line.voided && "opacity-45",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate font-medium text-[var(--garden-deep)]",
                            line.voided && "line-through",
                          )}
                        >
                          {line.name} ×{line.qty}
                        </p>
                        <p className="text-sm tabular-nums text-[var(--garden-leaf)]">
                          {formatNpr(lineTotal)}
                          {line.voided ? " · voided" : ""}
                        </p>
                      </div>
                      {!line.voided && canVoidSent ? (
                        <button
                          type="button"
                          onClick={() => voidSentLine(index)}
                          className="min-h-11 shrink-0 rounded-xl bg-[var(--garden-fog)] px-3 text-sm font-semibold text-[var(--garden-deep)]"
                        >
                          Void
                        </button>
                      ) : null}
                    </li>
                  );
                })
              )}
              {sentActive.length > 0 ? (
                <li className="flex items-center justify-between border-t border-[var(--garden-leaf)]/10 px-2 pt-3 text-sm font-semibold text-[var(--garden-deep)]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatNpr(sentDue)}</span>
                </li>
              ) : null}
            </ul>

            {fixNote ? (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-950">
                {fixNote}
              </p>
            ) : null}

            {canVoidSent ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {canEditSent ? (
                  <button
                    type="button"
                    onClick={editSentOrder}
                    className="flex min-h-12 items-center justify-center rounded-2xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)]"
                  >
                    Edit
                  </button>
                ) : (
                  <p className="flex min-h-12 items-center justify-center rounded-2xl bg-[var(--garden-fog)] px-2 text-center text-xs text-[var(--garden-ink)]/55">
                    Edit locked after confirm
                  </p>
                )}
                <button
                  type="button"
                  onClick={voidSentOrder}
                  className="flex min-h-12 items-center justify-center rounded-2xl bg-red-50 text-sm font-semibold text-red-900 ring-1 ring-red-200"
                >
                  Void order
                </button>
              </div>
            ) : sentLocked && !sentCancelled ? (
              <p className="mt-3 rounded-xl bg-[var(--garden-fog)] px-3 py-2 text-center text-xs text-[var(--garden-ink)]/60">
                Too far along to edit — ask kitchen / cashier
              </p>
            ) : null}

            {canConfirmSent ? (
              <button
                type="button"
                onClick={confirmSentOrder}
                className="mt-3 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-leaf)] text-base font-semibold text-white"
              >
                Confirm
              </button>
            ) : sentConfirmed && !sentCancelled && !sentLocked ? (
              <p className="mt-3 rounded-2xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-950 ring-1 ring-emerald-200">
                Confirmed · kitchen notified
                {sentOrder?.staffConfirmedAt
                  ? ` · ${sentOrder.staffConfirmedAt}`
                  : ""}
              </p>
            ) : null}

            {canCollectPay ? (
              !paid && !sentCancelled && sentActive.length > 0 ? (
                <div className="mt-5 space-y-3 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
                  <p className="font-semibold text-[var(--garden-deep)]">
                    Collect now? (or hand to admin)
                  </p>
                  <PayMethods value={payMethod} onChange={setPayMethod} />
                  <PaymentQrSettle
                    method={payMethod}
                    amount={sentDue}
                    settings={state.settings}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!orderId) return;
                      if (!(await settleBill(orderId, payMethod, 0))) return;
                      setPaid(true);
                    }}
                    className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-gold)] text-base font-semibold text-[var(--garden-deep)]"
                  >
                    Pay {formatNpr(sentDue)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("bills")}
                    className="block w-full py-1 text-center text-sm text-[var(--garden-leaf)]"
                  >
                    Leave as open bill
                  </button>
                </div>
              ) : paid ? (
                <p className="mt-5 rounded-2xl bg-emerald-50 px-4 py-5 text-center text-sm text-emerald-950 ring-1 ring-emerald-200">
                  Paid
                </p>
              ) : null
            ) : sentCancelled ? (
              <p className="mt-5 rounded-2xl bg-white px-4 py-5 text-center text-sm text-[var(--garden-ink)]/70 ring-1 ring-[var(--garden-leaf)]/10">
                Nothing for cashier — order voided
                <span className="mt-1 block text-xs text-[var(--garden-ink)]/45">
                  Same table? New order again anytime
                </span>
              </p>
            ) : (
              <p className="mt-5 rounded-2xl bg-white px-4 py-5 text-center text-sm text-[var(--garden-ink)]/70 ring-1 ring-[var(--garden-leaf)]/10">
                Open bill · cashier settles
                <span className="mt-1 block text-xs text-[var(--garden-ink)]/45">
                  Same table? New order again anytime
                </span>
              </p>
            )}
            <button
              type="button"
              onClick={resetOrder}
              className="mt-4 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-base font-semibold text-white"
            >
              New order
            </button>
          </section>
        )}

        {tab === "stock" && (
          <section className="space-y-3">
            <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
              Inventory
            </h1>
            {metrics.criticalStock.length > 0 && (
              <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-900">
                Finishing: {metrics.criticalStock.map((s) => s.name).join(", ")}
              </p>
            )}
            {state.stock.map((row) => {
              const level = stockAlertLevel(row);
              return (
                <div
                  key={row.id}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-4 ring-1",
                    level === "critical"
                      ? "ring-red-300 bg-red-50/50"
                      : level === "low"
                        ? "ring-amber-300 bg-amber-50/40"
                        : "ring-[var(--garden-leaf)]/10",
                  )}
                >
                  <div>
                    <p className="font-medium text-[var(--garden-deep)]">
                      {row.name}
                    </p>
                    <p className="text-xs text-[var(--garden-ink)]/50">
                      {level === "ok"
                        ? "OK"
                        : level === "low"
                          ? "Low"
                          : "Finishing"}
                    </p>
                  </div>
                  <p className="text-lg font-semibold tabular-nums">
                    {row.qty}{" "}
                    <span className="text-xs font-normal opacity-50">
                      {row.unit}
                    </span>
                  </p>
                </div>
              );
            })}
          </section>
        )}

        {tab === "shift" && (
          <section className="space-y-3">
            <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
              My shift
            </h1>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
              <p className="font-semibold text-[var(--garden-deep)]">
                {state.session?.displayName}
              </p>
              <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
                {myAttendance
                  ? attendanceLabel(myAttendance.status)
                  : "Not clocked in"}
                {myAttendance?.clockIn
                  ? ` · in ${myAttendance.clockIn}`
                  : ""}
                {myAttendance?.clockOut
                  ? ` · out ${myAttendance.clockOut}`
                  : ""}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => clockIn(staffId)}
                  className="min-h-14 rounded-2xl bg-[var(--garden-fog)] text-sm font-semibold"
                >
                  Clock in
                </button>
                <button
                  type="button"
                  onClick={() => clockOut(staffId)}
                  className="min-h-14 rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                >
                  Clock out
                </button>
              </div>
            </div>
            <p className="text-sm font-medium text-[var(--garden-leaf)]">
              On shift now
            </p>
            {onShift.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-[var(--garden-ink)]/50 ring-1 ring-[var(--garden-leaf)]/10">
                Nobody clocked in
              </p>
            ) : (
              onShift.map((a) => {
                const member = state.staff.find((s) => s.id === a.staffId);
                return (
                  <div
                    key={a.id}
                    className="flex justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <span className="font-medium">
                      {member?.name ?? a.staffId}
                    </span>
                    <span className="text-sm text-[var(--garden-ink)]/50">
                      {a.clockIn} · {attendanceLabel(a.status)}
                    </span>
                  </div>
                );
              })
            )}
          </section>
        )}

        {tab === "bills" && (
          <section className="space-y-3">
            <h1 className="font-[family-name:var(--font-display)] text-[1.75rem] text-[var(--garden-deep)]">
              Open bills
            </h1>
            {openBills.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-8 text-center text-sm text-[var(--garden-ink)]/50 ring-1 ring-[var(--garden-leaf)]/10">
                No open bills
              </p>
            ) : (
              openBills.map((order) => {
                const due = payableTotal(order);
                const open = payFor === order.id;
                return (
                  <article
                    key={order.id}
                    className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--garden-deep)]">
                          {order.table ?? "Walk-in"}
                        </p>
                        <p className="text-xs text-[var(--garden-ink)]/50">
                          {order.status}
                        </p>
                      </div>
                      <p className="font-[family-name:var(--font-display)] text-xl">
                        {formatNpr(due)}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)]"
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
                      {canCollectPay ? (
                        !open ? (
                          <button
                            type="button"
                            className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                            onClick={() => setPayFor(order.id)}
                          >
                            Take payment
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-leaf)]"
                            onClick={() => setPayFor(null)}
                          >
                            Cancel
                          </button>
                        )
                      ) : (
                        <p className="flex min-h-12 items-center justify-center text-center text-xs text-[var(--garden-ink)]/50">
                          Cashier settles
                        </p>
                      )}
                    </div>
                    {canCollectPay && open ? (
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
                    ) : null}
                  </article>
                );
              })
            )}
          </section>
        )}
      </div>

      {receipt ? (
        <CustomerReceipt data={receipt} onClose={() => setReceipt(null)} />
      ) : null}
    </PhoneShell>
  );
}

function Chip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-full px-4 py-2.5 text-sm font-medium",
        active
          ? "bg-[var(--garden-deep)] text-white"
          : "bg-white text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/12",
      )}
    >
      {label}
    </button>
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
              : "bg-[var(--garden-fog)] text-[var(--garden-deep)]",
          )}
        >
          {payMethodLabel(m)}
        </button>
      ))}
    </div>
  );
}
