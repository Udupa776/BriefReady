import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiErrorCode, ProjectRecord, ProjectSummary } from "@/types";
import { getSupabaseServerClient } from "./supabaseClient";

export class RepositoryError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = "RepositoryError";
    this.status = status;
    this.code = code;
  }
}

export function hashSessionId(sessionId: string): string {
  return createHash("sha256").update(sessionId.trim()).digest("hex");
}

export function requireSessionHash(request: Request): string {
  const sessionId = request.headers.get("x-briefready-session")?.trim();
  if (!sessionId || sessionId.length < 4) {
    throw new RepositoryError(
      400,
      "VALIDATION_ERROR",
      "Missing or invalid x-briefready-session header."
    );
  }
  return hashSessionId(sessionId);
}

export function toProjectSummary(project: ProjectRecord): ProjectSummary {
  return {
    id: project.id,
    name: project.name,
    domain: project.rir.domain,
    readinessScore: project.readiness.totalScore,
    riskCount: project.risks.length,
    requirementCount: project.rir.requirements.length,
    updatedAt: project.updatedAt,
  };
}

interface ProjectRow {
  id: string;
  owner_session_hash: string;
  name: string;
  domain: string;
  readiness_score: number;
  risk_count: number;
  requirement_count: number;
  payload: ProjectRecord;
  created_at: string;
  updated_at: string;
}

export class ProjectRepository {
  private readonly client: SupabaseClient | null;

  constructor(client?: SupabaseClient | null) {
    this.client = client !== undefined ? client : getSupabaseServerClient();
  }

  private assertClient(): SupabaseClient {
    if (!this.client) {
      throw new RepositoryError(
        501,
        "STORAGE_UNAVAILABLE",
        "Supabase cloud persistence is not configured on this server. Using browser localStorage fallback."
      );
    }
    return this.client;
  }

  async listProjects(ownerSessionHash: string): Promise<ProjectSummary[]> {
    const client = this.assertClient();
    const { data, error } = await client
      .from("projects")
      .select(
        "id, name, domain, readiness_score, risk_count, requirement_count, updated_at"
      )
      .eq("owner_session_hash", ownerSessionHash)
      .order("updated_at", { ascending: false });

    if (error) {
      throw new RepositoryError(
        500,
        "INTERNAL_ERROR",
        `Failed to list saved projects: ${error.message}`
      );
    }

    const rows = (data ?? []) as Array<
      Pick<
        ProjectRow,
        | "id"
        | "name"
        | "domain"
        | "readiness_score"
        | "risk_count"
        | "requirement_count"
        | "updated_at"
      >
    >;

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      domain: row.domain as ProjectSummary["domain"],
      readinessScore: Number(row.readiness_score),
      riskCount: Number(row.risk_count),
      requirementCount: Number(row.requirement_count),
      updatedAt: row.updated_at,
    }));
  }

  async getProjectById(
    ownerSessionHash: string,
    projectId: string
  ): Promise<ProjectRecord> {
    const client = this.assertClient();
    const { data, error } = await client
      .from("projects")
      .select("payload")
      .eq("id", projectId)
      .eq("owner_session_hash", ownerSessionHash)
      .maybeSingle();

    if (error) {
      throw new RepositoryError(
        500,
        "INTERNAL_ERROR",
        `Failed to load project: ${error.message}`
      );
    }

    if (!data || !data.payload) {
      throw new RepositoryError(
        404,
        "NOT_FOUND",
        `Project "${projectId}" was not found for this session.`
      );
    }

    return data.payload as ProjectRecord;
  }

  async saveProject(
    ownerSessionHash: string,
    project: ProjectRecord,
    cloudStorageConsent: boolean
  ): Promise<{ project: ProjectRecord; summary: ProjectSummary }> {
    if (!cloudStorageConsent) {
      throw new RepositoryError(
        400,
        "CONSENT_REQUIRED",
        "Explicit cloudStorageConsent=true is required before storing project data in Supabase."
      );
    }

    const client = this.assertClient();
    const { data: existingRow, error: checkError } = await client
      .from("projects")
      .select("id, owner_session_hash")
      .eq("id", project.id)
      .maybeSingle();

    if (checkError) {
      throw new RepositoryError(
        500,
        "INTERNAL_ERROR",
        `Failed to verify project ownership: ${checkError.message}`
      );
    }

    if (
      existingRow &&
      existingRow.owner_session_hash &&
      existingRow.owner_session_hash !== ownerSessionHash
    ) {
      throw new RepositoryError(
        404,
        "NOT_FOUND",
        `Project "${project.id}" belongs to another session.`
      );
    }

    const nowIso = new Date().toISOString();
    const normalized: ProjectRecord = {
      ...project,
      updatedAt: nowIso,
    };

    const summary = toProjectSummary(normalized);
    const row = {
      id: normalized.id,
      owner_session_hash: ownerSessionHash,
      name: normalized.name,
      domain: normalized.rir.domain,
      readiness_score: summary.readinessScore,
      risk_count: summary.riskCount,
      requirement_count: summary.requirementCount,
      payload: normalized,
      created_at: normalized.createdAt || nowIso,
      updated_at: nowIso,
    };

    const { error } = await client
      .from("projects")
      .upsert(row, { onConflict: "id" });

    if (error) {
      throw new RepositoryError(
        500,
        "INTERNAL_ERROR",
        `Failed to save project: ${error.message}`
      );
    }

    return { project: normalized, summary };
  }

  async deleteProject(
    ownerSessionHash: string,
    projectId: string
  ): Promise<{ deleted: true; id: string }> {
    const client = this.assertClient();
    const { data, error } = await client
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("owner_session_hash", ownerSessionHash)
      .select("id");

    if (error) {
      throw new RepositoryError(
        500,
        "INTERNAL_ERROR",
        `Failed to delete project: ${error.message}`
      );
    }

    if (!data || data.length === 0) {
      throw new RepositoryError(
        404,
        "NOT_FOUND",
        `Project "${projectId}" was not found for this session.`
      );
    }

    return { deleted: true, id: projectId };
  }
}
