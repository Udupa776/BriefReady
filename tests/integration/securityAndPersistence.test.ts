import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  deleteLocalProject,
  getOrCreateSessionId,
  loadActiveProjectId,
  loadLocalProjects,
  saveActiveProjectId,
  saveLocalProject,
} from "@/lib/persistence/localStore";
import {
  hashSessionId,
  ProjectRepository,
  RepositoryError,
} from "@/lib/persistence/projectRepository";
import {
  checkRateLimit,
  resetRateLimitStore,
} from "@/lib/security/rateLimit";
import { redactSensitiveText } from "@/lib/security/redactor";
import type { ProjectRecord } from "@/types";

function makeMinimalProject(id: string = "proj_test_1"): ProjectRecord {
  const now = new Date().toISOString();
  return {
    id,
    name: "Test Project",
    rir: {
      rirVersion: "1.0.0",
      projectId: id,
      projectTitle: "Test Project",
      summary: "Summary",
      domain: "general_web",
      detectedCapabilities: [],
      businessObjectives: [],
      targetUsers: ["Users"],
      stakeholders: [],
      originalRequestText: "Build a portal.",
      requirements: [],
      assumptions: [],
      deliverables: [],
      fsmCandidate: null,
      createdAt: now,
      updatedAt: now,
    },
    verification: {
      verifiedAt: now,
      isVerificationStale: false,
      staleReason: null,
      evidence: {
        totalChecked: 0,
        validExactMatches: 0,
        offsetMismatches: 0,
        unsupportedClaims: 0,
        items: [],
        methodologyNote: "Textual verification only.",
      },
      contradictions: { deterministic: [], aiSemanticCandidates: [] },
      dependencyGraph: {
        nodes: [],
        edges: [],
        cycles: [],
        topologicalOrder: [],
        missingDependencies: [],
        impactMap: {},
      },
      fsm: {
        status: "unsupported",
        reason: "No FSM",
        bounds: {
          maxStates: 200,
          maxDepth: 25,
          exploredStates: 0,
          exploredTransitions: 0,
          truncated: false,
        },
        model: null,
        failures: [],
      },
      interpretationSimulation: { isHypothetical: true, scenarios: [] },
      coverage: {
        domain: "general_web",
        detectedCapabilities: [],
        totalCandidateRules: 0,
        applicableCount: 0,
        notApplicableCount: 0,
        unknownApplicabilityCount: 0,
        satisfiedCount: 0,
        missingDecisionCount: 0,
        coveragePercentage: 100,
        buckets: {
          confirmedClientRequirements: [],
          missingDecisionsUnderApplicableRules: [],
          potentiallyMissingRequirements: [],
          optionalCapabilities: [],
          aiInferredAssumptions: [],
          notApplicableRules: [],
          unknownApplicabilityRules: [],
          aiSuggestionsExtra: [],
        },
      },
      findings: [],
    },
    risks: [],
    readiness: {
      completenessScore: 80,
      ambiguityContradictionResolutionScore: 100,
      acceptanceCriteriaCoverageScore: 80,
      dependencyHealthScore: 100,
      criticalRiskResolutionScore: 100,
      humanReviewScore: 0,
      rawWeightedScore: 82,
      totalScore: 82,
      capApplied: null,
      status: "ready_for_build",
      isHeuristicAssessment: true,
      disclaimer: "Heuristic",
    },
    clarifications: [],
    pendingProposedChanges: [],
    brief: {
      projectTitle: "Test Project",
      summary: "Summary",
      businessObjectives: [],
      targetUsers: ["Users"],
      originalRequestText: "Build a portal.",
      confirmedRequirements: [],
      functionalRequirements: [],
      nonFunctionalRequirements: [],
      ambiguousRequirements: [],
      conflictingRequirements: [],
      missingDecisions: [],
      assumptions: [],
      deliverables: [],
      acceptanceCriteria: [],
      openClarifications: [],
      risks: [],
      readiness: {
        completenessScore: 80,
        ambiguityContradictionResolutionScore: 100,
        acceptanceCriteriaCoverageScore: 80,
        dependencyHealthScore: 100,
        criticalRiskResolutionScore: 100,
        humanReviewScore: 0,
        rawWeightedScore: 82,
        totalScore: 82,
        capApplied: null,
        status: "ready_for_build",
        isHeuristicAssessment: true,
        disclaimer: "Heuristic",
      },
      customNotes: "",
      metadata: {
        generatedAt: now,
        providerUsed: "deterministic",
        analysisMode: "deterministic_fallback",
        isVerificationStale: false,
        rirVersion: "1.0.0",
      },
    },
    revisions: [],
    resolutionHistory: [],
    approvalHistory: [],
    lastAnalysisMeta: {
      providerUsed: "deterministic",
      modelUsed: "deterministic-heuristic-v1",
      analysisMode: "deterministic_fallback",
      fallbackReason: null,
      tokenUsage: null,
      apiRequestCount: 0,
      latencyMs: 5,
      redactedInput: false,
      consentProvided: false,
    },
    createdAt: now,
    updatedAt: now,
  };
}

