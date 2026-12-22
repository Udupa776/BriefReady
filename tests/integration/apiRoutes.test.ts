import { beforeEach, describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as briefPost } from "@/app/api/brief/route";
import { GET as healthGet } from "@/app/api/health/route";
import {
  DELETE as projectDelete,
  GET as projectGet,
} from "@/app/api/projects/[id]/route";
import {
  GET as projectsListGet,
  POST as projectsSavePost,
} from "@/app/api/projects/route";
import { POST as resolvePost } from "@/app/api/resolve/route";
import { POST as risksPost } from "@/app/api/risks/route";
import { POST as verifyPost } from "@/app/api/verify/route";
import { resetRateLimitStore } from "@/lib/security/rateLimit";
import {
  AnalyzeResponseSchema,
  ApiErrorResponseSchema,
  BriefResponseSchema,
  DEMO_SCENARIOS,
  HealthResponseSchema,
  ResolveResponseSchema,
  RisksResponseSchema,
  VerifyResponseSchema,
} from "@/types";

function jsonRequest(
  url: string,
  method: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-briefready-session": "integration-test-session",
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

describe("API Route Handlers Integration", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("GET /api/health returns safe config status without exposing secrets", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    const parsed = HealthResponseSchema.parse(data);
    expect(parsed.status).toBe("ok");
    expect(parsed.persistence.localFallbackAvailable).toBe(true);
    expect(JSON.stringify(data)).not.toContain("GROQ_API_KEY=");
    expect(JSON.stringify(data)).not.toContain("SERVICE_ROLE");
  });

  it("POST /api/analyze rejects empty, whitespace, >50k input, and malformed JSON", async () => {
    const emptyRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", { rawText: "" })
    );
    expect(emptyRes.status).toBe(400);
    ApiErrorResponseSchema.parse(await emptyRes.json());

    const wsRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", { rawText: "   \n\t  " })
    );
    expect(wsRes.status).toBe(400);
    ApiErrorResponseSchema.parse(await wsRes.json());

    const hugeRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: "a".repeat(50_001),
      })
    );
    expect(hugeRes.status).toBe(413);
    const hugeErr = ApiErrorResponseSchema.parse(await hugeRes.json());
    expect(hugeErr.error.code).toBe("PAYLOAD_TOO_LARGE");

    const badJsonRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{invalid json",
      })
    );
    expect(badJsonRes.status).toBe(400);
  });

  it("POST /api/analyze runs Scenarios A, C, D cleanly and verifies findings & readiness caps", async () => {
    // Scenario A: E-commerce contradiction + blocked FSM
    const resA = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_a.rawText,
        externalAiConsent: false,
      })
    );
    expect(resA.status).toBe(200);
    const parsedA = AnalyzeResponseSchema.parse(await resA.json());
    expect(parsedA.project.rir.domain).toBe("ecommerce");
    expect(
      parsedA.project.verification.contradictions.deterministic.length
    ).toBeGreaterThanOrEqual(1);
    expect(parsedA.project.readiness.totalScore).toBeLessThanOrEqual(45);

    // Scenario C: Numeric conflict <=200ms vs >=500ms + DR-GW-001 applicable
    const resC = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_c.rawText,
        externalAiConsent: false,
      })
    );
    expect(resC.status).toBe(200);
    const parsedC = AnalyzeResponseSchema.parse(await resC.json());
    expect(
      parsedC.project.verification.contradictions.deterministic.length
    ).toBeGreaterThanOrEqual(1);
    expect(parsedC.project.rir.detectedCapabilities).toContain("role_based_access");
    const cApplicableRuleIds = [
      ...parsedC.project.verification.coverage.buckets
        .missingDecisionsUnderApplicableRules,
      ...parsedC.project.verification.coverage.buckets
        .potentiallyMissingRequirements,
    ]
      .filter((r) => r.applicability === "applicable")
      .map((r) => r.ruleId);
    expect(cApplicableRuleIds).toContain("DR-GW-001");

    // Scenario F: Education domain + DR-ED-002 & DR-ED-005 applicable
    const resF = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_f.rawText,
        externalAiConsent: false,
      })
    );
    expect(resF.status).toBe(200);
    const parsedF = AnalyzeResponseSchema.parse(await resF.json());
    expect(parsedF.project.rir.domain).toBe("education");
    expect(parsedF.project.rir.detectedCapabilities).toEqual(
      expect.arrayContaining([
        "role_based_access",
        "course_enrollment",
        "minor_users",
      ])
    );
    const fApplicableRuleIds = [
      ...parsedF.project.verification.coverage.buckets
        .missingDecisionsUnderApplicableRules,
      ...parsedF.project.verification.coverage.buckets
        .potentiallyMissingRequirements,
    ]
      .filter((r) => r.applicability === "applicable")
      .map((r) => r.ruleId);
    expect(fApplicableRuleIds).toEqual(
      expect.arrayContaining(["DR-ED-002", "DR-ED-005"])
    );

    // Scenario D: Dependency cycle A -> B -> C -> A
    const resD = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_d.rawText,
        externalAiConsent: false,
      })
    );
    expect(resD.status).toBe(200);
    const parsedD = AnalyzeResponseSchema.parse(await resD.json());
    expect(parsedD.project.verification.dependencyGraph.cycles.length).toBeGreaterThanOrEqual(1);
    expect(parsedD.project.verification.dependencyGraph.topologicalOrder).toBeNull();
  });

  it("POST /api/verify, /api/risks, and /api/brief execute deterministically", async () => {
    const analyzeRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_b.rawText,
        externalAiConsent: false,
      })
    );
    const { project } = AnalyzeResponseSchema.parse(await analyzeRes.json());

    const verifyRes = await verifyPost(
      jsonRequest("http://localhost/api/verify", "POST", {
        rir: project.rir,
        clarifications: project.clarifications,
        existingRisks: project.risks,
      })
    );
    expect(verifyRes.status).toBe(200);
    const verified = VerifyResponseSchema.parse(await verifyRes.json());
    expect(verified.verification.isVerificationStale).toBe(false);

    const risksRes = await risksPost(
      jsonRequest("http://localhost/api/risks", "POST", {
        rir: project.rir,
        verification: verified.verification,
        existingRisks: project.risks,
      })
    );
    expect(risksRes.status).toBe(200);
    RisksResponseSchema.parse(await risksRes.json());

    const mdRes = await briefPost(
      jsonRequest("http://localhost/api/brief", "POST", {
        project,
        format: "markdown",
      })
    );
    expect(mdRes.status).toBe(200);
    const mdBrief = BriefResponseSchema.parse(await mdRes.json());
    expect(mdBrief.formatted).toContain(project.brief.projectTitle);

    const txtRes = await briefPost(
      jsonRequest("http://localhost/api/brief", "POST", {
        project,
        format: "text",
      })
    );
    expect(txtRes.status).toBe(200);
    const txtBrief = BriefResponseSchema.parse(await txtRes.json());
    expect(txtBrief.formatted).toBeTruthy();
  });

  it("POST /api/resolve enforces 409 APPROVAL_OVERRIDE_REQUIRED and runs 9-step closed-loop (Scenario E)", async () => {
    const analyzeRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_e.rawText,
        externalAiConsent: false,
      })
    );
    const { project } = AnalyzeResponseSchema.parse(await analyzeRes.json());
    const targetQuestion = project.clarifications[0];
    expect(targetQuestion).toBeDefined();

    // Phase (a): Submit stakeholder answer
    const phaseARes = await resolvePost(
      jsonRequest("http://localhost/api/resolve", "POST", {
        project,
        answers: [
          {
            questionId: targetQuestion!.id,
            answer:
              DEMO_SCENARIOS.scenario_e.sampleClarificationAnswer ??
              "API p95 latency <= 300ms.",
          },
        ],
        externalAiConsent: false,
      })
    );
    expect(phaseARes.status).toBe(200);
    const phaseA = ResolveResponseSchema.parse(await phaseARes.json());
    expect(phaseA.proposedChanges?.length).toBeGreaterThanOrEqual(1);
    const proposal = phaseA.proposedChanges![0]!;

    // If proposal targets a requirement, mark that requirement human-approved and test 409 guard
    if (proposal.targetRequirementId) {
      const approvedProject = {
        ...phaseA.project,
        rir: {
          ...phaseA.project.rir,
          requirements: phaseA.project.rir.requirements.map((r) =>
            r.id === proposal.targetRequirementId
              ? { ...r, approvalStatus: "approved" as const }
              : r
          ),
        },
      };

      const blockedRes = await resolvePost(
        jsonRequest("http://localhost/api/resolve", "POST", {
          project: approvedProject,
          applyDecisions: [
            {
              changeId: proposal.changeId,
              decision: "accepted",
              action: proposal.action,
              targetRequirementId: proposal.targetRequirementId,
              requiresApprovalOverride: true,
              approvalOverrideConfirmed: false,
              before: proposal.before,
              after: proposal.after,
              rationale: proposal.rationale,
            },
          ],
        })
      );
      expect(blockedRes.status).toBe(409);
      const err = ApiErrorResponseSchema.parse(await blockedRes.json());
      expect(err.error.code).toBe("APPROVAL_OVERRIDE_REQUIRED");
    }

    // Phase (b): Confirm override (or apply cleanly) and verify 9-step closed-loop trace
    const phaseBRes = await resolvePost(
      jsonRequest("http://localhost/api/resolve", "POST", {
        project: phaseA.project,
        applyDecisions: [
          {
            changeId: proposal.changeId,
            decision: "accepted",
            action: proposal.action,
            targetRequirementId: proposal.targetRequirementId,
            requiresApprovalOverride: proposal.requiresApprovalOverride,
            approvalOverrideConfirmed: true,
            before: proposal.before,
            after: proposal.after,
            rationale: proposal.rationale,
          },
        ],
      })
    );
    expect(phaseBRes.status).toBe(200);
    const phaseB = ResolveResponseSchema.parse(await phaseBRes.json());
    expect(phaseB.closedLoopTrace).toHaveLength(9);
    expect(phaseB.project.resolutionHistory.length).toBeGreaterThanOrEqual(1);
  });

  it("project persistence routes enforce session header, consent, and 501 fallback when Supabase is unset", async () => {
    const noSessionRes = await projectsListGet(
      new Request("http://localhost/api/projects", { method: "GET" })
    );
    expect(noSessionRes.status).toBe(400);

    const analyzeRes = await analyzePost(
      jsonRequest("http://localhost/api/analyze", "POST", {
        rawText: DEMO_SCENARIOS.scenario_e.rawText,
        externalAiConsent: false,
      })
    );
    const { project } = AnalyzeResponseSchema.parse(await analyzeRes.json());

    const noConsentRes = await projectsSavePost(
      jsonRequest("http://localhost/api/projects", "POST", {
        project,
        cloudStorageConsent: false,
      })
    );
    expect(noConsentRes.status).toBe(400);
    const consentErr = ApiErrorResponseSchema.parse(await noConsentRes.json());
    expect(consentErr.error.code).toBe("CONSENT_REQUIRED");

    const unconfiguredRes = await projectsListGet(
      jsonRequest("http://localhost/api/projects", "GET")
    );
    expect(unconfiguredRes.status).toBe(501);
    const storageErr = ApiErrorResponseSchema.parse(await unconfiguredRes.json());
    expect(storageErr.error.code).toBe("STORAGE_UNAVAILABLE");

    const getOneRes = await projectGet(
      jsonRequest("http://localhost/api/projects/proj_1", "GET"),
      { params: Promise.resolve({ id: "proj_1" }) }
    );
    expect(getOneRes.status).toBe(501);

    const delOneRes = await projectDelete(
      jsonRequest("http://localhost/api/projects/proj_1", "DELETE"),
      { params: Promise.resolve({ id: "proj_1" }) }
    );
    expect(delOneRes.status).toBe(501);
  });
});
