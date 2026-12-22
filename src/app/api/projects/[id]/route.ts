import { NextResponse } from "next/server";
import {
  ProjectRepository,
  RepositoryError,
  requireSessionHash,
} from "@/lib/persistence/projectRepository";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) return rateLimitErr;

  try {
    const { id } = await context.params;
    const sessionHash = requireSessionHash(request);
    const repo = new ProjectRepository();
    const project = await repo.getProjectById(sessionHash, id);
    return NextResponse.json({ project }, { status: 200 });
  } catch (err) {
    if (err instanceof RepositoryError) {
      return apiErrorResponse(err.status, err.code, err.message);
    }
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to load project."
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) return rateLimitErr;

  try {
    const { id } = await context.params;
    const sessionHash = requireSessionHash(request);
    const repo = new ProjectRepository();
    const result = await repo.deleteProject(sessionHash, id);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof RepositoryError) {
      return apiErrorResponse(err.status, err.code, err.message);
    }
    return apiErrorResponse(
      500,
      "INTERNAL_ERROR",
      err instanceof Error ? err.message : "Failed to delete project."
    );
  }
}
