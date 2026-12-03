"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOps } from "@/lib/ops-store";
import { cn } from "@/lib/utils";
import type { AreaPermission, AuthSession } from "@/lib/demo-data";

export type NavTab = {
  href?: string;
  label: string;
  active?: boolean;
  onClick?: () => void;
  logout?: boolean;
};

/**
 * Ops shell width tiers (phone-first):
 * - phone (<md): max-w-md ~448px
 * - tablet / iPad (md): max-w-3xl ~768px
 * - desktop (lg+): max-w-5xl ~1024px
 */
export const opsShellWidth = "max-w-md md:max-w-3xl lg:max-w-5xl";

function defaultTabs(
  session: AuthSession | null,
  pathname: string,
): NavTab[] {
  if (!session) {
    return [{ label: "Out", logout: true }];
  }

  if (session.role === "owner") {
    return [
      {
        href: "/admin",
        label: "Dash",
        active:
          pathname.startsWith("/admin") || pathname.startsWith("/dashboard"),
      },
      {
        href: "/cashier",
        label: "Cashier",
        active: pathname.startsWith("/cashier"),
      },
      {
        href: "/employee",
        label: "Floor",
        active:
          pathname.startsWith("/employee") ||
          pathname.startsWith("/order") ||
          pathname.startsWith("/staff"),
      },
      {
        href: "/kitchen",
        label: "Kitchen",
        active: pathname.startsWith("/kitchen"),
      },
      { label: "Out", logout: true },
    ];
  }

  const perms = new Set<AreaPermission>(session.permissions);
  const tabs: NavTab[] = [];

  if (perms.has("employee")) {
    tabs.push({
      href: "/employee",
      label: "Order",
      active:
        pathname.startsWith("/employee") ||
        pathname.startsWith("/order") ||
        pathname.startsWith("/staff"),
    });
  }
  if (perms.has("kitchen")) {
    tabs.push({
      href: "/kitchen",
      label: "Kitchen",
      active: pathname.startsWith("/kitchen"),
    });
  }
  if (perms.has("cashier")) {
    tabs.push({
      href: "/cashier",
      label: "Cashier",
      active: pathname.startsWith("/cashier"),
    });
  }

  if (tabs.length === 0) {
    tabs.push({
      href: "/",
      label: "Home",
      active: true,
    });
  }

  tabs.push({ label: "Out", logout: true });
  return tabs;
}

export function PhoneNav({
  tone = "light",
  tabs: tabsOverride,
}: {
  tone?: "light" | "dark";
  tabs?: NavTab[];
  className?: string;
}) {
  const pathname = usePathname();
  const { state, logout } = useOps();
  const dark = tone === "dark";
  const tabs = tabsOverride ?? defaultTabs(state.session, pathname);

  async function handleLogout() {
    await logout();
    // Hard replace so iOS/PWA does not restore a bfcache half-session role page.
    window.location.replace("/");
  }

  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur-md",
        dark
          ? "border-white/10 bg-[var(--garden-deep)]/95"
          : "border-[var(--garden-leaf)]/12 bg-[var(--garden-paper)]/97",
      )}
    >
      <div
        className={cn(
          "mx-auto grid w-full",
          opsShellWidth,
          tabs.length === 2
            ? "grid-cols-2"
            : tabs.length === 3
              ? "grid-cols-3"
              : tabs.length === 5
                ? "grid-cols-5"
                : "grid-cols-4",
        )}
      >
        {tabs.map((tab) => {
          if (tab.logout) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={handleLogout}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide",
                  dark ? "text-white/45" : "text-[var(--garden-ink)]/45",
                )}
              >
                <span className="h-1 w-7 rounded-full bg-transparent" />
                {tab.label}
              </button>
            );
          }
          if (tab.onClick) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={tab.onClick}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide",
                  dark
                    ? tab.active
                      ? "text-white"
                      : "text-white/45"
                    : tab.active
                      ? "text-[var(--garden-deep)]"
                      : "text-[var(--garden-ink)]/45",
                )}
              >
                <span
                  className={cn(
                    "h-1 w-7 rounded-full",
                    tab.active ? "bg-[var(--garden-gold)]" : "bg-transparent",
                  )}
                />
                {tab.label}
              </button>
            );
          }
          return (
            <Link
              key={`${tab.href}-${tab.label}`}
              href={tab.href ?? "/"}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-wide",
                dark
                  ? tab.active
                    ? "text-white"
                    : "text-white/45"
                  : tab.active
                    ? "text-[var(--garden-deep)]"
                    : "text-[var(--garden-ink)]/45",
              )}
            >
              <span
                className={cn(
                  "h-1 w-7 rounded-full",
                  tab.active ? "bg-[var(--garden-gold)]" : "bg-transparent",
                )}
              />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Staff ops shell — phone-first, responsive wider frame on md/lg+. */
export function PhoneShell({
  children,
  footer,
  className,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto flex min-h-[100svh] w-full flex-col bg-[#f2f5ef] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_0_0_1px_rgba(15,46,31,0.06)]",
        opsShellWidth,
        className,
      )}
    >
      {/* Solid opaque fill under the iOS status bar — no blur / glass */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] bg-[#f2f5ef]"
        style={{
          height: "env(safe-area-inset-top, 0px)",
          WebkitBackdropFilter: "none",
          backdropFilter: "none",
        }}
      />
      <div className="relative flex flex-1 flex-col">{children}</div>
      {footer}
    </div>
  );
}
