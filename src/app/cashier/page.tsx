"use client";

import { useMemo, useState } from "react";
import { AuthGate } from "@/components/auth-gate";
import { BrandMark } from "@/components/brand-mark";
import {
  CustomerReceipt,
  type CustomerReceiptData,
} from "@/components/customer-receipt";
import { PhoneNav, PhoneShell, type NavTab } from "@/components/phone-nav";
import {
  kathmanduDate,
  kathmanduTime,
  kitchenStatusLabel,
  orderBillBreakdown,
  type DemoOrder,
  payMethodLabel,
  type PayMethod,
} from "@/lib/demo-data";
import { PaymentQrSettle } from "@/components/payment-qr-panel";
import { useOps } from "@/lib/ops-store";
import { cn, formatNpr } from "@/lib/utils";

export default function CashierPage() {
  return (
    <AuthGate allow={["cashier", "owner"]}>
      <CashierInner />
    </AuthGate>
  );
}

function CashierInner() {
  const { state, settleBill, paySplitPart, ready } = useOps();
  const [payFor, setPayFor] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod>("cash");
  const [filter, setFilter] = useState<"all" | "ready">("all");
  const [receipt, setReceipt] = useState<CustomerReceiptData | null>(null);

  const openBills = useMemo(() => {
    const list = state.orders.filter(
      (o) => o.status !== "paid" && o.status !== "cancelled",
    );
    if (filter === "ready") {
      return list.filter(
        (o) => o.status === "ready" || o.status === "served",
      );
    }
    return list;
  }, [state.orders, filter]);

  const role = state.session?.role;
  const navTabs: NavTab[] =
    role === "owner"
      ? [
          { href: "/admin", label: "Dash", active: false },
          { href: "/cashier", label: "Cashier", active: true },
          { href: "/employee", label: "Floor", active: false },
          { href: "/kitchen", label: "Kitchen", active: false },
          { label: "Out", logout: true },
        ]
      : [
          { href: "/cashier", label: "Cashier", active: true },
          { href: "/employee", label: "Order", active: false },
          { label: "Out", logout: true },
        ];

  function buildReceipt(
    order: DemoOrder,
    opts?: { paid?: boolean; payMethod?: PayMethod },
  ): CustomerReceiptData {
    return {
      orderId: order.id,
      table: order.table,
      guest: order.guest,
      bill: orderBillBreakdown(order, state.menuItems, state.settings),
      paid: opts?.paid ?? order.status === "paid",
      payMethod: opts?.payMethod ?? order.payMethod,
      date: kathmanduDate(),
      time: kathmanduTime(),
    };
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

  return (
    <PhoneShell footer={<PhoneNav tabs={navTabs} />}>
      <header className="garden-sticky-header sticky top-0 z-20 border-b border-[var(--garden-leaf)]/10 bg-[#f2f5ef] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={36} decorative={false} />
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-display)] text-xl text-[var(--garden-deep)]">
                Cashier
              </p>
              <p className="text-xs text-[var(--garden-ink)]/50">
                {state.session?.displayName} · menu prices · NPR
              </p>
            </div>
          </div>
          <p className="rounded-full bg-[var(--garden-fog)] px-3 py-1 text-xs font-semibold">
            {openBills.length} open
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-[var(--garden-fog)] p-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "min-h-10 rounded-xl text-xs font-semibold",
              filter === "all"
                ? "bg-[var(--garden-deep)] text-white"
                : "text-[var(--garden-deep)]",
            )}
          >
            All open
          </button>
          <button
            type="button"
            onClick={() => setFilter("ready")}
            className={cn(
              "min-h-10 rounded-xl text-xs font-semibold",
              filter === "ready"
                ? "bg-[var(--garden-deep)] text-white"
                : "text-[var(--garden-deep)]",
            )}
          >
            Ready / served
          </button>
        </div>
      </header>

      <div className="space-y-3 px-4 pb-24 pt-4">
        <p className="text-sm text-[var(--garden-ink)]/60">
          Kitchen items land here automatically — total equals menu prices.
          Open a customer bill to print or share.
        </p>

        {openBills.length === 0 ? (
          <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-[var(--garden-ink)]/50 ring-1 ring-[var(--garden-leaf)]/10">
            No open tables to bill
          </p>
        ) : (
          openBills.map((order) => {
            const bill = orderBillBreakdown(
              order,
              state.menuItems,
              state.settings,
            );
            const open = payFor === order.id;
            const billable =
              order.status === "ready" ||
              order.status === "served" ||
              order.status === "preparing" ||
              order.status === "new";
            return (
              <article
                key={order.id}
                className={cn(
                  "rounded-2xl bg-white p-4 ring-1",
                  order.status === "ready" || order.status === "served"
                    ? "ring-emerald-300/70 bg-emerald-50/30"
                    : "ring-[var(--garden-leaf)]/10",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
                      {order.table ?? "Walk-in"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--garden-ink)]/50">
                      {order.id} · {order.placedAt} ·{" "}
                      {kitchenStatusLabel(order.status)}
                    </p>
                  </div>
                  <p className="font-[family-name:var(--font-display)] text-xl text-[var(--garden-deep)]">
                    {formatNpr(bill.total)}
                  </p>
                </div>

                <ul className="mt-3 space-y-1.5 border-t border-[var(--garden-leaf)]/10 pt-3 text-sm">
                  {bill.lines.length ? (
                    bill.lines.map((line, i) => (
                      <li
                        key={`${line.name}-${i}`}
                        className="flex items-baseline justify-between gap-2"
                      >
                        <span className="min-w-0 truncate">
                          {line.name}{" "}
                          <span className="text-[var(--garden-ink)]/45">
                            ×{line.qty}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums font-medium">
                          {formatNpr(line.lineTotal)}
                        </span>
                      </li>
                    ))
                  ) : (
                    order.items.map((item) => (
                      <li key={item} className="text-[var(--garden-ink)]/70">
                        {item}
                      </li>
                    ))
                  )}
                </ul>

                <div className="mt-3 space-y-1 rounded-xl bg-[var(--garden-fog)]/70 px-3 py-2.5 text-sm">
                  <Row label="Subtotal" value={formatNpr(bill.subtotal)} />
                  {bill.discountAmount > 0 ? (
                    <Row
                      label={`Discount ${bill.discountPct}%`}
                      value={`−${formatNpr(bill.discountAmount)}`}
                    />
                  ) : null}
                  {bill.tip > 0 ? (
                    <Row label="Tip" value={formatNpr(bill.tip)} />
                  ) : null}
                  <Row
                    label="Total"
                    value={formatNpr(bill.total)}
                    strong
                  />
                </div>

                {order.splits?.length ? (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--garden-leaf)]">
                      Split bill
                    </p>
                    {order.splits.map((sp) => (
                      <div
                        key={sp.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-[var(--garden-leaf)]/10"
                      >
                        <span className="text-sm">
                          {sp.label} · {formatNpr(sp.amount)}
                          {sp.paid ? " · paid" : ""}
                        </span>
                        {!sp.paid ? (
                          <button
                            type="button"
                            className="min-h-10 rounded-xl bg-[var(--garden-deep)] px-3 text-xs font-semibold text-white"
                            onClick={() =>
                              paySplitPart(order.id, sp.id, payMethod)
                            }
                          >
                            Take {payMethodLabel(payMethod)}
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)]"
                    onClick={() => setReceipt(buildReceipt(order))}
                  >
                    Customer bill
                  </button>
                  {billable && !order.splits?.every((s) => s.paid) ? (
                    !open ? (
                      <button
                        type="button"
                        className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                        onClick={() => setPayFor(order.id)}
                      >
                        Create bill · Settle
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-leaf)]"
                        onClick={() => setPayFor(null)}
                      >
                        Cancel settle
                      </button>
                    )
                  ) : (
                    <span className="min-h-12" aria-hidden />
                  )}
                </div>

                {open ? (
                  <div className="mt-3 space-y-2">
                    <PayMethods value={payMethod} onChange={setPayMethod} />
                    <PaymentQrSettle
                      method={payMethod}
                      amount={bill.total}
                      settings={state.settings}
                    />
                    <button
                      type="button"
                      className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--garden-gold)] text-base font-semibold text-[var(--garden-deep)]"
                      onClick={() => {
                        settleBill(order.id, payMethod, 0);
                        setPayFor(null);
                        setReceipt(
                          buildReceipt(order, {
                            paid: true,
                            payMethod,
                          }),
                        );
                      }}
                    >
                      Pay {formatNpr(bill.total)}
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {receipt ? (
        <CustomerReceipt data={receipt} onClose={() => setReceipt(null)} />
      ) : null}
    </PhoneShell>
  );
}

function Row({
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
        strong && "pt-1 font-semibold text-[var(--garden-deep)]",
      )}
    >
      <span className={strong ? undefined : "text-[var(--garden-ink)]/60"}>
        {label}
      </span>
      <span className="tabular-nums">{value}</span>
    </div>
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
