"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type GameId = "cups" | "shots" | "wheel";
type Step = "pick" | "play" | "contact" | "prize";

const PLACEHOLDER_PERK = "Garden mint tea";
const PLACEHOLDER_NOTE =
  "Placeholder preview perk — not a live discount code. Menu prices stay the same.";

const WHEEL_SLICES = [
  "Mint tea",
  "Chiya pour",
  "Cookie bite",
  "Herb garnish",
  "Patio pause",
  "Sweet bite",
] as const;

const WHEEL_COLORS = [
  "#2a5a3c",
  "#c9a24a",
  "#4f7d5c",
  "#0f2e1f",
  "#d7e6db",
  "#c9a24a",
] as const;

const GAMES: { id: GameId; title: string; hint: string }[] = [
  { id: "cups", title: "Three cups", hint: "Follow the leaf, then pick a cup" },
  { id: "shots", title: "Three shots", hint: "Tap Shoot when the ball is under the hoop" },
  { id: "wheel", title: "Prize wheel", hint: "Spin once for a preview perk" },
];

function gameLabel(id: GameId): string {
  if (id === "cups") return "Three cups";
  if (id === "shots") return "Three shots";
  return "Prize wheel";
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return reduced;
}

function Sparkles({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {[
        ["10%", "8%", "0ms"],
        ["24%", "18%", "70ms"],
        ["42%", "6%", "120ms"],
        ["58%", "16%", "40ms"],
        ["74%", "10%", "160ms"],
        ["88%", "20%", "90ms"],
      ].map(([left, top, delay]) => (
        <span
          key={left}
          className="guest-spark absolute h-2.5 w-2.5 rounded-full bg-[var(--garden-gold)]"
          style={{ left, top, animationDelay: delay }}
        />
      ))}
      {[18, 36, 52, 68, 84].map((left, i) => (
        <span
          key={`ribbon-${left}`}
          className="guest-ribbon absolute top-0 h-3 w-1.5 rounded-sm"
          style={{
            left: `${left}%`,
            animationDelay: `${i * 60}ms`,
            background: i % 2 === 0 ? "var(--garden-leaf)" : "var(--garden-gold)",
          }}
        />
      ))}
    </div>
  );
}

