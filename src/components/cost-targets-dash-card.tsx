"use client";

import { useOps } from "@/lib/ops-store";
import { formatNpr } from "@/lib/utils";

/** Compact monthly target card for Owner Dash (kept separate so Cost panel can lazy-load). */
export function CostTargetsDashCard({ onOpen }: { onOpen: () => void }) {
  const { metrics, state } = useOps();
  const t = metrics.monthlyTarget;
  const tea = metrics.dishCosts.find((d) => d.menuItemId === "chiya");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full rounded-2xl bg-white p-4 text-left ring-1 ring-[var(--garden-leaf)]/10 active:scale-[0.99]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-[var(--garden-deep)]">
          Cost / Targets
        </p>
        <span className="text-xs font-semibold text-[var(--garden-leaf)]">
          Edit →
        </span>
      </div>
      <p className="mt-1 text-[11px] text-[var(--garden-ink)]/45">
        {state.costTargets.shopName}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--garden-fog)]">
        <div
          className="h-full rounded-full bg-[var(--garden-deep)]"
          style={{ width: `${t.pct}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
        {t.pct}% of {formatNpr(t.target)} · need{" "}
        <span className="font-semibold text-[var(--garden-deep)]">
          {formatNpr(t.remaining)}
        </span>
      </p>
      {tea ? (
        <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
          Chiya true cost {formatNpr(tea.trueCost)} · profit{" "}
          {formatNpr(tea.profitPerUnit)}/cup
        </p>
      ) : null}
    </button>
  );
}
