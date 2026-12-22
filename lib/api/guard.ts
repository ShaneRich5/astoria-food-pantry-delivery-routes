/**
 * Guards for the API routes that spend the pantry's map-service quota
 * (address lookup, street directions, printed map images). There is no app
 * login, so these keep other websites from using the routes through a
 * visitor's browser and slow down scripts that hammer them.
 *
 * The rate limit is kept in memory, so on Vercel each server instance counts
 * separately and a cold start resets it. It's a speed bump, not a quota: a
 * Vercel Firewall rate-limit rule is the durable control (see
 * docs/production-readiness.md).
 */

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Rejects requests a browser marks as coming from another site. Requests
 * with no browser headers (curl, server-to-server) pass here and are left
 * to the rate limit.
 */
export function rejectCrossSite(request: Request): Response | null {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return forbidden();

  const origin = request.headers.get("origin");
  if (origin) {
    const host =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      // "null" or a malformed Origin is never this site.
    }
    if (!host || originHost !== host) return forbidden();
  }
  return null;
}

function forbidden(): Response {
  return Response.json(
    { error: "This endpoint only answers the planner itself." },
    { status: 403, headers: NO_STORE },
  );
}

/** The caller's IP as Vercel reports it; one shared bucket if unknown. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip")?.trim() || "unknown";
}

export interface RateLimiter {
  /** Counts one request for `key`; returns a 429 response once over. */
  check(key: string, now?: number): Response | null;
}

/** Fixed-window counter per key: `limit` requests per `windowMs`. */
export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 5_000,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}): RateLimiter {
  const windows = new Map<string, { start: number; count: number }>();

  return {
    check(key, now = Date.now()) {
      let entry = windows.get(key);
      if (!entry || now - entry.start >= windowMs) {
        if (!entry && windows.size >= maxKeys) {
          // Drop expired windows; if that frees nothing, forget the oldest.
          for (const [k, w] of windows) {
            if (now - w.start >= windowMs) windows.delete(k);
          }
          if (windows.size >= maxKeys) {
            const oldest = windows.keys().next().value;
            if (oldest !== undefined) windows.delete(oldest);
          }
        }
        entry = { start: now, count: 0 };
        windows.set(key, entry);
      }
      entry.count += 1;
      if (entry.count <= limit) return null;

      const retryAfter = Math.max(
        1,
        Math.ceil((entry.start + windowMs - now) / 1000),
      );
      return Response.json(
        { error: "Too many requests. Wait a minute and try again." },
        {
          status: 429,
          headers: { ...NO_STORE, "Retry-After": String(retryAfter) },
        },
      );
    },
  };
}

/** Runs both guards; returns the response to send if either refuses. */
export function guardRequest(
  request: Request,
  limiter: RateLimiter,
): Response | null {
  return rejectCrossSite(request) ?? limiter.check(clientKey(request));
}
