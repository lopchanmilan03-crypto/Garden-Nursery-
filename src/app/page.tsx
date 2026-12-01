"use client";

import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  GardenSplash,
  hasSeenSplash,
} from "@/components/garden-splash";
import { PhoneShell } from "@/components/phone-nav";
import {
  DEMO_ROLE_PASSCODES,
  ROLE_HOME,
  checkRolePasscode,
  mergeRolePasscodes,
  restaurant,
  roleProfiles,
  roleRequiresPasscode,
  type AuthRole,
} from "@/lib/demo-data";
import { useOps } from "@/lib/ops-store";
import { cn } from "@/lib/utils";

const tones: Record<
  AuthRole,
  "gold" | "deep" | "leaf" | "moss"
> = {
  owner: "gold",
  staff: "deep",
  kitchen: "leaf",
  cashier: "moss",
};

const labels: Record<AuthRole, string> = {
  owner: "Owner",
  staff: "Staff",
  kitchen: "Kitchen",
  cashier: "Cashier",
};

type PasscodeRole = Exclude<AuthRole, "owner">;

export default function LoginPage() {
  const { enterAs, logout, state, ready } = useOps();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [splashDismissed, setSplashDismissed] = useState(false);
  const [pendingRole, setPendingRole] = useState<PasscodeRole | null>(null);
  const [passcode, setPasscode] = useState("");
  const navigating = useRef(false);
  /** Blocks auto-continue into a role after history-back / bfcache restore. */
  const historyReturn = useRef(false);
  const passcodeInputRef = useRef<HTMLInputElement>(null);

  // Derive splash from ready + session + sessionStorage — no effect setState.
  const showSplash =
    ready &&
    !state.session &&
    !splashDismissed &&
    !hasSeenSplash();

  const rolePasscodes = mergeRolePasscodes(
    state.settings.rolePasscodes,
    DEMO_ROLE_PASSCODES,
  );

  // iOS edge-swipe / bfcache restores this page with navigating/busy stuck true
  // and a leftover role session — role taps no-op until force-quit. Clear that.
  useEffect(() => {
    function unlockRolePicker() {
      historyReturn.current = true;
      navigating.current = false;
      setBusy(false);
      setError("");
      setPendingRole(null);
      setPasscode("");
      void logout();
    }

    function onPageShow(e: PageTransitionEvent) {
      if (e.persisted) unlockRolePicker();
    }

    function onPopState() {
      unlockRolePicker();
    }

    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", onPopState);
    };
  }, [logout]);

  // Fresh visit to `/` with an existing session → continue into that role.
  // Skip after history-back so the role picker stays usable.
  useEffect(() => {
    if (!ready || !state.session || navigating.current || historyReturn.current) {
      return;
    }
    navigating.current = true;
    const href = ROLE_HOME[state.session.role];
    void enterAs(state.session.role).finally(() => {
      window.location.replace(href);
    });
  }, [ready, state.session, enterAs]);

  useEffect(() => {
    if (!pendingRole) return;
    passcodeInputRef.current?.focus();
  }, [pendingRole]);

  async function completeLogin(role: AuthRole) {
    setBusy(true);
    setError("");
    navigating.current = true;
    historyReturn.current = false;
    try {
      const ok = await enterAs(role);
      if (!ok) {
        navigating.current = false;
        setBusy(false);
        setError("Could not start session — try again");
        return;
      }
      // Replace history so edge-swipe back does not revive a half-session `/`.
      window.location.replace(ROLE_HOME[role]);
    } catch {
      navigating.current = false;
      setBusy(false);
      setError("Could not start session — try again");
    }
  }

  async function pickRole(role: AuthRole) {
    if (busy || navigating.current || showSplash) return;
    setError("");
    if (roleRequiresPasscode(role)) {
      setPendingRole(role as PasscodeRole);
      setPasscode("");
      return;
    }
    await completeLogin(role);
  }

  async function submitPasscode() {
    if (!pendingRole || busy || navigating.current) return;
    if (!checkRolePasscode(pendingRole, passcode, rolePasscodes)) {
      setPasscode("");
      setError("Wrong passcode — try again");
      passcodeInputRef.current?.focus();
      return;
    }
    setPendingRole(null);
    setPasscode("");
    await completeLogin(pendingRole);
  }

  function cancelPasscode() {
    if (busy) return;
    setPendingRole(null);
    setPasscode("");
    setError("");
  }

  if (!ready) {
    return (
      <PhoneShell>
        <p className="flex flex-1 items-center justify-center text-sm opacity-60">
          Loading…
        </p>
      </PhoneShell>
    );
  }

  return (
    <PhoneShell>
      {showSplash ? (
        <GardenSplash onDone={() => setSplashDismissed(true)} />
      ) : null}
      {!showSplash ? (
        <div className="flex min-h-[100svh] flex-col bg-[linear-gradient(180deg,#e8f2ea_0%,var(--garden-sand)_42%)] px-5 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))]">
          <header className="animate-rise pt-2">
            <BrandMark
              size={88}
              priority
              className="mb-4 shadow-[0_8px_24px_rgba(15,46,31,0.12)]"
            />
            <p className="text-[10px] uppercase tracking-[0.28em] text-[var(--garden-leaf)]">
              Staff only · {restaurant.location}
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-[2.35rem] leading-none tracking-tight text-[var(--garden-deep)]">
              {restaurant.name}
            </h1>
            <p className="mt-3 max-w-[18rem] text-sm leading-relaxed text-[var(--garden-ink)]/65">
              Owner taps in. Staff, Kitchen &amp; Cashier enter a passcode.
            </p>
          </header>

          <div className="animate-rise-delay-1 mt-auto flex flex-col gap-3 pb-4">
            {pendingRole ? (
              <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/15">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--garden-leaf)]">
                  Passcode
                </p>
                <p className="mt-1 font-semibold text-[var(--garden-deep)]">
                  Enter as {labels[pendingRole]}
                </p>
                <p className="mt-1 text-xs text-[var(--garden-ink)]/55">
                  Demo seed:{" "}
                  <span className="font-mono">
                    {DEMO_ROLE_PASSCODES[pendingRole]}
                  </span>
                  {" · "}Owner can change in More
                </p>
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitPasscode();
                  }}
                >
                  <input
                    ref={passcodeInputRef}
                    type="password"
                    inputMode="text"
                    autoComplete="current-password"
                    name="role-passcode"
                    value={passcode}
                    disabled={busy}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      if (error) setError("");
                    }}
                    placeholder="Passcode"
                    className="h-12 w-full rounded-xl border border-[var(--garden-leaf)]/20 bg-[var(--garden-fog)]/60 px-3 text-base text-[var(--garden-deep)] outline-none focus:border-[var(--garden-leaf)]"
                  />
                  {error ? (
                    <p className="text-sm text-red-700">{error}</p>
                  ) : null}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={cancelPasscode}
                      className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={busy || !passcode}
                      className="flex min-h-12 items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
                    >
                      Enter
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <>
                {roleProfiles.map((r) => {
                  const tone = tones[r.role];
                  return (
                    <button
                      key={r.role}
                      type="button"
                      disabled={busy}
                      onClick={() => void pickRole(r.role)}
                      className={cn(
                        "flex min-h-[4.75rem] flex-col justify-center rounded-2xl px-5 text-left active:scale-[0.99] disabled:opacity-60",
                        tone === "gold"
                          ? "bg-[var(--garden-gold)] text-[var(--garden-deep)]"
                          : tone === "deep"
                            ? "bg-[var(--garden-deep)] text-white"
                            : tone === "leaf"
                              ? "bg-[var(--garden-leaf)] text-white"
                              : "bg-[var(--garden-moss)] text-white",
                      )}
                    >
                      <span className="text-xl font-semibold">
                        {labels[r.role]}
                      </span>
                      <span
                        className={
                          tone === "gold"
                            ? "mt-1 text-sm opacity-70"
                            : "mt-1 text-sm text-white/75"
                        }
                      >
                        {r.displayName} · {r.hint}
                      </span>
                    </button>
                  );
                })}
                {error ? <p className="text-sm text-red-700">{error}</p> : null}
                <p className="text-center text-[11px] leading-relaxed text-[var(--garden-ink)]/45">
                  Demo codes · Staff{" "}
                  <span className="font-mono">{DEMO_ROLE_PASSCODES.staff}</span>
                  {" · "}Kitchen{" "}
                  <span className="font-mono">
                    {DEMO_ROLE_PASSCODES.kitchen}
                  </span>
                  {" · "}Cashier{" "}
                  <span className="font-mono">
                    {DEMO_ROLE_PASSCODES.cashier}
                  </span>
                </p>
              </>
            )}
          </div>

          <p className="pt-4 text-center text-[11px] text-[var(--garden-ink)]/40">
            Asia/Kathmandu · NPR · local demo
          </p>
        </div>
      ) : null}
    </PhoneShell>
  );
}
