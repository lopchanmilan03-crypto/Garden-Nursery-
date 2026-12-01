"use client";

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";

/** Longer than a keystroke burst so Cost/Expenses typing does not thrash ops. */
const COMMIT_MS = 320;

function commitSoft(n: number, onCommit: (n: number) => void) {
  // Keep the input responsive; metrics/storage catch up in a transition.
  startTransition(() => onCommit(n));
}

/**
 * Number field that allows empty while typing; empty → 0 on blur.
 * Debounces commits while typing so Dash/metrics stay live without thrashing.
 */
export function SoftNumberInput({
  value,
  onCommit,
  className,
  ...rest
}: {
  value: number;
  onCommit: (n: number) => void;
  className?: string;
} & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type" | "onCommit"
>) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(String(value));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<number | null>(null);
  const onCommitRef = useRef(onCommit);

  useEffect(() => {
    onCommitRef.current = onCommit;
  }, [onCommit]);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  function flushPending() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next = pending.current;
    pending.current = null;
    // Hide/unmount must land in stateRef before OpsProvider’s sync flush —
    // call onCommit directly (not startTransition).
    if (next != null) onCommitRef.current(next);
  }

  // Flush typed-but-uncommitted values on unmount / PWA background / refresh
  // so monthly overhead (and other soft fields) land in ops storage.
  // Capture phase runs before OpsProvider’s storage flush on the same events.
  useEffect(() => {
    function onHide() {
      if (document.visibilityState === "hidden") flushPending();
    }
    window.addEventListener("pagehide", flushPending, true);
    document.addEventListener("visibilitychange", onHide, true);
    return () => {
      window.removeEventListener("pagehide", flushPending, true);
      document.removeEventListener("visibilitychange", onHide, true);
      flushPending();
    };
  }, []);

  function scheduleCommit(n: number) {
    pending.current = n;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const next = pending.current;
      pending.current = null;
      if (next != null) commitSoft(next, onCommitRef.current);
    }, COMMIT_MS);
  }

  function flushCommit(n: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    commitSoft(n, onCommitRef.current);
  }

  return (
    <input
      {...rest}
      inputMode="decimal"
      className={className}
      value={focused ? text : String(value)}
      onFocus={(e) => {
        setFocused(true);
        setText(String(value));
        rest.onFocus?.(e);
      }}
      onChange={(e) => {
        const v = e.target.value;
        if (v === "" || v === "-" || /^-?\d*\.?\d*$/.test(v)) {
          setText(v);
          if (v !== "" && v !== "-" && v !== "." && v !== "-.") {
            const n = Number(v);
            if (Number.isFinite(n)) scheduleCommit(n);
          }
        }
      }}
      onBlur={(e) => {
        setFocused(false);
        if (text === "" || text === "-" || text === "." || text === "-.") {
          flushCommit(0);
          setText("0");
        } else {
          const n = Number(text);
          flushCommit(Number.isFinite(n) ? n : 0);
        }
        rest.onBlur?.(e);
      }}
    />
  );
}
