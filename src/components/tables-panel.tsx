"use client";

import { useState } from "react";
import { useOps } from "@/lib/ops-store";
import { cn } from "@/lib/utils";

const fieldClass =
  "h-11 w-full rounded-xl border border-[var(--garden-leaf)]/15 bg-white px-3 text-sm font-semibold text-[var(--garden-deep)]";

/** Owner More → Tables — add / remove seating beyond seed T1–T6. */
export function TablesPanel() {
  const { state, addTable, removeTable } = useOps();
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [removeHint, setRemoveHint] = useState("");

  function submit() {
    const trimmed = label.trim();
    if (!trimmed) {
      setError("Enter a name like T7 or Patio 2");
      return;
    }
    const id = addTable({ label: trimmed });
    if (!id) {
      setError("That table already exists");
      return;
    }
    setLabel("");
    setError("");
    setRemoveHint("");
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-2xl text-[var(--garden-deep)]">
          Tables
        </h2>
        <p className="mt-1 text-sm text-[var(--garden-ink)]/55">
          Floor seats for Staff Order · Walk-in stays separate
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
        <p className="font-semibold text-[var(--garden-deep)]">Add table</p>
        <div className="mt-3 space-y-2">
          <input
            className={fieldClass}
            placeholder="T7 or Patio 2"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              if (error) setError("");
            }}
            aria-label="New table name"
          />
          {error ? (
            <p className="text-xs font-medium text-red-700">{error}</p>
          ) : null}
          <button
            type="button"
            onClick={submit}
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
          >
            Add table
          </button>
        </div>
      </section>

      {removeHint ? (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          {removeHint}
        </p>
      ) : null}

      <ul className="space-y-2">
        {state.tables.map((t) => {
          const short = t.label.split(" · ")[0];
          const busy =
            t.status === "seated" ||
            t.status === "ordered" ||
            Boolean(t.orderId);
          return (
            <li
              key={t.id}
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-[var(--garden-leaf)]/10"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[var(--garden-deep)]">
                  {short}
                </p>
                <p className="text-[11px] text-[var(--garden-ink)]/45">
                  {t.label !== short ? t.label : `${t.seats} seats`} ·{" "}
                  {t.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const ok = removeTable(t.id);
                  if (!ok) {
                    setRemoveHint(
                      busy
                        ? `${short} has an open order — clear it first`
                        : `Could not remove ${short}`,
                    );
                    return;
                  }
                  setRemoveHint("");
                }}
                className={cn(
                  "min-h-10 rounded-xl px-3 text-xs font-semibold",
                  busy
                    ? "text-[var(--garden-ink)]/35"
                    : "text-red-700",
                )}
              >
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
