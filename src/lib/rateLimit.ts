import "server-only";

import { NextResponse } from "next/server";

/* ═══════════════════════════════════════════════════════════
   RATE LIMITING — fixed-window counters for the unauthenticated
   auth endpoints.

   Counters live in this process. That is correct while the portal
   runs as a single long-lived instance; with more than one replica
   each would count separately, so swap `store` for a shared
   (Redis-compatible) implementation of RateLimitStore first.
   ═══════════════════════════════════════════════════════════ */

interface Bucket {
  count: number;
  resetAt: number;
}

interface RateLimitStore {
  /** Adds one attempt and returns the bucket after the increment. */
  increment(key: string, windowMs: number, now: number): Bucket;
  reset(key: string): void;
}

const MAX_BUCKETS = 50_000;

class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, Bucket>();

  increment(key: string, windowMs: number, now: number): Bucket {
    const existing = this.buckets.get(key);
    if (existing && existing.resetAt > now) {
      existing.count += 1;
      return existing;
    }
    if (this.buckets.size >= MAX_BUCKETS) this.prune(now);
    const bucket = { count: 1, resetAt: now + windowMs };
    this.buckets.set(key, bucket);
    return bucket;
  }

  reset(key: string) {
    this.buckets.delete(key);
  }

  private prune(now: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    // Still full of live buckets (a flood of distinct keys): drop the
    // oldest so memory stays bounded.
    if (this.buckets.size >= MAX_BUCKETS) {
      let excess = this.buckets.size - MAX_BUCKETS + 1;
      for (const key of this.buckets.keys()) {
        if (excess-- <= 0) break;
        this.buckets.delete(key);
      }
    }
  }
}

const store: RateLimitStore = new MemoryStore();

const WINDOW_MS = 15 * 60 * 1000;

/* Attempts allowed per 15 minutes. A successful sign-in clears the two
   identifier counters, so these effectively count failures.
     identifierIp — one client guessing one account
     identifier   — one account attacked from many addresses
     ip           — one client spraying many accounts */
const LIMITS = {
  identifierIp: 5,
  identifier: 20,
  ip: 60,
} as const;

/** Address of the caller as reported by the hosting ingress, or null. */
export function clientIp(request: Request): string | null {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  // The last entry is the one appended by our own proxy; earlier entries
  // are supplied by the caller and cannot be trusted.
  const forwarded = request.headers.get("x-forwarded-for");
  const last = forwarded?.split(",").pop()?.trim();
  return last || null;
}

function keysFor(scope: string, ip: string | null, identifier?: string) {
  const id = identifier?.trim().toLowerCase();
  return {
    identifierIp: id && ip ? `${scope}:id-ip:${id}|${ip}` : null,
    identifier: id ? `${scope}:id:${id}` : null,
    // Shared across scopes: one address gets one budget for all of auth.
    ip: ip ? `auth:ip:${ip}` : null,
  };
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

/**
 * Records one attempt and reports whether it may proceed. `scope` keeps
 * counters of different endpoints apart; `identifier` is the account being
 * signed in to (omit for endpoints that are keyed by a secret token).
 */
export function consumeAuthAttempt(
  request: Request,
  scope: string,
  identifier?: string,
): RateLimitResult {
  const now = Date.now();
  const ip = clientIp(request);
  const keys = keysFor(scope, ip, identifier);

  let blockedUntil = 0;
  let blockedBy: string | null = null;
  for (const name of ["identifierIp", "identifier", "ip"] as const) {
    const key = keys[name];
    if (!key) continue;
    const bucket = store.increment(key, WINDOW_MS, now);
    if (bucket.count > LIMITS[name] && bucket.resetAt > blockedUntil) {
      blockedUntil = bucket.resetAt;
      blockedBy = name;
    }
  }

  if (!blockedBy) return { ok: true, retryAfterSeconds: 0 };

  // One structured line per blocked request — the hook for alerting on
  // anomalous attempt volumes.
  console.warn("security.rate_limited", {
    scope,
    limit: blockedBy,
    identifier: identifier ?? null,
    ip,
  });
  return {
    ok: false,
    retryAfterSeconds: Math.max(1, Math.ceil((blockedUntil - now) / 1000)),
  };
}

/** Clears the per-account counters after a successful sign-in. */
export function clearAuthAttempts(
  request: Request,
  scope: string,
  identifier: string,
) {
  const keys = keysFor(scope, clientIp(request), identifier);
  if (keys.identifierIp) store.reset(keys.identifierIp);
  if (keys.identifier) store.reset(keys.identifier);
}

export function tooManyAttemptsResponse(result: RateLimitResult) {
  return NextResponse.json(
    { error: "Too many attempts. Please try again later." },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    },
  );
}
