import { describe, expect, it } from "vitest";
import {
  analyzeScopeImpact,
  assessRisks,
  calculateReadiness,
  ClosedLoopApprovalError,
  compileToRIR,
  createRevisionSnapshot,
  diffRevisions,
  formatBriefMarkdown,
  formatBriefPlainText,
  generateBrief,
  generateBriefFromParts,
  runClosedLoopResolution,
  runFullVerification,
  runWhatIfSimulation,
} from "@/core";
import {
  DEMO_SCENARIOS,
  type AppliedResolutionDecision,
  type ClarificationQuestion,
  type ProjectRecord,
} from "@/types";

function buildProject(rawText: string): ProjectRecord {
  const rir = compileToRIR(rawText, null);
  const verification = runFullVerification(rir);
  const risks = assessRisks(rir, verification);
  const readiness = calculateReadiness(rir, verification, risks);
  const clarifications: ClarificationQuestion[] = [
    {
      id: "CLR-001",
      group: "Performance",
      priority: "high",
      question: "What is the target p95 latency for booking confirmation?",
      whyAsked: "Ambiguous term 'fast' lacks measurable SLA.",
      relatedRequirementIds: rir.requirements.map((r) => r.id),
      relatedFindingIds: [],
      relatedRuleIds: [],
      status: "open",
      clientAnswer: null,
      answeredAt: null,
    },
  ];
  const lastAnalysisMeta = {
    providerUsed: "deterministic" as const,
    modelUsed: "deterministic-fallback",
    analysisMode: "deterministic_fallback" as const,
    fallbackReason: "Test deterministic run",
    tokenUsage: null,
    apiRequestCount: 0,
    latencyMs: 12,
    redactedInput: false,
    consentProvided: false,
  };
  const brief = generateBriefFromParts({
    rir,
    verification,
    risks,
    readiness,
    clarifications,
    lastAnalysisMeta,
  });
  const rev1 = createRevisionSnapshot(rir, readiness.totalScore, risks.length, {
    version: 1,
    label: "Initial Analysis",
  });

  return {
    id: rir.projectId,
    name: rir.projectTitle,
    rir,
    verification,
    risks,
    readiness,
    clarifications,
    pendingProposedChanges: [],
    brief,
    revisions: [rev1],
    resolutionHistory: [],
    approvalHistory: [],
    lastAnalysisMeta,
    createdAt: rir.createdAt,
    updatedAt: rir.updatedAt,
  };
}

