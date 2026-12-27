"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

export function GuestGamePopup({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("pick");
  const [game, setGame] = useState<GameId | null>(null);
  const [resultLine, setResultLine] = useState("");
  const [contact, setContact] = useState("");
  const [contactError, setContactError] = useState("");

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
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(15,46,31,0.46)] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-game-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-[1.6rem] bg-[#f7faf7] shadow-[0_18px_50px_rgba(15,46,31,0.28)] ring-1 ring-[var(--garden-leaf)]/15">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-lg text-[var(--garden-deep)] ring-1 ring-[var(--garden-leaf)]/15"
          aria-label="Close game popup"
        >
          ×
        </button>

        <div className="px-5 pb-5 pt-5">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[var(--garden-leaf)]">
            Guest preview · play first
          </p>

          {step === "pick" ? (
            <PickStep onPick={startGame} />
          ) : null}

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
            <div className="pt-2">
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
                <input
                  type="text"
                  inputMode="email"
                  autoComplete="tel"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (contactError) setContactError("");
                  }}
                  placeholder="Phone or email"
                  className="h-12 w-full rounded-xl border border-[var(--garden-leaf)]/20 bg-white px-3 text-base text-[var(--garden-deep)] outline-none focus:border-[var(--garden-leaf)]"
                />
                {contactError ? (
                  <p className="text-sm text-red-700">{contactError}</p>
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
            <div className="pt-2 text-center">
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
        {GAMES.map((game) => (
          <button
            key={game.id}
            type="button"
            onClick={() => onPick(game.id)}
            className="flex min-h-[4.25rem] flex-col justify-center rounded-2xl bg-white px-4 text-left ring-1 ring-[var(--garden-leaf)]/15 active:scale-[0.99]"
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

function CupsGame({ onDone }: { onDone: (line: string) => void }) {
  const [prizeSlot, setPrizeSlot] = useState(1);
  const [order, setOrder] = useState([0, 1, 2]);
  const [phase, setPhase] = useState<"show" | "shuffle" | "pick" | "miss">("show");
  const [lifted, setLifted] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const start = window.setTimeout(() => {
      setPhase("shuffle");
      let swaps = 0;
      const tick = () => {
        setOrder((prev) => {
          const next = [...prev];
          const a = Math.floor(Math.random() * 3);
          let b = Math.floor(Math.random() * 3);
          if (a === b) b = (b + 1) % 3;
          [next[a], next[b]] = [next[b], next[a]];
          return next;
        });
        swaps += 1;
        if (swaps < 6) {
          timers.current.push(window.setTimeout(tick, 380));
        } else {
          setPhase("pick");
        }
      };
      timers.current.push(window.setTimeout(tick, 280));
    }, 1100);
    timers.current.push(start);
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, []);

  function pick(slot: number) {
    if (phase !== "pick") return;
    setLifted(slot);
    const cupId = order[slot];
    const won = cupId === prizeSlot;
    window.setTimeout(() => {
      if (won) {
        onDone("You found the leaf");
      } else {
        setPhase("miss");
      }
    }, 700);
  }

  function retry() {
    setLifted(null);
    setPrizeSlot(Math.floor(Math.random() * 3));
    setOrder([0, 1, 2]);
    setPhase("show");
    const start = window.setTimeout(() => {
      setPhase("shuffle");
      let swaps = 0;
      const tick = () => {
        setOrder((prev) => {
          const next = [...prev];
          const a = Math.floor(Math.random() * 3);
          let b = Math.floor(Math.random() * 3);
          if (a === b) b = (b + 1) % 3;
          [next[a], next[b]] = [next[b], next[a]];
          return next;
        });
        swaps += 1;
        if (swaps < 6) {
          timers.current.push(window.setTimeout(tick, 380));
        } else {
          setPhase("pick");
        }
      };
      timers.current.push(window.setTimeout(tick, 280));
    }, 1100);
    timers.current.push(start);
  }

  const hint =
    phase === "show"
      ? "Watch which cup hides the leaf."
      : phase === "shuffle"
        ? "Follow the cup with the leaf."
        : phase === "miss"
          ? "That cup was empty. Try again."
          : "Tap the cup hiding the leaf.";

  return (
    <div className="pt-2">
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Follow the cup
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">{hint}</p>
      <div className="relative mt-5 h-40">
        {[0, 1, 2].map((cupId) => {
          const slot = order.indexOf(cupId);
          const showLeaf =
            (phase === "show" || phase === "miss" || lifted !== null) &&
            cupId === prizeSlot;
          const isLifted =
            phase === "show" ||
            lifted === slot ||
            (phase === "miss" && cupId === prizeSlot);
          return (
            <button
              key={cupId}
              type="button"
              disabled={phase !== "pick"}
              onClick={() => pick(slot)}
              className="absolute bottom-0 flex h-36 w-[30%] items-end justify-center disabled:opacity-100"
              style={{
                left: `${slot * 35}%`,
                transition: "left 280ms ease",
              }}
              aria-label={`Cup ${slot + 1}`}
            >
              {showLeaf ? (
                <span className="absolute bottom-2 text-2xl" aria-hidden>
                  🍃
                </span>
              ) : null}
              <span
                className={cn(
                  "block h-[5.6rem] w-[4.6rem] origin-bottom bg-[var(--garden-leaf)] shadow-[0_10px_18px_rgba(15,46,31,0.18)]",
                  isLifted ? "-translate-y-10" : "translate-y-0",
                )}
                style={{
                  clipPath: "polygon(0 0, 100% 0, 86% 100%, 14% 100%)",
                  transition: "transform 220ms ease",
                }}
              />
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
  const [needle, setNeedle] = useState(8);
  const [flash, setFlash] = useState<"make" | "miss" | null>(null);
  const dir = useRef(1);
  const locked = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNeedle((prev) => {
        let next = prev + dir.current * 3.4;
        if (next >= 96) {
          next = 96;
          dir.current = -1;
        } else if (next <= 4) {
          next = 4;
          dir.current = 1;
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, []);

  function shoot() {
    if (locked.current || flash) return;
    locked.current = true;
    const made = needle >= 42 && needle <= 58;
    setFlash(made ? "make" : "miss");
    const nextMakes = makes + (made ? 1 : 0);
    if (made) setMakes(nextMakes);
    window.setTimeout(() => {
      if (shot >= 3) {
        onDone(`${nextMakes} of 3`);
        return;
      }
      setShot((n) => n + 1);
      setFlash(null);
      locked.current = false;
    }, 700);
  }

  return (
    <div className="pt-2">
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
      <div className="relative mt-4 h-52 overflow-hidden rounded-2xl bg-[linear-gradient(180deg,#d7e6db_0%,#eef5ef_100%)]">
        <div className="absolute left-1/2 top-5 h-16 w-24 -translate-x-1/2 rounded-md border-[3px] border-[var(--garden-deep)] bg-white/70" />
        <div className="absolute left-1/2 top-[4.35rem] h-10 w-10 -translate-x-1/2 rounded-full border-[3px] border-[var(--garden-gold)]" />
        <div
          className="absolute h-9 w-9 rounded-full bg-[#d9782a] shadow-md ring-2 ring-[#b85d18]"
          style={{
            left: `calc(${needle}% - 1.125rem)`,
            top: flash === "make" ? "2.4rem" : "9.4rem",
            transition: flash ? "top 280ms ease" : undefined,
          }}
        />
        {flash ? (
          <p className="absolute inset-x-0 bottom-3 text-center text-sm font-semibold text-[var(--garden-deep)]">
            {flash === "make" ? "In" : "Wide"}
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
  const slice = 360 / WHEEL_SLICES.length;

  const gradient = useMemo(() => {
    const colors = [
      "#2a5a3c",
      "#c9a24a",
      "#4f7d5c",
      "#0f2e1f",
      "#d7e6db",
      "#c9a24a",
    ];
    return WHEEL_SLICES.map((_, i) => {
      const start = i * slice;
      const end = (i + 1) * slice;
      return `${colors[i]} ${start}deg ${end}deg`;
    }).join(", ");
  }, [slice]);

  function spin() {
    if (spinning || landed) return;
    const index = Math.floor(Math.random() * WHEEL_SLICES.length);
    const extra = 360 * 5 + (360 - index * slice - slice / 2);
    setSpinning(true);
    setRotation((prev) => prev + extra);
    window.setTimeout(() => {
      const label = WHEEL_SLICES[index];
      setLanded(label);
      setSpinning(false);
      window.setTimeout(() => onDone(`Wheel landed on ${label}`), 800);
    }, 2800);
  }

  return (
    <div className="pt-2">
      <h2
        id="guest-game-title"
        className="pr-10 font-[family-name:var(--font-display)] text-[1.85rem] leading-none text-[var(--garden-deep)]"
      >
        Spin the wheel
      </h2>
      <p className="mt-2 text-sm text-[var(--garden-ink)]/65">
        Every slice is a preview cafe perk, not a discount.
      </p>
      <div className="relative mx-auto mt-4 h-56 w-56">
        <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[16px] border-x-transparent border-t-[var(--garden-gold)]" />
        <div
          className="h-full w-full rounded-full ring-[6px] ring-[var(--garden-deep)]"
          style={{
            background: `conic-gradient(${gradient})`,
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? "transform 2.7s cubic-bezier(0.12, 0.7, 0.12, 1)"
              : undefined,
          }}
        />
        <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-semibold text-[var(--garden-deep)] ring-2 ring-[var(--garden-gold)]">
          Go
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-[var(--garden-ink)]/50">
        {WHEEL_SLICES.join(" · ")}
      </p>
      <p className="mt-1 text-center text-sm font-semibold text-[var(--garden-deep)]">
        {landed ? `Landed on ${landed}` : "Tap spin"}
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
