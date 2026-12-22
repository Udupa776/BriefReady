import { RISK_RULES } from "@/knowledge";
import type {
  ExplainabilityPayload,
  RIRDocument,
  RiskItem,
  RiskRule,
  RiskSummary,
  SeverityLevel,
  VerificationReport,
} from "@/types";

function scoreToSeverity(score: number): SeverityLevel {
  if (score >= 20) return "critical";
  if (score >= 12) return "high";
  if (score >= 6) return "medium";
  return "low";
}

function clamp1to5(val: number): number {
  return Math.max(1, Math.min(5, Math.round(val)));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

interface RuleEvaluationContext {
  matchedFindings: ExplainabilityPayload[];
  affectedReqIds: string[];
  likelihood: number;
  impact: number;
  likelihoodRationale: string;
  impactRationale: string;
  description: string;
}

function evaluateRiskRule(
  rule: RiskRule,
  rir: RIRDocument,
  verification: VerificationReport
): RuleEvaluationContext | null {
  const reqMap = new Map(rir.requirements.map((r) => [r.id, r]));
  const findings = verification.findings;

  const hasHighOrCriticalPriority = (ids: string[]) =>
    ids.some((id) => {
      const p = reqMap.get(id)?.priority;
      return p === "critical" || p === "high";
    });

  switch (rule.ruleId) {
    case "RK-001": {
      const matched = findings.filter((f) => f.classification === "ambiguity");
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      let likelihood = rule.baseLikelihood;
      if (matched.length >= 3) likelihood += 1;
      if (
        affected.some(
          (id) => (reqMap.get(id)?.acceptanceCriteria.length ?? 0) === 0
        ) &&
        hasHighOrCriticalPriority(affected)
      ) {
        likelihood += 1;
      }
      const impact = hasHighOrCriticalPriority(affected)
        ? Math.max(rule.baseImpact, 4)
        : rule.baseImpact;
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: clamp1to5(likelihood),
        impact: clamp1to5(impact),
        likelihoodRationale: `${matched.length} ambiguity finding(s) detected across ${affected.length} requirement(s).`,
        impactRationale: hasHighOrCriticalPriority(affected)
          ? "Affects high/critical-priority requirements lacking measurable targets."
          : "Moderate downstream rework impact if subjective wording persists.",
        description: `${matched.length} requirement(s) contain vague or unquantified language that prevents objective verification.`,
      };
    }

    case "RK-002": {
      const missingCount =
        verification.coverage.buckets.missingDecisionsUnderApplicableRules
          .length;
      const matched = findings.filter(
        (f) => f.classification === "missing_decision"
      );
      if (missingCount === 0 && matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      const likelihood =
        missingCount >= 4 ? Math.min(5, rule.baseLikelihood + 1) : rule.baseLikelihood;
      const impact =
        missingCount >= 3 || verification.coverage.coveragePercentage < 60
          ? 4
          : rule.baseImpact;
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: clamp1to5(likelihood),
        impact: clamp1to5(impact),
        likelihoodRationale: `${missingCount} applicable domain rule(s) have missing decisions (${verification.coverage.coveragePercentage}% coverage).`,
        impactRationale:
          impact >= 4
            ? "Domain coverage is below 60% or >=3 applicable decisions are missing."
            : "Missing domain decisions delay design and acceptance sign-off.",
        description: `${missingCount} applicable ${rir.domain.replace(/_/g, " ")} requirement decision(s) are missing or unresolved.`,
      };
    }

    case "RK-003": {
      const activeDet = verification.contradictions.deterministic;
      const matched = findings.filter(
        (f) =>
          f.classification === "contradiction" &&
          f.verificationStatus !== "resolved"
      );
      if (activeDet.length === 0 && matched.length === 0) return null;
      const affected = Array.from(
        new Set([
          ...activeDet.flatMap((c) => c.affectedRequirementIds),
          ...matched.flatMap((f) => f.affectedRequirementIds),
        ])
      );
      const isDeterministic = activeDet.length > 0;
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: isDeterministic ? 5 : 4,
        impact: isDeterministic ? 5 : 4,
        likelihoodRationale: isDeterministic
          ? `${activeDet.length} deterministic contradiction(s) mathematically proven across structured constraints.`
          : `${matched.length} semantic contradiction candidate(s) flagged for review.`,
        impactRationale: isDeterministic
          ? "Conflicting requirements cannot be satisfied simultaneously and block build readiness."
          : "Potential contradiction may force redesign if confirmed.",
        description: isDeterministic
          ? `${activeDet.length} verified deterministic contradiction(s) detected across requirements ${affected.join(", ")}.`
          : `${matched.length} AI semantic contradiction candidate(s) require stakeholder clarification.`,
      };
    }

    case "RK-004": {
      const cycles = verification.dependencyGraph.cycles;
      if (cycles.length === 0) return null;
      const matched = findings.filter(
        (f) => f.classification === "dependency_cycle"
      );
      const affected = Array.from(new Set(cycles.flat()));
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: 5,
        impact: cycles.length >= 2 ? 5 : 4,
        likelihoodRationale: `${cycles.length} circular dependency cycle(s) verified via 3-color DFS.`,
        impactRationale:
          "Circular dependencies block topological build ordering and create initialization deadlocks.",
        description: `Detected ${cycles.length} circular dependency cycle(s): ${cycles.map((c) => c.join(" -> ")).join("; ")}.`,
      };
    }

    case "RK-005": {
      const numericContradictions = verification.contradictions.deterministic.filter(
        (c) => c.category === "numeric" || c.category === "deadline"
      );
      const realtimeAmbiguity = findings.filter(
        (f) =>
          f.classification === "ambiguity" &&
          /real-?time|latency|scalable|concurrent/i.test(f.explanation)
      );
      if (numericContradictions.length === 0 && realtimeAmbiguity.length === 0) {
        return null;
      }
      const matched = [
        ...findings.filter((f) =>
          numericContradictions.some((c) => c.findingId === f.findingId)
        ),
        ...realtimeAmbiguity,
      ];
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: numericContradictions.length > 0 ? 5 : 3,
        impact: numericContradictions.length > 0 ? 4 : 3,
        likelihoodRationale:
          numericContradictions.length > 0
            ? `${numericContradictions.length} incompatible numeric performance/deadline constraint pair(s) found.`
            : "Unbounded real-time or concurrency expectations identified.",
        impactRationale:
          "Conflicting or unquantified technical targets jeopardize architecture feasibility.",
        description:
          "Technical feasibility is threatened by incompatible numeric bounds or unquantified scale/latency expectations.",
      };
    }

    case "RK-006": {
      const matched = findings.filter((f) => f.classification === "security_gap");
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      const sensitiveDomain =
        rir.domain === "banking_finance" ||
        rir.domain === "healthcare" ||
        rir.detectedCapabilities.includes("online_payment");
      const impact = sensitiveDomain || matched.length >= 3 ? 5 : 4;
      const likelihood = matched.length >= 3 ? 5 : 4;
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood,
        impact,
        likelihoodRationale: `${matched.length} security requirement gap(s) flagged by conditional security rules.`,
        impactRationale: sensitiveDomain
          ? "Sensitive domain/payment capabilities elevate missing security requirement impact to critical (5)."
          : "Missing authentication/RBAC/input controls expose design rework risk.",
        description: `${matched.length} security requirement control(s) (authentication, RBAC, validation, or audit logging) are missing or underspecified.`,
      };
    }

    case "RK-007": {
      const privacyKeywords = /\b(?:privacy|phi|pii|personal|patient|medical|insurance|consent|retention|delete|minor|guardian|encrypt)\b/i;
      const matched = findings.filter(
        (f) =>
          (f.classification === "security_gap" ||
            f.classification === "domain_gap") &&
          (privacyKeywords.test(f.title) || privacyKeywords.test(f.explanation))
      );
      const hasSensitiveData =
        rir.detectedCapabilities.includes("phi_handling") ||
        rir.detectedCapabilities.includes("minor_users") ||
        rir.detectedCapabilities.includes("minor_guardian_access") ||
        rir.domain === "healthcare";
      if (matched.length === 0 && !hasSensitiveData) return null;
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: matched.length >= 2 ? 4 : 3,
        impact: hasSensitiveData ? 5 : 4,
        likelihoodRationale: `${matched.length} privacy/data-handling gap finding(s) detected.`,
        impactRationale: hasSensitiveData
          ? "PHI/minor-data handling elevates privacy gap impact to 5."
          : "Underspecified PII retention and consent creates privacy rework risk.",
        description:
          "Sensitive personal, clinical, or minor data flows lack explicit consent, encryption, or retention requirements.",
      };
    }

    case "RK-008": {
      const perfRegex = /\b(?:fast|scalable|high performance|latency|throughput|concurrent|pagination|ms)\b/i;
      const matched = findings.filter(
        (f) =>
          (f.classification === "ambiguity" ||
            f.classification === "quality_defect") &&
          (perfRegex.test(f.title) || perfRegex.test(f.explanation))
      );
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: matched.length >= 2 ? 4 : 3,
        impact: 4,
        likelihoodRationale: `${matched.length} unquantified performance/scalability finding(s) detected.`,
        impactRationale:
          "Missing latency and concurrency thresholds prevent load-testing and capacity planning.",
        description:
          "Performance or scalability expectations are stated qualitatively without latency, throughput, or pagination bounds.",
      };
    }

    case "RK-009": {
      const domainGaps = findings.filter(
        (f) =>
          f.classification === "domain_gap" ||
          f.classification === "ai_suggestion"
      );
      const unacceptedAssumptions = rir.assumptions.filter(
        (a) => !a.acceptedByHuman
      );
      const openScopeFindings = findings.filter((f) =>
        /scope|etc\.|various|and more/i.test(f.explanation)
      );
      const matched = [...domainGaps, ...openScopeFindings];
      if (matched.length === 0 && unacceptedAssumptions.length === 0) {
        return null;
      }
      const affected = Array.from(
        new Set([
          ...matched.flatMap((f) => f.affectedRequirementIds),
          ...unacceptedAssumptions.flatMap((a) => a.linkedRequirementIds),
        ])
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood:
          unacceptedAssumptions.length >= 2 || matched.length >= 3 ? 4 : 3,
        impact: 3,
        likelihoodRationale: `${matched.length} scope/domain gap(s) and ${unacceptedAssumptions.length} unreviewed assumption(s) detected.`,
        impactRationale:
          "Unbounded scope and unconfirmed assumptions frequently expand sprint scope mid-build.",
        description:
          "Project scope includes unconfirmed assumptions or open-ended domain capabilities.",
      };
    }

    case "RK-010": {
      const total = rir.requirements.length;
      if (total === 0) return null;
      const unreviewed = rir.requirements.filter(
        (r) => r.approvalStatus === "unreviewed" || r.approvalStatus === "needs_revision"
      );
      if (unreviewed.length === 0) return null;
      const ratio = unreviewed.length / total;
      const likelihood = ratio > 0.5 ? 4 : 3;
      const impact = unreviewed.some(
        (r) => r.priority === "critical" || r.priority === "high"
      )
        ? 3
        : 2;
      return {
        matchedFindings: [],
        affectedReqIds: unreviewed.map((r) => r.id),
        likelihood,
        impact,
        likelihoodRationale: `${unreviewed.length} of ${total} requirements (${Math.round(ratio * 100)}%) await explicit human review.`,
        impactRationale:
          "Proceeding without explicit stakeholder sign-off risks building misaligned features.",
        description: `${unreviewed.length} requirement(s) have not yet received explicit human approval.`,
      };
    }

    case "RK-011": {
      if (verification.fsm.status !== "verified_failure") return null;
      const matched = findings.filter(
        (f) => f.classification === "behavioural_failure"
      );
      const affected = Array.from(
        new Set([
          ...verification.fsm.failures.flatMap((f) => f.affectedRequirementIds),
          ...matched.flatMap((f) => f.affectedRequirementIds),
        ])
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: 5,
        impact: verification.fsm.failures.some(
          (f) =>
            f.type === "blocked_workflow" ||
            f.type === "incompatible_precondition"
        )
          ? 5
          : 4,
        likelihoodRationale: `Bounded FSM verification produced ${verification.fsm.failures.length} reproducible counterexample(s).`,
        impactRationale:
          "Core user workflows hit dead ends or blocked guards before reaching intended goal states.",
        description: `FSM behavioural verification identified ${verification.fsm.failures.length} workflow failure(s) preventing goal completion.`,
      };
    }

    case "RK-012": {
      const matched = findings.filter(
        (f) =>
          f.classification === "quality_defect" ||
          f.classification === "unsupported_evidence"
      );
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: matched.length >= 4 ? 5 : matched.length >= 2 ? 4 : 3,
        impact: matched.some((f) => f.classification === "unsupported_evidence")
          ? 4
          : 3,
        likelihoodRationale: `${matched.length} requirement quality or evidence traceability defect(s) detected.`,
        impactRationale:
          "Missing acceptance criteria, failure paths, and provenance increase QA and implementation rework.",
        description: `${matched.length} quality or source-traceability defect(s) elevate rework risk during implementation.`,
      };
    }

    case "RK-013": {
      const hasIntegrationCaps =
        rir.detectedCapabilities.includes("online_payment") ||
        rir.detectedCapabilities.includes("physical_shipping") ||
        rir.detectedCapabilities.includes("phi_handling") ||
        rir.requirements.some((r) =>
          /\b(?:gateway|webhook|insurance|api|stripe|ehr|shipping)\b/i.test(
            r.description
          )
        );
      if (!hasIntegrationCaps) return null;
      const matched = findings.filter(
        (f) =>
          (f.classification === "missing_decision" ||
            f.classification === "quality_defect" ||
            f.classification === "security_gap") &&
          /\b(?:payment|gateway|shipping|webhook|interface|api|insurance|external)\b/i.test(
            `${f.title} ${f.explanation}`
          )
      );
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: matched.length >= 2 ? 4 : 3,
        impact: 4,
        likelihoodRationale: `${matched.length} external interface/integration gap finding(s) detected.`,
        impactRationale:
          "Underspecified payment, shipping, or external API contracts frequently block integration testing.",
        description:
          "External integration boundaries (payment gateways, shipping tracking, or external APIs) lack explicit interface and failure rules.",
      };
    }

    case "RK-014": {
      const regulatedDomain =
        rir.domain === "healthcare" ||
        rir.domain === "banking_finance" ||
        rir.detectedCapabilities.includes("phi_handling") ||
        rir.detectedCapabilities.includes("minor_users") ||
        rir.detectedCapabilities.includes("minor_guardian_access");
      if (!regulatedDomain) return null;
      const matched = findings.filter(
        (f) =>
          f.classification === "domain_gap" ||
          f.classification === "missing_decision" ||
          f.classification === "security_gap"
      );
      if (matched.length === 0) return null;
      const affected = Array.from(
        new Set(matched.flatMap((f) => f.affectedRequirementIds))
      );
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: matched.length >= 3 ? 4 : 3,
        impact: 5,
        likelihoodRationale: `Regulated domain (${rir.domain}) has ${matched.length} unresolved domain/privacy/audit gap(s).`,
        impactRationale:
          "Healthcare, financial, and minor-data obligations carry severe compliance uncertainty if unspecified.",
        description: `Regulated domain (${rir.domain.replace(/_/g, " ")}) has unresolved consent, audit, or data-protection decisions.`,
      };
    }

    case "RK-015": {
      const missingDeps = verification.dependencyGraph.missingDependencies;
      if (missingDeps.length === 0) return null;
      const matched = findings.filter(
        (f) => f.classification === "missing_dependency"
      );
      const affected = Array.from(new Set(missingDeps.map((m) => m.sourceId)));
      return {
        matchedFindings: matched,
        affectedReqIds: affected,
        likelihood: 4,
        impact: missingDeps.length >= 2 ? 4 : 3,
        likelihoodRationale: `${missingDeps.length} dangling dependency target(s) referenced in RIR.`,
        impactRationale:
          "Missing prerequisites leave dependent requirements unimplementable until clarified.",
        description: `${missingDeps.length} requirement(s) depend on undefined requirement targets.`,
      };
    }

    default:
      return null;
  }
}

