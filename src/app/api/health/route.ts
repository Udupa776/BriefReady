import { NextResponse } from "next/server";
import { getSafeHealthStatus } from "@/lib/env";
import {
  MAX_INPUT_CHARS,
  RATE_LIMIT_MAX_REQUESTS,
} from "@/lib/security/rateLimit";
import { HealthResponse } from "@/types";

export async function GET() {
  const status = getSafeHealthStatus();
  const payload: HealthResponse = {
    status: "ok",
    timestamp: new Date().toISOString(),
    llm: {
      configuredPrimary: status.configuredPrimary,
      groqConfigured: status.groqConfigured,
      groqModel: status.groqModel,
      geminiConfigured: status.geminiConfigured,
      geminiModel: status.geminiModel,
      fallbackEnabled: status.fallbackEnabled,
      deterministicFallbackEnabled: status.deterministicFallbackEnabled,
    },
    persistence: {
      supabaseConfigured: status.supabaseConfigured,
      localFallbackAvailable: true,
    },
    limits: {
      maxInputChars: MAX_INPUT_CHARS,
      rateLimitPerMinute: RATE_LIMIT_MAX_REQUESTS,
    },
  };

  return NextResponse.json(payload, { status: 200 });
}
