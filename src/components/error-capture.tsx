"use client";

import { useEffect } from "react";

/**
 * Light client error bridge → /api/errors → Sentry/GlitchTip when DSN set.
 * No SDK dependency; no-op path when the server has no SENTRY_DSN.
 */
export function ErrorCapture() {
  useEffect(() => {
    function report(payload: {
      name: string;
      message: string;
      stack?: string;
      extra?: Record<string, unknown>;
    }) {
      void fetch("/api/errors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          ...payload,
          url:
            typeof window !== "undefined" ? window.location.href : undefined,
        }),
      }).catch(() => {
        /* ignore */
      });
    }

    function onError(event: ErrorEvent) {
      const err = event.error;
      report({
        name: err instanceof Error ? err.name : "Error",
        message:
          err instanceof Error
            ? err.message
            : event.message || "Unhandled error",
        stack: err instanceof Error ? err.stack : undefined,
      });
    }

    function onRejection(event: PromiseRejectionEvent) {
      const reason = event.reason;
      if (reason instanceof Error) {
        report({
          name: reason.name,
          message: reason.message,
          stack: reason.stack,
        });
        return;
      }
      report({
        name: "UnhandledRejection",
        message: String(reason ?? "rejection"),
      });
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
