"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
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
  { id: "shots", title: "Three shots", hint: "Pull the ball, then let go to shoot" },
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

const COURT_W = 360;
const COURT_H = 360;
const BALL_R = 28;
const REST_Y = 258;
const RIM_Y = 124;
const RIM_HALF = 32;
const GRAVITY = 980;
const SHOT_HOOPS = [180, 118, 242] as const;

type CourtPoint = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function hoopForShot(shot: number) {
  return SHOT_HOOPS[Math.min(SHOT_HOOPS.length, Math.max(1, shot)) - 1];
}

function launchVelocity(ballX: number, ballY: number, restX: number) {
  const pullX = ballX - restX;
  const targetApex = 80;
  const rise = Math.sqrt(2 * GRAVITY * Math.max(48, ballY - targetApex));
  const vx = clamp(-pullX * 2.3, -520, 520);
  return { vx, vy: -rise };
}

function shotMakes(ballX: number, ballY: number, hoop: number) {
  const { vx, vy } = launchVelocity(ballX, ballY, hoop);
  let x = ballX;
  let y = ballY;
  let vxn = vx;
  let vyn = vy;
  let bounced = false;
  const dt = 0.016;
  for (let i = 0; i < 180; i += 1) {
    vyn += GRAVITY * dt;
    x += vxn * dt;
    y += vyn * dt;
    if (x < BALL_R) {
      x = BALL_R;
      vxn = Math.abs(vxn) * 0.58;
      bounced = true;
    } else if (x > COURT_W - BALL_R) {
      x = COURT_W - BALL_R;
      vxn = -Math.abs(vxn) * 0.58;
      bounced = true;
    }
    if (vyn > 0 && y >= RIM_Y) return !bounced && Math.abs(x - hoop) <= 22;
    if (y > COURT_H) return false;
  }
  return false;
}

function previewArc(ballX: number, ballY: number, restX: number) {
  const { vx, vy } = launchVelocity(ballX, ballY, restX);
  const points: CourtPoint[] = [];
  let x = ballX;
  let y = ballY;
  let vyn = vy;
  const dt = 0.034;
  for (let i = 0; i < 28; i += 1) {
    vyn += GRAVITY * dt;
    x += vx * dt;
    y += vyn * dt;
    if (i % 2 === 0) points.push({ x, y });
    if (y > COURT_H - 10 || x < 10 || x > COURT_W - 10) break;
    if (vyn > 0 && y > RIM_Y + 8) break;
  }
  return points;
}

function BasketballMark({ spin }: { spin: number }) {
  return (
    <g transform={`rotate(${spin})`}>
      <circle r={BALL_R} fill="url(#guest-ball-shade)" />
      <circle r={BALL_R - 0.6} fill="none" stroke="#9a4310" strokeWidth="1.2" opacity="0.35" />
      <path d="M0 -26.4 C1.6 -12 1.6 12 0 26.4" stroke="#2a160c" strokeWidth="1.7" fill="none" />
      <path d="M-26.2 0.6 C-12 5.2 12 5.2 26.2 -0.4" stroke="#2a160c" strokeWidth="1.7" fill="none" />
      <path d="M-19.2 -18.8 C-7.2 -8.4 -7.2 8.4 -19.2 18.8" stroke="#2a160c" strokeWidth="1.7" fill="none" />
      <path d="M19.2 -18.8 C7.2 -8.4 7.2 8.4 19.2 18.8" stroke="#2a160c" strokeWidth="1.7" fill="none" />
      <ellipse cx="-8.5" cy="-10.5" rx="7.4" ry="4.4" fill="#ffe0b0" opacity="0.78" />
      <ellipse cx="9" cy="12" rx="6" ry="3.2" fill="#8a340c" opacity="0.18" />
    </g>
  );
}

