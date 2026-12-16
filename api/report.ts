/*
 * Vercel function: error-report tunnel (Sentry's `tunnel` option).
 * Ad and tracker blockers (Brave Shields, uBlock…) block requests to sentry.io, so the website sends
 * its error reports here, to its own address, and this forwards them to Sentry unchanged.
 * Only envelopes for Bookly's own Sentry project are forwarded, so this can't be used as an open proxy.
 *
 * Environment: VITE_SENTRY_DSN (the same DSN the website uses).
 */

const MAX_BYTES = 200 * 1024; // 200 KB
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 30;

const MAX_IP_ENTRIES = 10_000;
const UPSTREAM_TIMEOUT_MS = 10_000;

// Best-effort in-memory rate limit per serverless instance
const ipLimits = new Map<string, { count: number; resetAt: number }>();

export function clientIp(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp) return vercelIp;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    // Use the rightmost hop appended by the trusted proxy rather than a client-forged leftmost value.
    const parts = forwarded.split(",").map((s) => s.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return "unknown";
}

export function checkRateLimit(
  ip: string,
  now: number = Date.now(),
): { limited: boolean; retryAfter?: number } {
  if (ipLimits.size >= MAX_IP_ENTRIES) {
    for (const [key, val] of ipLimits.entries()) {
      if (val.resetAt <= now) ipLimits.delete(key);
    }
    while (ipLimits.size >= MAX_IP_ENTRIES) {
      const oldest = ipLimits.keys().next().value;
      if (oldest === undefined) break;
      ipLimits.delete(oldest);
    }
  }

  const record = ipLimits.get(ip);
  if (!record || record.resetAt <= now) {
    ipLimits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { limited: false };
  }

  if (record.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfter = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
    return { limited: true, retryAfter };
  }

  record.count += 1;
  return { limited: false };
}

export function resetRateLimits(): void {
  ipLimits.clear();
}

type Target = { host: string; projectId: string };

/** Host and project id from a DSN like https://key@o123.ingest.us.sentry.io/456. */
export function parseDsn(dsn: string | undefined): Target | null {
  if (!dsn) return null;
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.replace(/^\/+|\/+$/g, "");
    if (url.protocol !== "https:" || !/^\d+$/.test(projectId)) return null;
    return { host: url.host, projectId };
  } catch {
    return null;
  }
}

/** The envelope's first line names the DSN it was written for; it must be ours. */
export function envelopeTarget(envelope: string): Target | null {
  const firstLine = envelope.slice(
    0,
    envelope.indexOf("\n") === -1 ? undefined : envelope.indexOf("\n"),
  );
  try {
    const header = JSON.parse(firstLine) as { dsn?: string };
    return parseDsn(header.dsn);
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const ip = clientIp(request);
  const { limited, retryAfter } = checkRateLimit(ip);
  if (limited) {
    return new Response("Too many requests", {
      status: 429,
      headers: { "Retry-After": String(retryAfter ?? 60) },
    });
  }

  const ours = parseDsn(process.env.VITE_SENTRY_DSN);
  if (!ours) return new Response("Not configured", { status: 503 });

  // Refuse a declared-too-big body before reading it; then count real bytes (Khmer text is 3 bytes a character).
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES)
    return new Response("Too large", { status: 413 });
  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BYTES)
    return new Response("Too large", { status: 413 });

  const target = envelopeTarget(body);
  if (
    !target ||
    target.host !== ours.host ||
    target.projectId !== ours.projectId
  ) {
    return new Response("Unknown project", { status: 400 });
  }

  try {
    const forwarded = await fetch(
      `https://${ours.host}/api/${ours.projectId}/envelope/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-sentry-envelope" },
        body,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      },
    );
    return new Response(null, { status: forwarded.ok ? 200 : forwarded.status });
  } catch {
    return new Response("Upstream unavailable", { status: 502 });
  }
}
