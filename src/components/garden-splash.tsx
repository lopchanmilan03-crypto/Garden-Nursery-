"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { BrandMark } from "@/components/brand-mark";
import { restaurant } from "@/lib/demo-data";
import { cn } from "@/lib/utils";

/** Keep cold-open short — long splash felt like a hung phone boot. */
const SPLASH_MS = 900;
const EXIT_MS = 280;
export const SPLASH_SESSION_KEY = "garden-splash-seen";

function subscribeNoop() {
  return () => {};
}

type GardenSplashProps = {
  onDone: () => void;
};

/** Full-bleed cold-open intro — logo scale-in, soft steam, leaf shimmer. */
export function GardenSplash({ onDone }: GardenSplashProps) {
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const [exiting, setExiting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const exitingRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedRef = useRef(false);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      /* private mode / blocked storage */
    }
    onDone();
  }

  function beginExit() {
    if (finished.current || exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    if (autoTimer.current) {
      clearTimeout(autoTimer.current);
      autoTimer.current = null;
    }
    if (exitTimer.current) {
      clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
    if (reducedRef.current) {
      finish();
      return;
    }
    exitTimer.current = setTimeout(finish, EXIT_MS);
  }

  // Focus + auto-dismiss only after portal is in the DOM.
  useEffect(() => {
    if (!mounted) return;

    reducedRef.current = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    rootRef.current?.focus();

    const delay = reducedRef.current ? 120 : SPLASH_MS;
    autoTimer.current = setTimeout(() => {
      beginExit();
    }, delay);

    return () => {
      if (autoTimer.current) clearTimeout(autoTimer.current);
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- portal-mount timers + focus
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-label={`${restaurant.name} welcome`}
      aria-modal="true"
      className={cn(
        "garden-splash fixed inset-0 z-[110] flex cursor-pointer flex-col items-center justify-center overflow-hidden",
        exiting && "garden-splash--exit",
      )}
      onClick={beginExit}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
          e.preventDefault();
          beginExit();
        }
      }}
      tabIndex={0}
    >
      <div className="garden-splash__atmosphere pointer-events-none absolute inset-0" />
      <div className="garden-splash__veil leaf-veil pointer-events-none absolute inset-0 opacity-40" />

      <div className="garden-splash__stage relative flex flex-col items-center px-6">
        <div className="garden-splash__mark-wrap relative">
          <span className="garden-splash__shimmer" aria-hidden />
          <BrandMark
            // ≤160 uses garden-mark-128.png (~21KB) instead of 285KB master.
            size={128}
            priority
            decorative={false}
            className="garden-splash__mark shadow-[0_16px_48px_rgba(15,46,31,0.28)]"
          />
          <span className="garden-splash__steam garden-splash__steam--1" aria-hidden />
          <span className="garden-splash__steam garden-splash__steam--2" aria-hidden />
          <span className="garden-splash__steam garden-splash__steam--3" aria-hidden />
        </div>

        <p className="garden-splash__wordmark mt-7 font-[family-name:var(--font-display)] text-[1.85rem] leading-none tracking-tight text-[var(--garden-deep)]">
          {restaurant.name}
        </p>
        <p className="garden-splash__hint mt-3 text-[10px] uppercase tracking-[0.28em] text-[var(--garden-leaf)]">
          Tap to continue
        </p>
      </div>
    </div>,
    document.body,
  );
}

/** True when this browser session has already shown the splash. */
export function hasSeenSplash(): boolean {
  try {
    return sessionStorage.getItem(SPLASH_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}