function CourtRoom() {
  return (
    <g>
      <rect width={COURT_W} height={COURT_H} fill="#c3ced8" />
      <path d="M0 0 H54 L42 22 V228 L0 286 Z" fill="#aebcc9" />
      <path d="M360 0 H306 L318 22 V228 L360 286 Z" fill="#b4c1cd" />
      <path d="M42 22 H318 V228 H42 Z" fill="url(#guest-court-fill)" />
      <path d="M42 22 H54 V228 H42 Z" fill="#b7c4d0" opacity="0.55" />
      <path d="M306 22 H318 V228 H306 Z" fill="#bcc8d3" opacity="0.45" />
      <path d="M42 228 H318 L360 286 V360 H0 V286 Z" fill="url(#guest-court-floor)" />
      <path d="M0 318 H360 V360 H0 Z" fill="#b7c3cf" />
      <ellipse cx="180" cy="292" rx="128" ry="18" fill="#d5dee6" opacity="0.34" />
      <path d="M42 22 H318 V228 H42 Z" fill="none" stroke="rgba(72, 88, 104, 0.14)" strokeWidth="8" />
    </g>
  );
}

function HoopNet({ hoopX, swish }: { hoopX: number; swish: boolean }) {
  const rows = [0, 12, 24, 36, 48, 60];
  const widths = [33, 30, 26, 21, 16, 11];
  return (
    <g className={cn("guest-net", swish ? "guest-net-swish" : "")}>
      {rows.slice(0, -1).map((y, row) => {
        const topW = widths[row];
        const botW = widths[row + 1];
        const nextY = rows[row + 1];
        const cols = 7;
        return (
          <g key={y}>
            {Array.from({ length: cols + 1 }, (_, col) => {
              const t = col / cols;
              const x1 = hoopX - topW + t * topW * 2;
              const x2 = hoopX - botW + ((col + 0.5) / cols) * botW * 2;
              const x3 = hoopX - botW + ((col - 0.5) / cols) * botW * 2;
              return (
                <g key={col}>
                  <path
                    d={`M${x1} ${RIM_Y + 5 + y} L${x2} ${RIM_Y + 5 + nextY}`}
                    stroke="#ffffff"
                    strokeWidth="2.15"
                    fill="none"
                    strokeLinecap="round"
                  />
                  {col > 0 ? (
                    <path
                      d={`M${x1} ${RIM_Y + 5 + y} L${x3} ${RIM_Y + 5 + nextY}`}
                      stroke="#f4f8fc"
                      strokeWidth="1.7"
                      fill="none"
                      strokeLinecap="round"
                    />
                  ) : null}
                </g>
              );
            })}
          </g>
        );
      })}
      <path
        d={`M${hoopX - 11} ${RIM_Y + 66} Q ${hoopX} ${RIM_Y + 74} ${hoopX + 11} ${RIM_Y + 66}`}
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.8"
      />
    </g>
  );
}

