"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import {
  GardenSplash,
  hasSeenSplash,
} from "@/components/garden-splash";
import { PhoneShell } from "@/components/phone-nav";
import {
  ROLE_HINTS,
  ROLE_HOME,
  checkPersonPasscode,
  homeCardNames,
  homeForSession,
  peopleForPrimaryRole,
  personPasscodeIsSet,
  restaurant,
  roleRequiresPasscode,
  type AuthRole,
  type LoginPerson,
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

const ROLE_ORDER: AuthRole[] = ["owner", "staff", "kitchen", "cashier"];

type PasscodeRole = Exclude<AuthRole, "owner">;

export default function LoginPage() {
  const { enterAs, enterAsPerson, logout, state, ready } = useOps();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [splashDismissed, setSplashDismissed] = useState(false);
  const [pendingRole, setPendingRole] = useState<PasscodeRole | null>(null);
  const [pendingPerson, setPendingPerson] = useState<LoginPerson | null>(null);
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

  const people = state.loginPeople;

  const roleCards = useMemo(
    () =>
      ROLE_ORDER.map((role) => ({
        role,
        names: homeCardNames(people, role),
        hint: ROLE_HINTS[role],
      })),
    [people],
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
      setPendingPerson(null);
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
    const href = homeForSession(state.session);
    const staffId = state.session.staffId;
    void enterAsPerson(staffId).then((ok) => {
      if (!ok) {
        navigating.current = false;
        void logout();
        return;
      }
      window.location.replace(href);
    });
  }, [ready, state.session, enterAsPerson, logout]);

  useEffect(() => {
    if (!pendingPerson) return;
    passcodeInputRef.current?.focus();
  }, [pendingPerson]);

  async function completeLoginPerson(person: LoginPerson) {
    setBusy(true);
    setError("");
    navigating.current = true;
    historyReturn.current = false;
    try {
      const ok = await enterAsPerson(person.id);
      if (!ok) {
        navigating.current = false;
        setBusy(false);
        setError("Could not start session — try again");
        return;
      }
      const href =
        person.primaryRole === "owner" || person.id === "st-owner"
          ? ROLE_HOME.owner
          : homeForSession({
              role: person.primaryRole,
              staffId: person.id,
              displayName: person.name,
              permissions: person.permissions,
            });
      window.location.replace(href);
    } catch {
      navigating.current = false;
      setBusy(false);
      setError("Could not start session — try again");
    }
  }

  async function completeOwnerLogin() {
    setBusy(true);
    setError("");
    navigating.current = true;
    historyReturn.current = false;
    try {
      const ok = await enterAs("owner");
      if (!ok) {
        navigating.current = false;
        setBusy(false);
        setError("Could not start session — try again");
        return;
      }
      window.location.replace(ROLE_HOME.owner);
    } catch {
      navigating.current = false;
      setBusy(false);
      setError("Could not start session — try again");
    }
  }

  async function pickRole(role: AuthRole) {
    if (busy || navigating.current || showSplash) return;
    setError("");
    if (!roleRequiresPasscode(role)) {
      await completeOwnerLogin();
      return;
    }
    setPendingRole(role);
    setPendingPerson(null);
    setPasscode("");
  }

  function pickPerson(person: LoginPerson) {
    if (busy || navigating.current) return;
    setError("");
    setPendingPerson(person);
    setPasscode("");
  }

  async function submitPasscode() {
    if (!pendingPerson || busy || navigating.current) return;
    if (!personPasscodeIsSet(pendingPerson)) {
      setPasscode("");
      setError("Passcode not set — ask Owner (Manage Staff)");
      passcodeInputRef.current?.focus();
      return;
    }
    if (!checkPersonPasscode(pendingPerson, passcode)) {
      setPasscode("");
      setError("Wrong passcode — try again");
      passcodeInputRef.current?.focus();
      return;
    }
    const person = pendingPerson;
    setPendingRole(null);
    setPendingPerson(null);
    setPasscode("");
    await completeLoginPerson(person);
  }

  function cancelPasscode() {
    if (busy) return;
    if (pendingPerson) {
      setPendingPerson(null);
      setPasscode("");
      setError("");
      return;
    }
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

  const rolePeople =
    pendingRole != null ? peopleForPrimaryRole(people, pendingRole) : [];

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
              Owner taps in. Staff, Kitchen &amp; Cashier pick their name, then
              enter a passcode.
            </p>
          </header>

          <div className="animate-rise-delay-1 mt-auto flex flex-col gap-3 pb-4">
            {pendingPerson ? (
              <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/15">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--garden-leaf)]">
                  Passcode
                </p>
                <p className="mt-1 font-semibold text-[var(--garden-deep)]">
                  {pendingPerson.name}
                </p>
                <p className="mt-1 text-xs text-[var(--garden-ink)]/55">
                  {personPasscodeIsSet(pendingPerson)
                    ? `Enter as ${labels[pendingPerson.primaryRole]}`
                    : "Owner must set this passcode in Manage Staff first."}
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
                    name="person-passcode"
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
            ) : pendingRole ? (
              <div className="rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/15">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--garden-leaf)]">
                  Who is working?
                </p>
                <p className="mt-1 font-semibold text-[var(--garden-deep)]">
                  {labels[pendingRole]}
                </p>
                <p className="mt-1 text-xs text-[var(--garden-ink)]/55">
                  Pick your name, then enter your passcode.
                </p>
                {rolePeople.length === 0 ? (
                  <p className="mt-3 text-sm text-amber-800">
                    No one assigned — Owner can add people in Manage Staff.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {rolePeople.map((person) => (
                      <li key={person.id}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => pickPerson(person)}
                          className="flex min-h-12 w-full items-center justify-between rounded-xl bg-[var(--garden-fog)]/80 px-3 text-left text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
                        >
                          <span>{person.name}</span>
                          <span className="text-[11px] font-medium text-[var(--garden-ink)]/45">
                            {personPasscodeIsSet(person) ? "Passcode" : "Not set"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {error ? (
                  <p className="mt-2 text-sm text-red-700">{error}</p>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={cancelPasscode}
                  className="mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-fog)] text-sm font-semibold text-[var(--garden-deep)] disabled:opacity-60"
                >
                  Back
                </button>
              </div>
            ) : (
              <>
                {roleCards.map((r) => {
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
                        {r.names} · {r.hint}
                      </span>
                    </button>
                  );
                })}
                {error ? <p className="text-sm text-red-700">{error}</p> : null}
                <p className="text-center text-[11px] leading-relaxed text-[var(--garden-ink)]/45">
                  Owner sets people &amp; passcodes in Admin → Manage Staff.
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