describe("Security Redactor, Rate Limiter & Persistence", () => {
  beforeEach(() => {
    resetRateLimitStore();
    window.localStorage.clear();
  });

  it("redacts emails, phone numbers, API keys, and SSNs while leaving clean prose intact", () => {
    const input =
      "Contact alice@example.com or +1 (415) 555-0199 with Bearer abc123secrettoken and SSN 123-45-6789.";
    const res = redactSensitiveText(input);
    expect(res.redactedText).not.toContain("alice@example.com");
    expect(res.redactedText).not.toContain("555-0199");
    expect(res.redactedText).not.toContain("abc123secrettoken");
    expect(res.redactedText).not.toContain("123-45-6789");
    expect(res.redactionCount).toBeGreaterThanOrEqual(4);
    expect(res.categories).toEqual(
      expect.arrayContaining(["email", "phone_number", "api_key_or_token", "ssn"])
    );

    const clean = redactSensitiveText("Build a fast and secure web portal.");
    expect(clean.redactionCount).toBe(0);
    expect(clean.redactedText).toBe("Build a fast and secure web portal.");
  });

  it("enforces sliding-window rate limits (20 req/min)", () => {
    const baseTime = 1_700_000_000_000;
    for (let i = 0; i < 20; i++) {
      const check = checkRateLimit("session:test-user", baseTime + i * 100);
      expect(check.allowed).toBe(true);
    }
    const blocked = checkRateLimit("session:test-user", baseTime + 2500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // After window slides past 60s, requests are allowed again
    const allowedAgain = checkRateLimit("session:test-user", baseTime + 61_000);
    expect(allowedAgain.allowed).toBe(true);
  });

  it("enforces cloudStorageConsent and unavailable storage on ProjectRepository", async () => {
    const repoUnconfigured = new ProjectRepository(null);
    await expect(
      repoUnconfigured.listProjects(hashSessionId("sess-1"))
    ).rejects.toMatchObject({
      status: 501,
      code: "STORAGE_UNAVAILABLE",
    });

    const project = makeMinimalProject("proj_1");
    await expect(
      repoUnconfigured.saveProject(hashSessionId("sess-1"), project, false)
    ).rejects.toMatchObject({
      status: 400,
      code: "CONSENT_REQUIRED",
    });
  });

  it("isolates projects by owner_session_hash in ProjectRepository", async () => {
    const store = new Map<string, Record<string, unknown>>();

    const makeBuilder = () => {
      const filters: Record<string, unknown> = {};
      let mode: "select" | "delete" = "select";
      const builder = {
        select: vi.fn(() => builder),
        eq: vi.fn((col: string, val: unknown) => {
          filters[col] = val;
          return builder;
        }),
        order: vi.fn(async () => {
          const rows = Array.from(store.values()).filter(
            (r) => r.owner_session_hash === filters.owner_session_hash
          );
          return { data: rows, error: null };
        }),
        maybeSingle: vi.fn(async () => {
          const row = store.get(String(filters.id));
          if (!row) return { data: null, error: null };
          if (
            filters.owner_session_hash &&
            row.owner_session_hash !== filters.owner_session_hash
          ) {
            return { data: null, error: null };
          }
          return { data: row, error: null };
        }),
        upsert: vi.fn(async (row: Record<string, unknown>) => {
          store.set(String(row.id), row);
          return { error: null };
        }),
        delete: vi.fn(() => {
          mode = "delete";
          return builder;
        }),
        then: undefined as unknown,
      };
      // Support .delete().eq().eq().select()
      const originalSelect = builder.select;
      builder.select = vi.fn(() => {
        if (mode === "delete") {
          const row = store.get(String(filters.id));
          if (row && row.owner_session_hash === filters.owner_session_hash) {
            store.delete(String(filters.id));
            return Promise.resolve({ data: [{ id: row.id }], error: null });
          }
          return Promise.resolve({ data: [], error: null });
        }
        return originalSelect();
      });
      return builder;
    };

    const mockSupabase = {
      from: vi.fn(() => makeBuilder()),
    } as unknown as SupabaseClient;

    const repo = new ProjectRepository(mockSupabase);
    const ownerA = hashSessionId("session-A");
    const ownerB = hashSessionId("session-B");
    const project = makeMinimalProject("proj_iso_1");

    const saved = await repo.saveProject(ownerA, project, true);
    expect(saved.summary.id).toBe("proj_iso_1");

    const listA = await repo.listProjects(ownerA);
    expect(listA).toHaveLength(1);

    const listB = await repo.listProjects(ownerB);
    expect(listB).toHaveLength(0);

    await expect(repo.getProjectById(ownerB, "proj_iso_1")).rejects.toBeInstanceOf(
      RepositoryError
    );

    // Owner B cannot overwrite Owner A's project ID
    await expect(
      repo.saveProject(ownerB, project, true)
    ).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });

    const deleted = await repo.deleteProject(ownerA, "proj_iso_1");
    expect(deleted.deleted).toBe(true);
  });

  it("manages localStorage projects and session ID safely", () => {
    const sess1 = getOrCreateSessionId();
    const sess2 = getOrCreateSessionId();
    expect(sess1).toBe(sess2);
    expect(sess1.length).toBeGreaterThan(5);

    const p1 = makeMinimalProject("local_1");
    saveLocalProject(p1);
    saveActiveProjectId("local_1");

    expect(loadLocalProjects()).toHaveLength(1);
    expect(loadActiveProjectId()).toBe("local_1");

    deleteLocalProject("local_1");
    expect(loadLocalProjects()).toHaveLength(0);
    expect(loadActiveProjectId()).toBeNull();
  });
});