function ShotsGame({ onDone }: { onDone: (line: string) => void }) {
  const courtRef = useRef<SVGSVGElement>(null);
  const [shot, setShot] = useState(1);
  const [makes, setMakes] = useState(0);
  const hoopX = hoopForShot(shot);
  const [shownHoop, setShownHoop] = useState<number>(SHOT_HOOPS[0]);
  const [ball, setBall] = useState<CourtPoint>({ x: SHOT_HOOPS[0], y: REST_Y });
  const [spin, setSpin] = useState(0);
  const [aiming, setAiming] = useState(false);
  const [dots, setDots] = useState<CourtPoint[]>([]);
  const [flash, setFlash] = useState<"make" | "miss" | null>(null);
  const [swish, setSwish] = useState(false);
  const locked = useRef(false);
  const flying = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const hoopReady = useRef(true);
  const frame = useRef<number | null>(null);
  const settleTimer = useRef<number | null>(null);
  const reduceMotion = usePrefersReducedMotion();
  const makesRef = useRef(0);
  const shotRef = useRef(1);
  const hoopRef = useRef<number>(SHOT_HOOPS[0]);
  const shownHoopRef = useRef<number>(SHOT_HOOPS[0]);

  useEffect(() => {
    makesRef.current = makes;
  }, [makes]);

  useEffect(() => {
    shotRef.current = shot;
    hoopRef.current = hoopForShot(shot);
  }, [shot]);

  useEffect(() => {
    let frameId = 0;
    const from = shownHoopRef.current;
    const started = performance.now();
    const duration = reduceMotion || from === hoopX ? 0 : 520;
    hoopReady.current = duration === 0;
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      const next = from + (hoopX - from) * eased;
      shownHoopRef.current = next;
      setShownHoop(next);
      if (!flying.current && !drag.current) setBall({ x: next, y: REST_Y });
      if (t < 1) {
        frameId = window.requestAnimationFrame(tick);
        return;
      }
      hoopReady.current = true;
      if (!flying.current) locked.current = false;
    };
    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [hoopX, reduceMotion]);

  useEffect(() => {
    return () => {
      if (frame.current) window.cancelAnimationFrame(frame.current);
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
    };
  }, []);

  function courtPoint(event: PointerEvent<SVGSVGElement>) {
    const svg = courtRef.current;
    const restX = hoopRef.current;
    if (!svg) return { x: restX, y: REST_Y };
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: restX, y: REST_Y };
    try {
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const mapped = point.matrixTransform(ctm.inverse());
      if (!Number.isFinite(mapped.x) || !Number.isFinite(mapped.y)) {
        return { x: restX, y: REST_Y };
      }
      return { x: mapped.x, y: mapped.y };
    } catch {
      return { x: restX, y: REST_Y };
    }
  }

  function placeBall(point: CourtPoint) {
    const restX = hoopRef.current;
    const next = {
      x: clamp(point.x, 36, COURT_W - 36),
      y: clamp(point.y, 176, COURT_H - BALL_R - 12),
    };
    setBall(next);
    setDots(previewArc(next.x, next.y, restX));
    return next;
  }

  function finishShot(made: boolean) {
    flying.current = false;
    const nextMakes = makesRef.current + (made ? 1 : 0);
    if (made) {
      makesRef.current = nextMakes;
      setMakes(nextMakes);
    }
    setFlash(made ? "make" : "miss");
    setSwish(made);
    settleTimer.current = window.setTimeout(() => {
      if (shotRef.current >= 3) {
        onDone(`${nextMakes} of 3`);
        return;
      }
      const nextShot = shotRef.current + 1;
      const nextHoop = hoopForShot(nextShot);
      hoopReady.current = Math.abs(shownHoopRef.current - nextHoop) < 0.5;
      locked.current = !hoopReady.current;
      setShot(nextShot);
      setFlash(null);
      setSwish(false);
      setBall({ x: shownHoopRef.current, y: REST_Y });
      setSpin(0);
      setDots([]);
    }, reduceMotion ? 280 : 980);
  }

  function fly(start: CourtPoint, vx: number, vy: number, hoop: number) {
    if (reduceMotion) {
      const made = shotMakes(start.x, start.y, hoop);
      setBall(made ? { x: hoop, y: RIM_Y + 2 } : { x: start.x < hoop ? 62 : 298, y: REST_Y });
      finishShot(made);
      return;
    }

    flying.current = true;
    let x = start.x;
    let y = start.y;
    let vxn = vx;
    let vyn = vy;
    let rot = 0;
    let crossed = false;
    let made = false;
    let bounced = false;
    let last = performance.now();
    let acc = 0;
    const step = 0.016;
    const boardLeft = hoop - 70;
    const boardRight = hoop + 70;

    const tick = (now: number) => {
      acc += Math.min(0.05, (now - last) / 1000);
      last = now;
      while (acc >= step) {
        acc -= step;
        vyn += GRAVITY * step;
        x += vxn * step;
        y += vyn * step;
        rot += (vxn === 0 ? 220 : vxn) * step * 0.42;

        if (x < BALL_R) {
          x = BALL_R;
          vxn = Math.abs(vxn) * 0.58;
          bounced = true;
        } else if (x > COURT_W - BALL_R) {
          x = COURT_W - BALL_R;
          vxn = -Math.abs(vxn) * 0.58;
          bounced = true;
        }

        if (y < 22) {
          y = 22;
          vyn = Math.abs(vyn) * 0.35;
        }

        const hitBoard = vyn < 0 && y < 62 && y > 34 && x > boardLeft && x < boardRight;
        if (hitBoard) {
          vyn = Math.abs(vyn) * 0.34;
          y = 64;
          vxn *= 0.62;
        }

        if (!crossed && y >= RIM_Y && vyn > 0) {
          crossed = true;
          const offset = Math.abs(x - hoop);
          if (!bounced && offset <= 22) {
            made = true;
            x = hoop;
            vxn *= 0.08;
            vyn = Math.max(vyn * 0.28, 70);
          } else if (offset < RIM_HALF + 14) {
            vxn += x < hoop ? -160 : 160;
            vyn = -Math.abs(vyn) * 0.46;
            y = RIM_Y - 3;
          }
        }

        if (vyn > 0 && y > COURT_H - BALL_R - 8) {
          y = COURT_H - BALL_R - 8;
          setBall({ x, y });
          setSpin(rot);
          finishShot(made);
          return;
        }

        if (made && y > RIM_Y + 10) {
          setBall({ x: hoop, y: RIM_Y + 2 });
          setSpin(rot);
          finishShot(true);
          return;
        }
      }

      setBall({ x, y });
      setSpin(rot);
      frame.current = window.requestAnimationFrame(tick);
    };

    frame.current = window.requestAnimationFrame(tick);
  }

  function releaseShot(from: CourtPoint) {
    if (locked.current || flying.current) return;
    const restX = hoopRef.current;
    const pull = Math.hypot(from.x - restX, from.y - REST_Y);
    if (pull < 18) {
      setBall({ x: restX, y: REST_Y });
      setDots([]);
      setAiming(false);
      return;
    }
    locked.current = true;
    setAiming(false);
    setDots([]);
    const { vx, vy } = launchVelocity(from.x, from.y, restX);
    fly(from, vx, vy, restX);
  }

  function shootStraight() {
    if (locked.current || flying.current || flash || !hoopReady.current) return;
    const pulled = { x: hoopRef.current, y: Math.min(COURT_H - BALL_R - 12, REST_Y + 64) };
    setBall(pulled);
    releaseShot(pulled);
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (locked.current || flying.current || flash || !hoopReady.current) return;
    const point = courtPoint(event);
    const nearBall = Math.hypot(point.x - ball.x, point.y - ball.y) < 48;
    if (!nearBall) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, x: point.x, y: point.y };
    setAiming(true);
    placeBall(point);
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    placeBall(courtPoint(event));
  }

  function cancelAim() {
    drag.current = null;
    setAiming(false);
    setDots([]);
    setBall({ x: hoopRef.current, y: REST_Y });
  }

  function onPointerUp(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const start = drag.current;
    drag.current = null;
    const point = courtPoint(event);
    const moved = Math.hypot(point.x - start.x, point.y - start.y);
    if (moved < 16) {
      cancelAim();
      return;
    }
    releaseShot(placeBall(point));
  }

  function onPointerCancel(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    cancelAim();
  }

  const seated = flash === "make";
  const inHoop =
    !seated &&
    ball.y > RIM_Y - 18 &&
    ball.y < RIM_Y + 28 &&
    Math.abs(ball.x - shownHoop) < 30;
  const ballScale = inHoop ? 0.94 : 1;
  const hint = aiming
    ? "Let go to shoot."
    : flash === "make"
      ? `${makes} of 3 in.`
      : flash === "miss"
        ? "Wide. Pull straight back for the next one."
        : "Pull the ball back, then let go.";

  const ballMark = (
    <g
      className="guest-ball"
      transform={`translate(${ball.x} ${ball.y}) scale(${ballScale})`}
      style={{ cursor: flash ? "default" : "grab" }}
    >
      <BasketballMark spin={spin} />
    </g>
  );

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
        Shot {shot} of 3 · {makes} made. {hint}
      </p>
      <div className="guest-court relative mt-4 overflow-hidden rounded-[1.35rem]">
        <svg
          ref={courtRef}
          viewBox={`0 0 ${COURT_W} ${COURT_H}`}
          className="guest-court-svg"
          role="application"
          aria-label="Basketball court. Pull the ball back, then let go to shoot."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onLostPointerCapture={onPointerCancel}
        >
          <defs>
            <radialGradient id="guest-ball-shade" cx="32%" cy="28%" r="74%">
              <stop offset="0%" stopColor="#f6b15c" />
              <stop offset="48%" stopColor="#e88432" />
              <stop offset="100%" stopColor="#c45314" />
            </radialGradient>
            <linearGradient id="guest-board-shade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#eef3f8" />
            </linearGradient>
            <linearGradient id="guest-court-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d8e1ea" />
              <stop offset="58%" stopColor="#c9d4de" />
              <stop offset="100%" stopColor="#c2ced8" />
            </linearGradient>
            <linearGradient id="guest-court-floor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d3dce5" />
              <stop offset="100%" stopColor="#bcc8d3" />
            </linearGradient>
          </defs>
          <CourtRoom />
          <rect
            x={shownHoop - 78}
            y="20"
            width="156"
            height="90"
            rx="16"
            fill="url(#guest-board-shade)"
          />
          <rect
            x={shownHoop - 27}
            y="38"
            width="54"
            height="40"
            rx="2"
            fill="none"
            stroke="#e23a3a"
            strokeWidth="3.2"
          />
          {inHoop ? null : (
            <ellipse
              cx={ball.x}
              cy={Math.min(COURT_H - 18, ball.y + BALL_R + 12)}
              rx={Math.max(16, 28 - Math.max(0, REST_Y - ball.y) * 0.03)}
              ry="6"
              fill="rgba(52, 66, 82, 0.24)"
            />
          )}
          <path
            d={`M${shownHoop - 34} ${RIM_Y} A 34 8 0 0 1 ${shownHoop + 34} ${RIM_Y}`}
            fill="none"
            stroke="#b92f2f"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          {inHoop ? ballMark : null}
          <HoopNet hoopX={shownHoop} swish={swish} />
          {inHoop || seated ? null : ballMark}
          <ellipse
            className={cn("guest-rim", swish ? "guest-hoop-swish" : "")}
            cx={shownHoop}
            cy={RIM_Y}
            rx="35"
            ry="9.5"
            fill="none"
            stroke="#e23a3a"
            strokeWidth="5.6"
          />
          {[-26, -13, 0, 13, 26].map((dx) => (
            <path
              key={dx}
              d={`M${shownHoop + dx - 3} ${RIM_Y + 2} Q ${shownHoop + dx} ${RIM_Y + 11} ${shownHoop + dx + 3} ${RIM_Y + 2}`}
              fill="none"
              stroke="#f7fbff"
              strokeWidth="1.7"
            />
          ))}
          {aiming
            ? dots.map((point, index) => (
                <circle
                  key={`${point.x}-${point.y}-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={index === dots.length - 1 ? 3.1 : 2.3}
                  fill="#1a2230"
                  opacity={0.78}
                />
              ))
            : null}
          {seated ? ballMark : null}
        </svg>
        {flash ? (
          <p className="guest-prize-pop pointer-events-none absolute inset-x-0 bottom-3 z-[4] text-center text-base font-semibold text-[var(--garden-deep)]">
            {flash === "make" ? "Swish" : "Wide"}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={shootStraight}
        disabled={!!flash || aiming}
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
