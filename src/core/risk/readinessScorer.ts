import type {
  ReadinessBreakdown,
  ReadinessCap,
  ReadinessStatus,
  RIRDocument,
  RiskItem,
  VerificationReport,
} from "@/types";

const WEIGHTS = {
  completeness: 0.25,
  ambiguityContradictionResolution: 0.25,
  acceptanceCriteriaCoverage: 0.15,
  dependencyHealth: 0.1,
  criticalRiskResolution: 0.15,
  humanReview: 0.1,
} as const;

function clamp100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Computes the documented weighted heuristic project readiness score (0-100)
 * with hard caps for unresolved critical contradictions (<= 45) and
 * unresolved circular dependency cycles (<= 60).
 */
export function calculateReadiness(
  rir: RIRDocument,
  verification: VerificationReport,
  risks: RiskItem[]
): ReadinessBreakdown {
  const reqs = rir.requirements;
  const totalReqs = reqs.length;

  // 1. Completeness (25%): domain coverage + non-missing core fields
  const applicableCount = verification.coverage.applicableCount;
  const domainCoverageRatio =
    applicableCount > 0
      ? verification.coverage.coveragePercentage / 100
      : totalReqs > 0
        ? 1
        : 0;
  const nonMissingRatio =
    totalReqs > 0
      ? reqs.filter((r) => r.status !== "missing").length / totalReqs
      : 0;
  const completenessScore = clamp100(
    (domainCoverageRatio * 0.7 + nonMissingRatio * 0.3) * 100
  );

  // 2. Ambiguity & Contradiction Resolution (25%)
  const ambiguousReqs = reqs.filter((r) => r.status === "ambiguous").length;
  const conflictingReqs = reqs.filter((r) => r.status === "conflicting").length;
  const activeDetContradictions = verification.contradictions.deterministic.length;
  const activeAiContradictions =
    verification.contradictions.aiSemanticCandidates.length;

  const ambPenalty =
    totalReqs > 0 ? (ambiguousReqs / totalReqs) * 45 : 0;
  const conflictPenalty =
    activeDetContradictions * 35 +
    conflictingReqs * 15 +
    activeAiContradictions * 10;
  const ambiguityContradictionResolutionScore = clamp100(
    100 - ambPenalty - conflictPenalty
  );

  // 3. Acceptance Criteria Coverage (15%)
  const nonMissingReqs = reqs.filter((r) => r.status !== "missing");
  const withAcceptanceCriteria = nonMissingReqs.filter(
    (r) => r.acceptanceCriteria.length > 0
  ).length;
  const acceptanceCriteriaCoverageScore = clamp100(
    nonMissingReqs.length > 0
      ? (withAcceptanceCriteria / nonMissingReqs.length) * 100
      : 0
  );

  // 4. Dependency Health (10%)
  const cycleCount = verification.dependencyGraph.cycles.length;
  const missingDepCount =
    verification.dependencyGraph.missingDependencies.length;
  const dependencyHealthScore = clamp100(
    100 - cycleCount * 55 - missingDepCount * 20
  );

  // 5. Critical Risk Resolution (15%)
  const openCriticalRisks = risks.filter(
    (r) => r.resolutionStatus === "open" && r.severity === "critical"
  ).length;
  const openHighRisks = risks.filter(
    (r) => r.resolutionStatus === "open" && r.severity === "high"
  ).length;
  const openMediumRisks = risks.filter(
    (r) => r.resolutionStatus === "open" && r.severity === "medium"
  ).length;
  const criticalRiskResolutionScore = clamp100(
    100 - openCriticalRisks * 35 - openHighRisks * 15 - openMediumRisks * 5
  );

  // 6. Human Review Score (10%)
  const approvedCount = reqs.filter(
    (r) => r.approvalStatus === "approved"
  ).length;
  const humanReviewScore = clamp100(
    totalReqs > 0 ? (approvedCount / totalReqs) * 100 : 0
  );

  const rawWeightedScore = clamp100(
    completenessScore * WEIGHTS.completeness +
      ambiguityContradictionResolutionScore *
        WEIGHTS.ambiguityContradictionResolution +
      acceptanceCriteriaCoverageScore * WEIGHTS.acceptanceCriteriaCoverage +
      dependencyHealthScore * WEIGHTS.dependencyHealth +
      criticalRiskResolutionScore * WEIGHTS.criticalRiskResolution +
      humanReviewScore * WEIGHTS.humanReview
  );

  // Hard cap enforcement
  const unresolvedCriticalContradictionsCount =
    verification.contradictions.deterministic.filter(
      (c) => c.severity === "critical"
    ).length;
  const unresolvedCycleCount = verification.dependencyGraph.cycles.length;

  let totalScore = rawWeightedScore;
  let capApplied: ReadinessCap | null = null;

  if (unresolvedCriticalContradictionsCount > 0) {
    totalScore = Math.min(rawWeightedScore, 45);
    capApplied = {
      cappedAt: 45,
      reason: `${unresolvedCriticalContradictionsCount} unresolved critical contradiction(s) prevent readiness above 45.`,
    };
  } else if (unresolvedCycleCount > 0) {
    totalScore = Math.min(rawWeightedScore, 60);
    capApplied = {
      cappedAt: 60,
      reason: `${unresolvedCycleCount} unresolved circular dependency cycle(s) cap readiness at 60.`,
    };
  }

  let status: ReadinessStatus;
  if (totalScore < 50) {
    status = "not_ready";
  } else if (totalScore < 75 || capApplied !== null) {
    status = "needs_clarification";
  } else {
    status = "ready_for_build";
  }

  return {
    completenessScore,
    ambiguityContradictionResolutionScore,
    acceptanceCriteriaCoverageScore,
    dependencyHealthScore,
    criticalRiskResolutionScore,
    humanReviewScore,
    weights: { ...WEIGHTS },
    rawWeightedScore,
    totalScore,
    capApplied,
    status,
    isHeuristicAssessment: true,
    disclaimer:
      "Heuristic engineering readiness assessment combining rule coverage, deterministic verification, risk posture, and human approval progress. It is a decision-support indicator, not a formal certification.",
  };
}
