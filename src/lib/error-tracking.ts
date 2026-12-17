import "server-only";

/**
 * Light Sentry / GlitchTip–compatible error capture.
 * Uses SENTRY_DSN (preferred, bindable) or NEXT_PUBLIC_SENTRY_DSN when set.
 * No-op when unset. Server-only for captureException — client posts to /api/errors.
 */

export type ErrorCaptureContext = {
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
  level?: "error" | "warning" | "info";
  /** Browser / request URL when known. */
  url?: string;
  userAgent?: string;
};

/** Resolve DSN from env. NEXT_PUBLIC_* cannot be bound via Cursor app secrets. */
export function getSentryDsn(): string | null {
  const server = process.env.SENTRY_DSN?.trim();
  if (server) return server;
  const pub = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();
  return pub || null;
}

function parseDsn(dsn: string): {
  publicKey: string;
  host: string;
  projectId: string;
} | null {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\//, "").split("/")[0];
    const publicKey = url.username;
    if (!projectId || !publicKey || !url.host) return null;
    return { publicKey, host: url.host, projectId };
  } catch {
    return null;
  }
}

function envelopeUrl(dsn: string): string | null {
  const parsed = parseDsn(dsn);
  if (!parsed) return null;
  return `https://${parsed.host}/api/${parsed.projectId}/envelope/?sentry_key=${encodeURIComponent(parsed.publicKey)}&sentry_version=7`;
}

function eventPayload(
  error: { name: string; message: string; stack?: string },
  context?: ErrorCaptureContext,
) {
  const now = Date.now() / 1000;
  return {
    event_id: crypto.randomUUID().replace(/-/g, ""),
    timestamp: now,
    platform: "javascript",
    level: context?.level ?? "error",
    logger: "garden-restaurant",
    message: error.message,
    exception: {
      values: [
        {
          type: error.name || "Error",
          value: error.message,
          stacktrace: error.stack
            ? {
                frames: error.stack
                  .split("\n")
                  .slice(1, 12)
                  .map((line) => ({ filename: line.trim() })),
              }
            : undefined,
        },
      ],
    },
    tags: {
      app: "garden-restaurant",
      ...(context?.tags ?? {}),
    },
    extra: context?.extra ?? {},
    request: context?.url
      ? {
          url: context.url,
          headers: context.userAgent
            ? { "User-Agent": context.userAgent }
            : undefined,
        }
      : undefined,
  };
}

/**
 * Send one error event to Sentry/GlitchTip. Never throws; returns whether sent.
 */
export async function captureException(
  err: unknown,
  context?: ErrorCaptureContext,
): Promise<{ sent: boolean; reason?: string }> {
  const dsn = getSentryDsn();
  if (!dsn) return { sent: false, reason: "SENTRY_DSN unset" };

  const url = envelopeUrl(dsn);
  if (!url) return { sent: false, reason: "invalid SENTRY_DSN" };

  const error =
    err instanceof Error
      ? { name: err.name, message: err.message, stack: err.stack }
      : { name: "Error", message: String(err) };

  const event = eventPayload(error, context);
  const payload = JSON.stringify(event);
  const header = JSON.stringify({
    event_id: event.event_id,
    sent_at: new Date().toISOString(),
    sdk: { name: "garden.light", version: "0.1.0" },
  });
  const item = JSON.stringify({
    type: "event",
    content_type: "application/json",
    length: new TextEncoder().encode(payload).length,
  });
  const body = `${header}\n${item}\n${payload}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body,
    });
    if (!res.ok) {
      console.error("sentry capture failed", res.status);
      return { sent: false, reason: "provider rejected" };
    }
    return { sent: true };
  } catch (e) {
    console.error(
      "sentry capture error",
      e instanceof Error ? e.message : "error",
    );
    return { sent: false, reason: "network" };
  }
}
