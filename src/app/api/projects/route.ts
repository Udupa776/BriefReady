import { NextResponse } from "next/server";
import {
  ProjectRepository,
  RepositoryError,
  requireSessionHash,
} from "@/lib/persistence/projectRepository";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";
import { SaveProjectRequestSchema } from "@/types";

export async function GET(request: Request) {
  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) return rateLimitErr;

  try {
    const sessionHash = requireSessionHash(request);
    const repo = new ProjectRepository();
    const projects = await repo.listProjects(sessionHash);
    return NextResponse.json({ projects }, { status: 200 });
  } catch (err) {
    if (err instanceof RepositoryError) {
      return apiErrorResponse(err.status, err.code, err.message);
    }
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to list projects."
    );
  }
}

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

  const parsed = SaveProjectRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid save project payload.",
      parsed.error.flatten()
    );
  }

  try {
    const sessionHash = requireSessionHash(request);
    const repo = new ProjectRepository();
    const saved = await repo.saveProject(
      sessionHash,
      parsed.data.project,
      parsed.data.cloudStorageConsent
    );
    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    if (err instanceof RepositoryError) {
      return apiErrorResponse(err.status, err.code, err.message);
    }
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to save project."
    );
  }
}