/**
 * Generates deterministic, explainable RiskItem[] objects across the 14 risk
 * categories using RISK_RULES and preserves human resolutionStatus by riskKey.
 */
export function assessRisks(
  rir: RIRDocument,
  verification: VerificationReport,
  existingRisks: RiskItem[] = []
): RiskItem[] {
  const existingByKey = new Map<string, RiskItem>();
  for (const r of existingRisks) {
    existingByKey.set(r.riskKey, r);
  }

  const risks: RiskItem[] = [];
  const reqMap = new Map(rir.requirements.map((r) => [r.id, r]));

  for (const rule of RISK_RULES) {
    const ctx = evaluateRiskRule(rule, rir, verification);
    if (!ctx) continue;

    const sortedAffected = [...ctx.affectedReqIds].sort();
    const triggerSlug = slugify(`${rule.ruleId}_${rule.triggerValue}`);
    const riskKey = `${rule.category}::${sortedAffected.join(",")}::${triggerSlug}`;

    const score = ctx.likelihood * ctx.impact;
    const severity = scoreToSeverity(score);

    const sourceEvidence = Array.from(
      new Set(
        sortedAffected
          .map((id) => reqMap.get(id)?.sourceQuote)
          .filter((q): q is string => Boolean(q))
      )
    );

    const previous = existingByKey.get(riskKey);

    risks.push({
      id: `RSK-${String(risks.length + 1).padStart(3, "0")}`,
      riskKey,
      title: rule.title,
      description: ctx.description,
      category: rule.category,
      affectedRequirements: sortedAffected,
      sourceEvidence,
      likelihood: ctx.likelihood,
      impact: ctx.impact,
      score,
      severity,
      mitigationRecommendation:
        previous?.mitigationRecommendation || rule.mitigationTemplate,
      resolutionStatus: previous?.resolutionStatus ?? "open",
      scoringExplanation: {
        likelihoodRationale: ctx.likelihoodRationale,
        impactRationale: ctx.impactRationale,
        formula: `score = likelihood (${ctx.likelihood}) × impact (${ctx.impact}) = ${score} (1-5 low, 6-11 medium, 12-19 high, 20-25 critical)`,
        triggeredRuleIds: [
          rule.ruleId,
          ...Array.from(
            new Set(ctx.matchedFindings.flatMap((f) => f.triggeredRuleIds))
          ).slice(0, 6),
        ],
        limitations: rule.limitations,
      },
    });
  }

  // Sort by highest score descending, then deterministic ID
  risks.sort((a, b) => b.score - a.score || a.riskKey.localeCompare(b.riskKey));
  return risks.map((r, idx) => ({
    ...r,
    id: `RSK-${String(idx + 1).padStart(3, "0")}`,
  }));
}

export function summarizeRisks(risks: RiskItem[]): RiskSummary {
  const bySeverity: Record<SeverityLevel, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  const byCategory: Record<string, number> = {};

  let openRisks = 0;
  let resolvedOrMitigatedRisks = 0;
  let highestScore = 0;

  for (const r of risks) {
    bySeverity[r.severity] = (bySeverity[r.severity] ?? 0) + 1;
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
    if (r.resolutionStatus === "open") {
      openRisks++;
    } else {
      resolvedOrMitigatedRisks++;
    }
    if (r.score > highestScore) {
      highestScore = r.score;
    }
  }

  return {
    totalRisks: risks.length,
    openRisks,
    resolvedOrMitigatedRisks,
    bySeverity,
    byCategory,
    highestScore,
  };
}
