"use client";

import { useEffect } from "react";

/** Registers /sw.js once so the app is installable (Add to Home Screen). */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          // Pick up garden-ops-v11 shell cache without waiting for a revisit.
          void reg.update();
        })
        .catch(() => {
          /* ignore — offline SW is best-effort */
        });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