export function GuestGamePopup({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("pick");
  const [game, setGame] = useState<GameId | null>(null);
  const [resultLine, setResultLine] = useState("");
  const [contact, setContact] = useState("");
  const [contactError, setContactError] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function startGame(id: GameId) {
    setGame(id);
    setStep("play");
    setResultLine("");
  }

  function finishGame(line: string) {
    setResultLine(line);
    setStep("contact");
  }

  function unlockPerk() {
    const value = contact.trim();
    const phoneOk = /^[+\d][\d\s-]{7,}$/.test(value);
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (!phoneOk && !emailOk) {
      setContactError("Enter a phone number or email to unlock the preview perk.");
      return;
    }
    setContactError("");
    setStep("prize");
  }

  return (
    <div
      className="guest-popup-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(15,46,31,0.46)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-game-title"
    >
      <div className="guest-popup-card relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto overflow-x-hidden rounded-[1.6rem] bg-[#f7faf7] shadow-[0_18px_50px_rgba(15,46,31,0.28)] ring-1 ring-[var(--garden-leaf)]/15">
        <div className="guest-marquee" aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-lg text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/15"
          aria-label="Close game popup"
        >
          ×
        </button>

        <div className="px-5 pb-5 pt-6">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--garden-leaf)]">
            Guest preview · play first
          </p>

          {step === "pick" ? <PickStep onPick={startGame} /> : null}

          {step === "play" && game === "cups" ? (
            <CupsGame onDone={finishGame} />
          ) : null}
          {step === "play" && game === "shots" ? (
            <ShotsGame onDone={finishGame} />
          ) : null}
          {step === "play" && game === "wheel" ? (
            <WheelGame onDone={finishGame} />
          ) : null}

          {step === "contact" ? (
            <div className="guest-prize-pop relative pt-2">
              <Sparkles show />
              <h2
                id="guest-game-title"
                className="font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
              >
                Nice play
              </h2>
              <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
                {resultLine}
                {game ? ` · ${gameLabel(game)}` : ""}
              </p>
              <p className="mt-4 text-sm text-[var(--garden-deep)]">
                Leave a phone or email, then unlock a cafe perk.
              </p>
              <form
                className="mt-3 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  unlockPerk();
                }}
              >
                <label className="sr-only" htmlFor="guest-perk-contact">
                  Phone or email
                </label>
                <input
                  id="guest-perk-contact"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  aria-invalid={contactError ? true : undefined}
                  aria-describedby={contactError ? "guest-perk-contact-error" : undefined}
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (contactError) setContactError("");
                  }}
                  placeholder="Phone or email"
                  className="h-12 w-full rounded-xl border border-[var(--garden-leaf)]/20 bg-white px-3 text-base text-[var(--garden-deep)] outline-none focus:border-[var(--garden-leaf)]"
                />
                {contactError ? (
                  <p id="guest-perk-contact-error" role="alert" className="text-sm text-red-700">
                    {contactError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
                >
                  Unlock preview perk
                </button>
              </form>
              <p className="mt-3 text-center text-[11px] text-[var(--garden-ink)]/45">
                Preview only. Nothing is sent, and no code is issued.
              </p>
            </div>
          ) : null}

          {step === "prize" ? (
            <div className="guest-prize-pop relative pt-2 text-center">
              <Sparkles show />
              <h2
                id="guest-game-title"
                className="font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
              >
                {PLACEHOLDER_PERK}
              </h2>
              <p className="mt-3 rounded-2xl bg-[var(--garden-gold)]/25 px-4 py-3 text-sm font-semibold text-[var(--garden-deep)]">
                {PLACEHOLDER_NOTE}
              </p>
              <p className="mt-3 text-sm text-[var(--garden-ink)]/60">
                Show this screen to staff if you want to talk about a real cafe
                treat later. This preview does not change the bill.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
              >
                Back to the menu
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PickStep({ onPick }: { onPick: (id: GameId) => void }) {
  return (
    <div className="pt-2">
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Play a short game
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
        Play first, then unlock a placeholder cafe perk.
      </p>
      <div className="mt-4 grid gap-2">
        {GAMES.map((game, index) => (
          <button
            key={game.id}
            type="button"
            onClick={() => onPick(game.id)}
            className="guest-pick-card flex min-h-[4.25rem] flex-col justify-center rounded-2xl bg-white px-4 text-left ring-1 ring-[var(--garden-leaf)]/15 active:scale-[0.99]"
            style={{ animationDelay: `${index * 90}ms` }}
          >
            <span className="text-base font-semibold text-[var(--garden-deep)]">
              {game.title}
            </span>
            <span className="text-xs text-[var(--garden-ink)]/55">{game.hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function slotLeft(slot: number) {
  return `${6 + slot * 31}%`;
}

function wheelSlicePath(index: number, total: number) {
  const slice = (Math.PI * 2) / total;
  const start = index * slice - Math.PI / 2;
  const end = start + slice;
  const cx = 120;
  const cy = 120;
  const r = 108;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
}

function wheelLabelPoint(index: number, total: number) {
  const slice = (Math.PI * 2) / total;
  const angle = index * slice + slice / 2 - Math.PI / 2;
  return {
    x: 120 + 68 * Math.cos(angle),
    y: 120 + 68 * Math.sin(angle),
  };
}

function CupsGame({ onDone }: { onDone: (line: string) => void }) {
  const [prizeSlot, setPrizeSlot] = useState(1);
  const [order, setOrder] = useState([0, 1, 2]);
  const [phase, setPhase] = useState<"show" | "shuffle" | "pick" | "miss">("show");
  const [lifted, setLifted] = useState<number | null>(null);
  const [hop, setHop] = useState(0);
  const [celebrate, setCelebrate] = useState(false);
  const timers = useRef<number[]>([]);
  const picking = useRef(false);
  const reduceMotion = usePrefersReducedMotion();

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function runShow() {
    const reduce = prefersReducedMotion();
    later(() => {
      setPhase("shuffle");
      let swaps = 0;
      const tick = () => {
        setHop((n) => n + 1);
        setOrder((prev) => {
          const next = [...prev];
          const a = Math.floor(Math.random() * 3);
          let b = Math.floor(Math.random() * 3);
          if (a === b) b = (b + 1) % 3;
          [next[a], next[b]] = [next[b], next[a]];
          return next;
        });
        swaps += 1;
        if (swaps < (reduce ? 3 : 7)) {
          later(tick, reduce ? 180 : 460);
        } else {
          setPhase("pick");
        }
      };
      later(tick, reduce ? 80 : 320);
    }, reduce ? 500 : 1500);
  }

  useEffect(() => {
    runShow();
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
    // Opening show runs once per mount; retry calls runShow directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(slot: number) {
    if (phase !== "pick" || picking.current) return;
    picking.current = true;
    setLifted(slot);
    const cupId = order[slot];
    const won = cupId === prizeSlot;
    later(() => {
      if (won) {
        setCelebrate(true);
        later(() => onDone("You found the leaf"), prefersReducedMotion() ? 200 : 900);
      } else {
        setPhase("miss");
      }
    }, prefersReducedMotion() ? 120 : 820);
  }

  function retry() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    picking.current = false;
    setLifted(null);
    setCelebrate(false);
    setPrizeSlot(Math.floor(Math.random() * 3));
    setOrder([0, 1, 2]);
    setPhase("show");
    runShow();
  }

  const prizeCupSlot = order.indexOf(prizeSlot);
  const revealLeaf =
    phase === "show" || phase === "miss" || lifted !== null;

  const hint =
    phase === "show"
      ? "Watch which cup hides the leaf."
      : phase === "shuffle"
        ? "Follow the cup with the leaf."
        : phase === "miss"
          ? "That cup was empty. The leaf was under another cup."
          : "Tap the cup hiding the leaf.";

  return (
    <div className="relative pt-2">
      <Sparkles show={celebrate} />
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Follow the cup
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">{hint}</p>
      <div className="guest-cup-stage relative mt-4 h-56 overflow-hidden rounded-2xl">
        <div className="guest-cup-spot" aria-hidden />
        <div className="absolute inset-x-5 bottom-3 h-2.5 rounded-full bg-[var(--garden-deep)]/15" />
        {revealLeaf ? (
          <span
            className="guest-leaf-bob absolute bottom-5 text-[1.7rem]"
            style={{ left: `calc(${slotLeft(prizeCupSlot)} + 11%)` }}
            aria-hidden
          >
            🍃
          </span>
        ) : null}
        {[0, 1, 2].map((cupId) => {
          const slot = order.indexOf(cupId);
          const isLifted =
            phase === "show" ||
            lifted === slot ||
            (phase === "miss" && (lifted === slot || cupId === prizeSlot));
          return (
            <button
              key={cupId}
              type="button"
              disabled={phase !== "pick" || lifted !== null}
              onClick={() => pick(slot)}
              className="absolute bottom-3 flex h-[9.5rem] w-[28%] items-end justify-center disabled:opacity-100"
              style={{
                left: slotLeft(slot),
                transition: reduceMotion
                  ? undefined
                  : "left 420ms cubic-bezier(0.22, 0.8, 0.28, 1)",
                zIndex: phase === "shuffle" ? 2 + (cupId % 2) : isLifted ? 3 : 1,
              }}
              aria-label={`Cup ${slot + 1}`}
            >
              <span
                className={cn("guest-cup-lift", isLifted && "is-up")}
              >
                <span
                  key={`${cupId}-${hop}`}
                  className={cn(
                    "guest-cup-body relative block h-[6.3rem] w-[4.8rem] origin-bottom",
                    phase === "shuffle" ? "guest-cup-hop" : "",
                    phase === "miss" && lifted === slot ? "guest-cup-shake" : "",
                  )}
                >
                  <span className="guest-cup-shadow" aria-hidden />
                  <span className="guest-cup-lid" />
                  <span className="guest-cup-body-fill" />
                  <span className="guest-cup-shine" />
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {phase === "miss" ? (
        <button
          type="button"
          onClick={retry}
          className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white"
        >
          Shuffle again
        </button>
      ) : null}
    </div>
  );
}

function ShotsGame({ onDone }: { onDone: (line: string) => void }) {
  const [shot, setShot] = useState(1);
  const [makes, setMakes] = useState(0);
  const [needle, setNeedle] = useState(12);
  const [flash, setFlash] = useState<"make" | "miss" | null>(null);
  const [swish, setSwish] = useState(false);
  const dir = useRef(1);
  const locked = useRef(false);
  const shotTimer = useRef<number | null>(null);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    return () => {
      if (shotTimer.current) window.clearTimeout(shotTimer.current);
    };
  }, []);

  useEffect(() => {
    if (flash) return;
    const id = window.setInterval(() => {
      setNeedle((prev) => {
        let next = prev + dir.current * 3.2;
        if (next >= 94) {
          next = 94;
          dir.current = -1;
        } else if (next <= 6) {
          next = 6;
          dir.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [flash]);

  function shoot() {
    if (locked.current || flash) return;
    locked.current = true;
    const made = needle >= 42 && needle <= 58;
    setFlash(made ? "make" : "miss");
    setSwish(made);
    const nextMakes = makes + (made ? 1 : 0);
    if (made) setMakes(nextMakes);
    shotTimer.current = window.setTimeout(() => {
      if (shot >= 3) {
        onDone(`${nextMakes} of 3`);
        return;
      }
      setShot((n) => n + 1);
      setFlash(null);
      setSwish(false);
      locked.current = false;
    }, reduceMotion ? 280 : 980);
  }

  const missLeft = needle < 50 ? Math.max(8, needle - 22) : Math.min(92, needle + 22);
  const trackLeft = flash === "make" ? 50 : flash === "miss" ? missLeft : needle;

  return (
    <div className="relative pt-2">
      <Sparkles show={flash === "make"} />
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Three shots
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
        Shot {shot} of 3 · {makes} made. Tap Shoot when the ball is under the
        hoop.
      </p>
      <div className="guest-court relative mt-4 h-60 overflow-hidden rounded-2xl">
        <div className="guest-backboard absolute left-1/2 top-4 h-[4.4rem] w-[6.4rem] -translate-x-1/2 rounded-md border-[3px] border-[var(--garden-deep)] bg-white">
          <span className="absolute inset-x-5 bottom-2 top-4 rounded-sm border-2 border-[var(--garden-gold)]/80" />
        </div>
        <div
          className={cn(
            "guest-rim absolute left-1/2 top-[4.55rem] h-3 w-12 -translate-x-1/2 rounded-full border-[3px] border-[var(--garden-gold)]",
            swish ? "guest-hoop-swish" : "",
          )}
        />
        <div
          className={cn(
            "guest-net absolute left-1/2 top-[5.15rem] h-10 w-11 -translate-x-1/2",
            swish ? "guest-net-swish" : "",
          )}
          aria-hidden
        />
        <div
          className="guest-ball-track absolute bottom-8 h-11 w-11"
          style={{
            left: `${trackLeft}%`,
            transition:
              flash && !reduceMotion
                ? "left 680ms cubic-bezier(0.2, 0.72, 0.2, 1)"
                : undefined,
          }}
        >
          <div
            className={cn(
              "guest-ball h-11 w-11 rounded-full",
              flash ? "" : "guest-ball-idle",
              flash === "make" ? "guest-shot-make" : "",
              flash === "miss" ? "guest-shot-miss" : "",
            )}
            style={{ backgroundColor: "#d9782a" }}
          >
            <span className="absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-[#8a4312]/55" />
            <span className="absolute inset-y-2 left-1/2 w-px -translate-x-1/2 bg-[#8a4312]/55" />
          </div>
        </div>
        {flash ? (
          <p className="guest-prize-pop absolute inset-x-0 top-[9.4rem] text-center text-base font-semibold text-[var(--garden-deep)]">
            {flash === "make" ? "Swish" : "Wide"}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={shoot}
        disabled={!!flash}
        className="mt-4 flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
      >
        Shoot
      </button>
    </div>
  );
}

function WheelGame({ onDone }: { onDone: (line: string) => void }) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const slice = 360 / WHEEL_SLICES.length;
  const tickTimer = useRef<number | null>(null);
  const landTimer = useRef<number | null>(null);
  const doneTimer = useRef<number | null>(null);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    return () => {
      if (tickTimer.current) window.clearInterval(tickTimer.current);
      if (landTimer.current) window.clearTimeout(landTimer.current);
      if (doneTimer.current) window.clearTimeout(doneTimer.current);
    };
  }, []);

  function spin() {
    if (spinning || landed) return;
    const index = Math.floor(Math.random() * WHEEL_SLICES.length);
    const extra = 360 * 6 + (360 - index * slice - slice / 2);
    const reduce = prefersReducedMotion();
    setSpinning(true);
    setRotation((prev) => prev + extra);
    if (!reduce) {
      tickTimer.current = window.setInterval(() => {
        setTick((n) => n + 1);
      }, 120);
    }
    landTimer.current = window.setTimeout(() => {
      if (tickTimer.current) window.clearInterval(tickTimer.current);
      const label = WHEEL_SLICES[index];
      setLanded(label);
      setSpinning(false);
      doneTimer.current = window.setTimeout(
        () => onDone(`Wheel landed on ${label}`),
        reduce ? 200 : 1100,
      );
    }, reduce ? 200 : 3400);
  }

  const spinEase = "transform 3.25s cubic-bezier(0.08, 0.72, 0.08, 1)";

  return (
    <div className="relative pt-2">
      <Sparkles show={!!landed} />
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Spin the wheel
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
        Every slice is a preview cafe perk, not a discount.
      </p>
      <div
        className="relative mx-auto mt-3"
        style={{ width: "15rem", height: "16.4rem" }}
      >
        <div
          key={tick}
          className={cn("guest-wheel-pointer", spinning ? "guest-wheel-tick" : "")}
        />
        <svg
          viewBox="0 0 240 250"
          width="240"
          height="250"
          className="guest-wheel-svg"
          role="img"
          aria-label="Prize wheel"
          style={{ display: "block", width: "15rem", height: "15.625rem", margin: "0.7rem auto 0" }}
        >
          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: "120px 120px",
              transition: spinning && !reduceMotion ? spinEase : undefined,
            }}
          >
            {WHEEL_SLICES.map((label, i) => {
              const point = wheelLabelPoint(i, WHEEL_SLICES.length);
              const dark =
                WHEEL_COLORS[i] !== "#d7e6db" && WHEEL_COLORS[i] !== "#c9a24a";
              return (
                <g key={label}>
                  <path d={wheelSlicePath(i, WHEEL_SLICES.length)} fill={WHEEL_COLORS[i]} />
                  <text
                    x={point.x}
                    y={point.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={dark ? "#ffffff" : "#0f2e1f"}
                    fontSize="11"
                    fontWeight="700"
                    transform={
                      spinning
                        ? undefined
                        : `rotate(${-rotation} ${point.x} ${point.y})`
                    }
                  >
                    {label}
                  </text>
                </g>
              );
            })}
          </g>
          <circle cx="120" cy="120" r="104" fill="none" stroke="#0f2e1f" strokeWidth="10" />
          {Array.from({ length: 12 }, (_, i) => {
            const angle = (i * 30 * Math.PI) / 180 - Math.PI / 2;
            return (
              <circle
                key={i}
                cx={120 + 104 * Math.cos(angle)}
                cy={120 + 104 * Math.sin(angle)}
                r="4.5"
                fill="#c9a24a"
              />
            );
          })}
          <circle cx="120" cy="120" r="22" fill="#ffffff" stroke="#c9a24a" strokeWidth="3" />
          <text
            x="120"
            y="121"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#0f2e1f"
            fontSize="12"
            fontWeight="700"
          >
            Go
          </text>
          <path d="M78 214 H162 L154 236 H86 Z" fill="#0f2e1f" />
          <path d="M92 236 L78 248" stroke="#0f2e1f" strokeWidth="7" strokeLinecap="round" />
          <path d="M148 236 L162 248" stroke="#0f2e1f" strokeWidth="7" strokeLinecap="round" />
        </svg>
      </div>
      <p className="mt-1 text-center text-sm font-semibold text-[var(--garden-deep)]">
        {landed ? `Landed on ${landed}` : spinning ? "Watch it spin" : "Tap spin"}
      </p>
      <button
        type="button"
        onClick={spin}
        disabled={spinning || !!landed}
        className="mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
      >
        {spinning ? "Spinning…" : "Spin"}
      </button>
    </div>
  );
}
