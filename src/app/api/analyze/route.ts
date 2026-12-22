import { NextResponse } from "next/server";
import {
  NonRequirementInputError,
  runAnalysisPipeline,
} from "@/lib/pipeline/runAnalysis";
import {
  apiErrorResponse,
  checkRawPayloadLength,
  enforceRateLimit,
} from "@/lib/security/rateLimit";
import { checkRequirementInputRelevance } from "@/lib/validation/inputRelevance";
import { AnalyzeRequestSchema, AnalyzeResponse } from "@/types";

function resolveRequestId(request: Request): string {
  const inbound = request.headers.get("x-request-id")?.trim();
  if (inbound && /^[a-zA-Z0-9_-]{4,64}$/.test(inbound)) {
    return inbound;
  }
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function logAnalyzeEvent(event: {
  requestId: string;
  status: number;
  durationMs: number;
  providerUsed?: string;
  analysisMode?: string;
  errorCode?: string;
}) {
  // Never log raw briefs, contact details, or secrets.
  console.info(
    JSON.stringify({
      scope: "api.analyze",
      requestId: event.requestId,
      status: event.status,
      durationMs: event.durationMs,
      providerUsed: event.providerUsed ?? null,
      analysisMode: event.analysisMode ?? null,
      errorCode: event.errorCode ?? null,
    })
  );
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  const requestId = resolveRequestId(request);
  const reqHeaders = { "x-request-id": requestId };

  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) {
    rateLimitErr.headers.set("x-request-id", requestId);
    logAnalyzeEvent({
      requestId,
      status: rateLimitErr.status,
      durationMs: Date.now() - startedAt,
      errorCode: "RATE_LIMITED",
    });
    return rateLimitErr;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logAnalyzeEvent({
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "VALIDATION_ERROR",
    });
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Request body must be valid JSON.",
      undefined,
      reqHeaders
    );
  }

  if (
    body &&
    typeof body === "object" &&
    "rawText" in body &&
    typeof (body as { rawText?: unknown }).rawText === "string"
  ) {
    const sizeErr = checkRawPayloadLength(
      (body as { rawText: string }).rawText
    );
    if (sizeErr) {
      sizeErr.headers.set("x-request-id", requestId);
      logAnalyzeEvent({
        requestId,
        status: sizeErr.status,
        durationMs: Date.now() - startedAt,
        errorCode: "PAYLOAD_TOO_LARGE",
      });
      return sizeErr;
    }
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    logAnalyzeEvent({
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "VALIDATION_ERROR",
    });
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid analysis request payload.",
      parsed.error.flatten(),
      reqHeaders
    );
  }

  const relevance = checkRequirementInputRelevance(parsed.data.rawText);
  if (!relevance.isRelevant) {
    logAnalyzeEvent({
      requestId,
      status: 400,
      durationMs: Date.now() - startedAt,
      errorCode: "VALIDATION_ERROR",
    });
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      relevance.message ??
        "This input does not appear to contain software project requirements.",
      { reason: relevance.reason },
      reqHeaders
    );
  }

  try {
    const { project, meta } = await runAnalysisPipeline({
      rawText: parsed.data.rawText,
      projectName: parsed.data.projectName,
      redactSensitiveData: parsed.data.redactSensitiveData,
      externalAiConsent: parsed.data.externalAiConsent,
    });

    const response: AnalyzeResponse = { project, meta };
    logAnalyzeEvent({
      requestId,
      status: 200,
      durationMs: Date.now() - startedAt,
      providerUsed: meta.providerUsed,
      analysisMode: meta.analysisMode,
    });
    return NextResponse.json(response, { status: 200, headers: reqHeaders });
  } catch (err) {
    if (err instanceof NonRequirementInputError) {
      logAnalyzeEvent({
        requestId,
        status: 400,
        durationMs: Date.now() - startedAt,
        errorCode: "VALIDATION_ERROR",
      });
      return apiErrorResponse(
        400,
        "VALIDATION_ERROR",
        err.message,
        { reason: "no_requirements_detected" },
        reqHeaders
      );
    }
    logAnalyzeEvent({
      requestId,
      status: 500,
      durationMs: Date.now() - startedAt,
      errorCode: "INTERNAL_ERROR",
    });
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to execute analysis pipeline.",
      undefined,
      reqHeaders
    );
  }
}