describe("9-Step Closed-Loop Resolution & Approval Override Guard", () => {
  it("blocks overwriting human-approved requirements without approvalOverrideConfirmed", () => {
    const project = buildProject(DEMO_SCENARIOS.scenario_e.rawText);
    const target = project.rir.requirements[0]!;
    target.approvalStatus = "approved";

    const decision: AppliedResolutionDecision = {
      changeId: "CHG-001",
      decision: "accepted",
      action: "update_requirement",
      targetRequirementId: target.id,
      requiresApprovalOverride: true,
      approvalOverrideConfirmed: false,
      before: { description: target.description },
      after: { description: "Updated description" },
      rationale: "Clarified requirement",
    };

    expect(() =>
      runClosedLoopResolution(project, [decision])
    ).toThrowError(ClosedLoopApprovalError);
  });

  it("executes all 9 steps, updates RIR/readiness/brief, and preserves originalRequestText & history (Scenario E)", () => {
    const project = buildProject(DEMO_SCENARIOS.scenario_e.rawText);
    const ambiguousReq =
      project.rir.requirements.find((r) => r.status === "ambiguous") ??
      project.rir.requirements[1]!;

    const decisions: AppliedResolutionDecision[] = [
      {
        changeId: "CHG-001",
        decision: "accepted",
        action: "update_requirement",
        targetRequirementId: ambiguousReq.id,
        requiresApprovalOverride: false,
        before: {
          description: ambiguousReq.description,
          status: ambiguousReq.status,
        },
        after: {
          description:
            "Booking search and confirmation API p95 latency must be <= 300ms under 500 concurrent users.",
          status: "confirmed",
          acceptanceCriteria: [
            "Booking search and confirmation API p95 latency <= 300ms at 500 concurrent users.",
          ],
        },
        rationale: "Applied client SLA clarification.",
      },
      {
        changeId: "CHG-002",
        decision: "accepted",
        action: "add_requirement",
        targetRequirementId: null,
        requiresApprovalOverride: false,
        before: null,
        after: {
          title: "Reservation Cancellation Policy",
          description:
            "Cancellations >= 24 hours before start receive 100% refund; within 24 hours incur 50% fee.",
          type: "functional",
          status: "confirmed",
          priority: "high",
          acceptanceCriteria: [
            "Cancellations >= 24h before start trigger 100% refund.",
          ],
        },
        rationale: "Added cancellation rule from client answer.",
      },
    ];

    const { project: updated, trace } = runClosedLoopResolution(
      project,
      decisions,
      {
        questionId: "CLR-001",
        question: project.clarifications[0]!.question,
        clientAnswer: DEMO_SCENARIOS.scenario_e.sampleClarificationAnswer,
      }
    );

    expect(trace).toHaveLength(9);
    expect(trace.map((t) => t.stepKey)).toEqual([
      "update_rir",
      "rerun_rules",
      "recalculate_domain_coverage",
      "rerun_constraint_and_dependency_checks",
      "rerun_supported_fsm_checks",
      "recalculate_risk_and_readiness",
      "update_explanations",
      "update_brief",
      "preserve_evidence_and_history",
    ]);

    expect(updated.rir.originalRequestText).toBe(
      project.rir.originalRequestText
    );
    expect(updated.verification.isVerificationStale).toBe(false);
    expect(updated.revisions).toHaveLength(2);
    expect(updated.resolutionHistory).toHaveLength(1);
    expect(updated.rir.requirements.length).toBe(
      project.rir.requirements.length + 1
    );
    expect(updated.readiness.totalScore).toBeGreaterThanOrEqual(
      project.readiness.totalScore
    );
  });
});

describe("Lifecycle Versioning, Impact, What-If & Brief Formatting", () => {
  it("diffs two revision snapshots and detects added/modified/removed items", () => {
    const project = buildProject(DEMO_SCENARIOS.scenario_e.rawText);
    const snap1 = project.revisions[0]!;
    const rir2 = structuredClone(project.rir);
    rir2.requirements[0]!.title = "Updated Title";
    rir2.requirements.pop();
    const snap2 = createRevisionSnapshot(rir2, 70, 3, { version: 2 });

    const diff = diffRevisions(snap1, snap2);
    expect(diff.fromVersion).toBe(1);
    expect(diff.toVersion).toBe(2);
    expect(diff.modified.some((m) => m.changedFields.includes("title"))).toBe(
      true
    );
    expect(diff.removed).toHaveLength(1);
  });

  it("computes scope impact and side-effect-free What-If simulation", () => {
    const project = buildProject(DEMO_SCENARIOS.scenario_e.rawText);
    const targetId = project.rir.requirements[0]!.id;
    const impact = analyzeScopeImpact(
      project.rir,
      [targetId],
      project.verification
    );
    expect(impact.changedRequirementIds).toEqual([targetId]);
    expect(impact.summary).toContain(targetId);

    const whatIf = runWhatIfSimulation(project, { type: "approve_all" });
    expect(whatIf.simulatedReadiness).toBeGreaterThanOrEqual(
      whatIf.baselineReadiness
    );
    // Baseline project must remain untouched
    expect(
      project.rir.requirements.every((r) => r.approvalStatus === "unreviewed")
    ).toBe(true);
  });

  it("formats generated brief in Markdown and Plain Text", () => {
    const project = buildProject(DEMO_SCENARIOS.scenario_a.rawText);
    const brief = generateBrief(project);
    const md = formatBriefMarkdown(brief);
    const txt = formatBriefPlainText(brief);

    expect(md).toContain("# ");
    expect(md).toContain("## Confirmed Requirements");
    expect(md).toContain("## Original Client Request");
    expect(txt).toContain("CONFIRMED REQUIREMENTS");
    expect(txt).toContain("ORIGINAL CLIENT REQUEST");
  });
});
