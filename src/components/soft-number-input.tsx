"use client";

import {
  useEffect,
  useState,
  type InputHTMLAttributes,
} from "react";

/**
 * Number field that allows empty while typing; empty → 0 on blur.
 * Commits on every valid keystroke so Dash metrics update live.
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

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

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
            if (Number.isFinite(n)) onCommit(n);
          }
        }
      }}
      onBlur={(e) => {
        setFocused(false);
        if (text === "" || text === "-" || text === "." || text === "-.") {
          onCommit(0);
          setText("0");
        } else {
          const n = Number(text);
          onCommit(Number.isFinite(n) ? n : 0);
        }
        rest.onBlur?.(e);
      }}
    />
  );
}
