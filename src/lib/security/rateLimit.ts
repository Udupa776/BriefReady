import { NextResponse } from "next/server";
import { ApiErrorCode, ApiErrorResponse } from "@/types";

export const MAX_INPUT_CHARS = 50000;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const RATE_LIMIT_MAX_REQUESTS = 20;

interface BucketEntry {
  timestamps: number[];
}

const rateLimitStore = new Map<string, BucketEntry>();

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  nowMs: number = Date.now(),
  maxRequests: number = RATE_LIMIT_MAX_REQUESTS,
  windowMs: number = RATE_LIMIT_WINDOW_MS
): RateLimitCheckResult {
  const normalizedKey = key.trim() || "anonymous";
  const cutoff = nowMs - windowMs;
  const existing = rateLimitStore.get(normalizedKey) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, oldest + windowMs - nowMs);
    rateLimitStore.set(normalizedKey, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      limit: maxRequests,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(nowMs);
  rateLimitStore.set(normalizedKey, { timestamps: recent });

  // Periodically prune stale buckets to prevent unbounded memory retention
  if (rateLimitStore.size > 5000) {
    for (const [k, entry] of rateLimitStore.entries()) {
      const valid = entry.timestamps.filter((ts) => ts > cutoff);
      if (valid.length === 0) {
        rateLimitStore.delete(k);
      } else {
        entry.timestamps = valid;
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    limit: maxRequests,
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  rateLimitStore.clear();
}

export function extractRateLimitKey(request: Request): string {
  const session = request.headers.get("x-briefready-session")?.trim();
  if (session) return `session:${session}`;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) return `ip:${firstIp}`;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return `ip:${realIp}`;

  return "ip:local";
}

export function apiErrorResponse(
  status: number,
  code: ApiErrorCode,
  message: string,
  details?: unknown,
  headers?: Record<string, string>
): NextResponse<ApiErrorResponse> {
  const body: ApiErrorResponse = {
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  };
  return NextResponse.json(body, { status, headers });
}

export function enforceRateLimit(
  request: Request
): NextResponse<ApiErrorResponse> | null {
  const key = extractRateLimitKey(request);
  const result = checkRateLimit(key);
  if (!result.allowed) {
    return apiErrorResponse(
      429,
      "RATE_LIMITED",
      `Rate limit exceeded (${RATE_LIMIT_MAX_REQUESTS} requests per minute). Please wait ${result.retryAfterSeconds}s and try again.`,
      { retryAfterSeconds: result.retryAfterSeconds },
      { "Retry-After": String(result.retryAfterSeconds) }
    );
  }
  return null;
}

export function checkRawPayloadLength(
  rawText: string
): NextResponse<ApiErrorResponse> | null {
  if (rawText.length > MAX_INPUT_CHARS) {
    return apiErrorResponse(
      413,
      "PAYLOAD_TOO_LARGE",
      `Input exceeds maximum allowed length of ${MAX_INPUT_CHARS} characters (received ${rawText.length}).`
    );
  }
  return null;
}
