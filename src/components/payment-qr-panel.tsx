"use client";

import { useRef, useState } from "react";
import {
  payMethodLabel,
  type OpsSettings,
  type PayMethod,
  type PaymentQrEntry,
  type PaymentQrSettings,
  paymentQrForMethod,
} from "@/lib/demo-data";
import { cn, formatNpr } from "@/lib/utils";

/** Keep uploads small enough for the full ops localStorage blob. */
const MAX_DATA_URL_CHARS = 280_000;
const MAX_QR_EDGE = 720;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

/** Downscale + JPEG re-encode so Owner QR fits ops storage. */
async function compressImageDataUrl(dataUrl: string): Promise<string> {
  if (typeof document === "undefined") return dataUrl;
  const img = new Image();
  img.decoding = "async";
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("decode failed"));
  });
  img.src = dataUrl;
  await loaded;
  const scale = Math.min(1, MAX_QR_EDGE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  let quality = 0.82;
  let out = canvas.toDataURL("image/jpeg", quality);
  while (out.length > MAX_DATA_URL_CHARS && quality > 0.45) {
    quality -= 0.1;
    out = canvas.toDataURL("image/jpeg", quality);
  }
  return out;
}

/** Cashier settle: show wallet QR + amount before Pay. */
export function PaymentQrSettle({
  method,
  amount,
  settings,
}: {
  method: PayMethod;
  amount: number;
  settings: OpsSettings;
}) {
  if (method !== "esewa" && method !== "khalti") return null;

  const entry = paymentQrForMethod(settings, method);
  const title = payMethodLabel(method);

  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-[var(--garden-leaf)]/12">
      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--garden-leaf)]">
          Scan {title}
        </p>
        <p className="font-[family-name:var(--font-display)] text-lg tabular-nums text-[var(--garden-deep)]">
          {formatNpr(amount)}
        </p>
      </div>
      {entry?.imageUrl ? (
        <div className="px-3 pb-3 pt-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={entry.imageUrl}
            alt={`${title} payment QR`}
            className="mx-auto max-h-56 w-auto max-w-full rounded-xl bg-white object-contain"
          />
          {(entry.label || entry.phone) && (
            <p className="mt-2 text-center text-xs text-[var(--garden-ink)]/60">
              {[entry.label, entry.phone].filter(Boolean).join(" · ")}
            </p>
          )}
          <p className="mt-1 text-center text-[11px] text-[var(--garden-ink)]/45">
            Customer scans · then tap Pay
          </p>
        </div>
      ) : (
        <div className="px-3 pb-3 pt-2">
          <div className="rounded-xl bg-[var(--garden-fog)]/80 px-3 py-4 text-center">
            <p className="text-sm font-medium text-[var(--garden-deep)]">
              No {title} QR yet
            </p>
            <p className="mt-1 text-xs text-[var(--garden-ink)]/55">
              Owner → More → Payment QR · upload {title} image
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

type WalletKey = keyof PaymentQrSettings;

/** Owner: upload / replace eSewa + Khalti QR images. */
export function PaymentQrOwnerEditor({
  value,
  onChange,
}: {
  value: PaymentQrSettings | undefined;
  onChange: (next: PaymentQrSettings) => void;
}) {
  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 ring-1 ring-[var(--garden-leaf)]/10">
      <div>
        <p className="font-semibold text-[var(--garden-deep)]">Payment QR</p>
        <p className="mt-1 text-xs text-[var(--garden-ink)]/50">
          Shown on Cashier when eSewa or Khalti is selected. Replace anytime.
        </p>
      </div>
      <WalletQrEditor
        wallet="esewa"
        title="eSewa"
        entry={value?.esewa}
        allowClear={false}
        onSave={(entry) =>
          onChange({ ...value, esewa: entry ?? undefined })
        }
      />
      <WalletQrEditor
        wallet="khalti"
        title="Khalti"
        entry={value?.khalti}
        allowClear
        onSave={(entry) =>
          onChange({ ...value, khalti: entry ?? undefined })
        }
        emptyHint="Upload business Khalti QR — Cashier will prompt until set."
      />
    </div>
  );
}

function WalletQrEditor({
  wallet,
  title,
  entry,
  onSave,
  emptyHint,
  allowClear,
}: {
  wallet: WalletKey;
  title: string;
  entry: PaymentQrEntry | undefined;
  onSave: (entry: PaymentQrEntry | null) => void;
  emptyHint?: string;
  allowClear?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState(entry?.label ?? "");
  const [phone, setPhone] = useState(entry?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function persistMeta() {
    const imageUrl = entry?.imageUrl;
    if (!imageUrl) return;
    onSave({
      imageUrl,
      label: label.trim() || undefined,
      phone: phone.trim() || undefined,
    });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPG / PNG).");
      return;
    }
    setBusy(true);
    try {
      const raw = await readFileAsDataUrl(file);
      const dataUrl = await compressImageDataUrl(raw);
      if (!dataUrl || dataUrl.length > MAX_DATA_URL_CHARS) {
        setError("Image too large — try a smaller QR screenshot.");
        return;
      }
      onSave({
        imageUrl: dataUrl,
        label: label.trim() || undefined,
        phone: phone.trim() || undefined,
      });
    } catch {
      setError("Could not read that file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn(
        "rounded-xl bg-[var(--garden-fog)]/60 p-3",
        "ring-1 ring-[var(--garden-leaf)]/8",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--garden-deep)]">
          {title}
        </p>
        {allowClear && entry?.imageUrl ? (
          <button
            type="button"
            className="text-xs font-semibold text-[var(--garden-leaf)]"
            onClick={() => {
              setLabel("");
              setPhone("");
              onSave(null);
              setError(null);
            }}
          >
            Clear
          </button>
        ) : null}
      </div>

      {entry?.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={entry.imageUrl}
          alt={`${title} QR preview`}
          className="mx-auto mt-2 max-h-40 w-auto max-w-full rounded-lg bg-white object-contain"
        />
      ) : (
        <p className="mt-2 text-center text-xs text-[var(--garden-ink)]/50">
          {emptyHint ?? `No ${title} QR uploaded yet.`}
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="block text-[11px] text-[var(--garden-ink)]/50">
          Label (optional)
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={() => persistMeta()}
            placeholder="Name"
            className="mt-1 h-10 w-full rounded-lg border border-[var(--garden-leaf)]/15 bg-white px-2 text-sm text-[var(--garden-deep)]"
          />
        </label>
        <label className="block text-[11px] text-[var(--garden-ink)]/50">
          Phone (optional)
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => persistMeta()}
            placeholder="98…"
            inputMode="tel"
            className="mt-1 h-10 w-full rounded-lg border border-[var(--garden-leaf)]/15 bg-white px-2 text-sm text-[var(--garden-deep)]"
          />
        </label>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--garden-deep)] text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy
          ? "Reading…"
          : entry?.imageUrl
            ? `Replace ${title} QR`
            : `Upload ${title} QR`}
      </button>
      {error ? (
        <p className="mt-1 text-center text-xs text-red-700">{error}</p>
      ) : (
        <p className="mt-1 text-center text-[10px] text-[var(--garden-ink)]/40">
          Saved in ops storage · {wallet}
        </p>
      )}
    </div>
  );
}
