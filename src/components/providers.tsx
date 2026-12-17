"use client";

import { ErrorCapture } from "@/components/error-capture";
import { OpsProvider } from "@/lib/ops-store";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <OpsProvider>
      <ErrorCapture />
      {children}
    </OpsProvider>
  );
}
