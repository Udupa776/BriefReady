import { NextResponse } from "next/server";
import {
  formatBriefMarkdown,
  formatBriefPlainText,
  generateBrief,
} from "@/core";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";
import { BriefRequestSchema, BriefResponse } from "@/types";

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

  const parsed = BriefRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid brief request payload.",
      parsed.error.flatten()
    );
  }

  try {
    const { project, format } = parsed.data;
    const brief = generateBrief(project);

    let formatted: string | undefined;
    if (format === "markdown") {
      formatted = formatBriefMarkdown(brief);
    } else if (format === "text") {
      formatted = formatBriefPlainText(brief);
    }

    const response: BriefResponse = {
      brief,
      ...(formatted !== undefined ? { formatted } : {}),
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to generate brief."
    );
  }
}
