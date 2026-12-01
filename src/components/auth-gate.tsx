"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PhoneNav, PhoneShell } from "@/components/phone-nav";
import { useOps } from "@/lib/ops-store";
import {
  homeForSession,
  type AreaPermission,
  type AuthRole,
} from "@/lib/demo-data";

/**
 * Gate by area permission from the logged-in person.
 * Owner always passes. `allow` kept for call-site clarity / legacy.
 */
export function AuthGate({
  allow,
  area,
  children,
}: {
  allow?: AuthRole[];
  area: "admin" | AreaPermission;
  children: React.ReactNode;
}) {
  const { state, ready } = useOps();
  const router = useRouter();
  const session = state.session;

  const permitted =
    !!session &&
    (session.role === "owner" ||
      (area !== "admin" && session.permissions.includes(area)));

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      // Soft replace only — Out already hard-replaces after logout finishes.
      // Hard replace here would abort the in-flight cookie DELETE.
      router.replace("/");
      return;
    }
    if (session.role === "owner") return;
    if (area === "admin") {
      router.replace(homeForSession(session));
      return;
    }
    if (!session.permissions.includes(area)) {
      router.replace(homeForSession(session));
    }
  }, [ready, session, area, router]);

  // Silence unused when callers still pass allow={[...]} for readability.
  void allow;

  if (!ready || !session) {
    return (
      <PhoneShell footer={<PhoneNav />}>
        <p className="flex flex-1 items-center justify-center text-sm opacity-60">
          Loading…
        </p>
      </PhoneShell>
    );
  }

  if (!permitted) {
    return (
      <PhoneShell footer={<PhoneNav />}>
        <p className="flex flex-1 items-center justify-center text-sm opacity-60">
          Redirecting…
        </p>
      </PhoneShell>
    );
  }

  return <>{children}</>;
}
