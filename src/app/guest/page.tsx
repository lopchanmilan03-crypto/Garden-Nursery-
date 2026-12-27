"use client";

import { useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { GuestGamePopup } from "@/components/guest-game-popup";
import { PhoneShell } from "@/components/phone-nav";
import { restaurant, seedMenuItems } from "@/lib/demo-data";
import { formatNpr } from "@/lib/utils";

const PREVIEW_IDS = [
  "filter-coffee",
  "chiya",
  "espresso",
  "cafe-latte",
] as const;

export default function GuestPreviewPage() {
  const [popupOpen, setPopupOpen] = useState(true);
  const items = PREVIEW_IDS.map((id) =>
    seedMenuItems.find((item) => item.id === id),
  ).filter((item): item is NonNullable<typeof item> => !!item);

  return (
    <PhoneShell>
      <div className="flex min-h-[100svh] flex-col bg-[linear-gradient(180deg,#e8f2ea_0%,var(--garden-sand)_42%)] px-5 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <header className="pt-2">
          <BrandMark
            size={72}
            priority
            className="mb-3 shadow-[0_8px_24px_rgba(15,46,31,0.12)]"
          />
          <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--garden-leaf)]">
            Guest preview · {restaurant.location}
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-[2.15rem] leading-none tracking-tight text-[var(--garden-deep)]">
            {restaurant.name}
          </h1>
          <p className="mt-2 text-sm text-[var(--garden-ink)]/60">
            {restaurant.tagline}. Local preview of a game popup. Staff ops
            screens stay unchanged.
          </p>
        </header>

        <section className="mt-6 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/15">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--garden-leaf)]">
            Short menu · NPR
          </p>
          <ul className="mt-3 space-y-3">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 border-b border-[var(--garden-fog)] pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <p className="font-semibold text-[var(--garden-deep)]">
                    {item.name}
                  </p>
                  <p className="text-xs text-[var(--garden-ink)]/55">
                    {item.description}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-semibold text-[var(--garden-deep)]">
                  {formatNpr(item.price)}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-[var(--garden-ink)]/45">
            {restaurant.hours} · prices unchanged
          </p>
        </section>

        <button
          type="button"
          onClick={() => setPopupOpen(true)}
          className="mt-5 flex min-h-12 items-center justify-center rounded-2xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
        >
          Play for a preview perk
        </button>

        <p className="mt-auto pt-6 text-center text-[11px] text-[var(--garden-ink)]/40">
          Asia/Kathmandu · NPR · local guest preview
        </p>
      </div>

      {popupOpen ? (
        <GuestGamePopup onClose={() => setPopupOpen(false)} />
      ) : null}
    </PhoneShell>
  );
}
