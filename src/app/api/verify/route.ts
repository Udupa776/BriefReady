import { NextResponse } from "next/server";
import {
  assessRisks,
  calculateReadiness,
  generateBriefFromParts,
  runFullVerification,
} from "@/core";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";
import { VerifyRequestSchema, VerifyResponse } from "@/types";

export async function POST(request: Request) {
  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) return rateLimitErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Request body must be valid JSON."
    );
  }

  const parsed = VerifyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid verification request payload.",
      parsed.error.flatten()
    );
  }

  try {
    const { rir, clarifications, existingRisks, lastAnalysisMeta, customNotes } =
      parsed.data;

    const verification = runFullVerification(rir);
    const risks = assessRisks(rir, verification, existingRisks);
    const readiness = calculateReadiness(rir, verification, risks);
    const brief = generateBriefFromParts({
      rir,
      verification,
      risks,
      readiness,
      clarifications,
      lastAnalysisMeta,
      customNotes,
    });

    const response: VerifyResponse = {
      verification,
      risks,
      readiness,
      brief,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to run verification."
    );
  }
}
