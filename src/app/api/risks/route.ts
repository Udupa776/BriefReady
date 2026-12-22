import { NextResponse } from "next/server";
import { assessRisks, calculateReadiness } from "@/core";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";
import { RisksRequestSchema, RisksResponse } from "@/types";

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

  const parsed = RisksRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid risks request payload.",
      parsed.error.flatten()
    );
  }

  try {
    const { rir, verification, existingRisks } = parsed.data;
    const risks = assessRisks(rir, verification, existingRisks);
    const readiness = calculateReadiness(rir, verification, risks);
    const response: RisksResponse = { risks, readiness };
    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to compute risks."
    );
  }
}
