import type { ExplainabilityPayload } from "../types/findings";
import type {
  DomainCoverageReport,
  KnowledgeRule,
  RuleEvaluationResult,
} from "../types/knowledge";
import type { RequirementItem, RIRDocument } from "../types/rir";
import { normalizeCapabilities } from "./capabilities";
import { DOMAIN_TEMPLATES } from "./domains";
import {
  evaluateRuleApplicability,
  retrieveCandidateDomainRules,
} from "./retriever";

/**
 * Rule-specific satisfaction predicates checking whether RIR requirements
 * explicitly address the decision expected by an applicable domain rule.
 */
const RULE_SATISFACTION_PATTERNS: Record<string, RegExp[]> = {
  // E-commerce
  "DR-EC-001": [
    /\b(cart expiration|cart persist|checkout step|order confirmation|abandoned cart|invalid cart)\b/i,
  ],
  "DR-EC-002": [
    /\b(stripe|paypal|payment gateway|declined payment|payment fail|payment timeout|idempoten)\b/i,
  ],
  "DR-EC-003": [
    /\b(shipping rate|shipping region|shipping cost|carrier|delivery sla|failed delivery|shipping fee)\b/i,
  ],
  "DR-EC-004": [
    /\b(download limit|link expir|license key|revoke.*refund|digital delivery)\b/i,
  ],
  "DR-EC-005": [
    /\b(refund|return policy|cancel(?:lation)? window|partial refund|return approval)\b/i,
  ],
  "DR-EC-006": [
    /\b(inventory reserv|stock reserv|out of stock|oversell|decrement stock)\b/i,
  ],
  "DR-EC-007": [
    /\b(tax calculation|vat|gst|currency|discount stack|rounding)\b/i,
  ],
  "DR-EC-008": [
    /\b(guest.*track|guest.*account|guest checkout (?:is )?(?:prohibited|disabled|allowed)|either guest or)\b/i,
  ],

  // Healthcare
  "DR-HC-001": [
    /\b(phi|hipaa|encrypt|minimum necessary|access scope|who can view.*symptom)\b/i,
  ],
  "DR-HC-002": [
    /\b(slot duration|\d+\s*(?:min|minute)\s*slot|timezone|cutoff|advance booking)\b/i,
  ],
  "DR-HC-003": [
    /\b(double-?booking|slot lock|concurrent booking|practitioner block|unavailable hour)\b/i,
  ],
  "DR-HC-004": [
    /\b(cancel(?:lation)? (?:window|notice|policy)|reschedul|no-?show|\d+\s*hours? before)\b/i,
  ],
  "DR-HC-005": [
    /\b(emergency disclaimer|911|urgent care|triage|not for medical emergencies)\b/i,
  ],
  "DR-HC-006": [
    /\b(patient consent|telehealth consent|audit trail|audit log)\b/i,
  ],
  "DR-HC-007": [
    /\b(hl7|fhir|ehr protocol|fallback.*insur|manual clinic review)\b/i,
  ],

  // Education
  "DR-ED-001": [
    /\b(role matrix|rbac|only assigned course|only linked|cannot alter grade)\b/i,
  ],
  "DR-ED-002": [
    /\b(seat limit|enrollment cap|capacity|prerequisite|withdrawal|drop policy)\b/i,
  ],
  "DR-ED-003": [
    /\b(grading scale|draft grade|grade audit|regrade)\b/i,
  ],
  "DR-ED-004": [
    /\b(late submission|grace period|resubmission|deadline timezone|penalty)\b/i,
  ],
  "DR-ED-005": [
    /\b(parental consent|guardian verif|minor consent|age transition)\b/i,
  ],
  "DR-ED-006": [
    /\b(max(?:imum)? file size|\d+\s*(?:mb|gb)|allowed format|caption|transcript|wcag)\b/i,
  ],

  // Banking & Finance
  "DR-BF-001": [
    /\b(mfa|2fa|step-up|multi-factor|otp)\b/i,
  ],
  "DR-BF-002": [
    /\b(idempoten|double-?spend|atomic balance|overdraft|compensating entry)\b/i,
  ],
  "DR-BF-003": [
    /\b(daily limit|transaction limit|velocity|fraud hold)\b/i,
  ],
  "DR-BF-004": [
    /\b(kyc|aml|unverified.*restrict|identity verification)\b/i,
  ],
  "DR-BF-005": [
    /\b(immutable audit|append-only|audit trail)\b/i,
  ],
  "DR-BF-006": [
    /\b(rounding|minor unit|decimal precision|settlement cutoff|currency)\b/i,
  ],
  "DR-BF-007": [
    /\b(idle timeout|session timeout|\d+\s*min.*inactivity|token revocation)\b/i,
  ],

  // Booking & Reservation
  "DR-BK-001": [
    /\b(hold duration|slot lock|double-?book|concurrent reservation|conflict)\b/i,
  ],
  "DR-BK-002": [
    /\b(cancel(?:lation)?.*\d+\s*hours?|refund|50% fee|100% refund|no-?show|cutoff)\b/i,
  ],
  "DR-BK-003": [
    /\b(timezone|operating hours|blackout|cleanup buffer|duration limit)\b/i,
  ],
  "DR-BK-004": [
    /\b(overbooking|max(?:imum)? capacity|occupancy limit)\b/i,
  ],
  "DR-BK-005": [
    /\b(confirmation email|reminder|sms notification|lead time)\b/i,
  ],
  "DR-BK-006": [
    /\b(waitlist order|fifo|claim timeout|waitlist promotion)\b/i,
  ],

  // General Web
  "DR-GW-001": [
    /\b(permission matrix|tenant isolation|rbac|role boundary|only their own)\b/i,
  ],
  "DR-GW-002": [
    /\b(invite-only|self-register|password reset|account recovery|sso)\b/i,
  ],
  "DR-GW-003": [
    /\b(empty state|error handling|timeout fallback|degraded mode|validation error)\b/i,
  ],
  "DR-GW-004": [
    /\b(responsive|breakpoint|supported browser|wcag|viewport)\b/i,
  ],
  "DR-GW-005": [
    /\b(pagination|page size|max(?:imum)? \d+ items|default sort)\b/i,
  ],
  "DR-GW-006": [
    /\b(export format|csv|row limit|date-range limit|redacted column)\b/i,
  ],
};

function buildRequirementsCorpus(requirements: RequirementItem[]): string {
  return requirements
    .filter((r) => r.status !== "missing")
    .map(
      (r) =>
        `${r.title} ${r.description} ${r.preconditions.join(" ")} ${r.postconditions.join(" ")} ${r.conditions.join(" ")} ${r.acceptanceCriteria.join(" ")} ${r.constraints.map((c) => c.rawText).join(" ")}`
    )
    .join(" ");
}

function isRuleSatisfied(
  rule: KnowledgeRule,
  requirements: RequirementItem[],
  corpus: string
): { satisfied: boolean; matchedIds: string[] } {
  const patterns = RULE_SATISFACTION_PATTERNS[rule.ruleId] ?? [];
  const activeReqs = requirements.filter((r) => r.status !== "missing");

  const matchedIds = activeReqs
    .filter((req) => {
      const reqText = `${req.title} ${req.description} ${req.acceptanceCriteria.join(" ")} ${req.preconditions.join(" ")} ${req.postconditions.join(" ")} ${req.constraints.map((c) => c.rawText).join(" ")}`;
      return patterns.some((re) => re.test(reqText));
    })
    .map((r) => r.id);

  if (matchedIds.length > 0) {
    return { satisfied: true, matchedIds };
  }

  const corpusMatched = patterns.some((re) => re.test(corpus));
  return { satisfied: corpusMatched, matchedIds: [] };
}

/**
 * Runs deterministic missing-requirement coverage analysis over an RIRDocument.
 * Distinguishes confirmed client requirements, missing decisions under applicable rules,
 * potentially missing requirements, optional capabilities, AI assumptions, not_applicable,
 * unknown_applicability, and unverified LLM extra suggestions.
 */
export function analyzeCoverage(
  rir: RIRDocument,
  llmExtraSuggestions: string[] = []
): DomainCoverageReport & { findings: ExplainabilityPayload[] } {
  const candidateRules = retrieveCandidateDomainRules(rir.domain);
  const corpus = buildRequirementsCorpus(rir.requirements);
  const contextText = `${rir.originalRequestText} ${corpus}`;

  const missingDecisionsUnderApplicableRules: RuleEvaluationResult[] = [];
  const potentiallyMissingRequirements: RuleEvaluationResult[] = [];
  const notApplicableRules: RuleEvaluationResult[] = [];
  const unknownApplicabilityRules: RuleEvaluationResult[] = [];
  const findings: ExplainabilityPayload[] = [];

  let applicableCount = 0;
  let satisfiedCount = 0;
  let missingDecisionCount = 0;
  let findingCounter = 1;

  for (const rule of candidateRules) {
    const { outcome, reason } = evaluateRuleApplicability(
      rule,
      rir.domain,
      rir.detectedCapabilities,
      contextText
    );

    if (outcome === "not_applicable") {
      notApplicableRules.push({
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        title: rule.title,
        applicability: "not_applicable",
        applicabilityReason: reason,
        passed: true,
        matchedRequirementIds: [],
      });
      continue;
    }

    if (outcome === "unknown_applicability") {
      unknownApplicabilityRules.push({
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        title: rule.title,
        applicability: "unknown_applicability",
        applicabilityReason: reason,
        passed: false,
        matchedRequirementIds: [],
        missingDecisionTitle: rule.title,
      });
      continue;
    }

    // outcome === "applicable"
    applicableCount++;
    const { satisfied, matchedIds } = isRuleSatisfied(
      rule,
      rir.requirements,
      corpus
    );

    if (satisfied) {
      satisfiedCount++;
      continue;
    }

    missingDecisionCount++;
    const findingId = `FND-DOM-${String(findingCounter++).padStart(3, "0")}`;
    const evalResult: RuleEvaluationResult = {
      ruleId: rule.ruleId,
      ruleVersion: rule.version,
      title: rule.title,
      applicability: "applicable",
      applicabilityReason: reason,
      passed: false,
      matchedRequirementIds: matchedIds,
      missingDecisionTitle: rule.title,
      findingId,
    };

    if (rule.findingClassification === "missing_decision") {
      missingDecisionsUnderApplicableRules.push(evalResult);
    } else {
      potentiallyMissingRequirements.push(evalResult);
    }

    const evidenceReqs = rir.requirements
      .filter((r) => r.sourceQuote)
      .slice(0, 2)
      .map((r) => ({
        requirementId: r.id,
        quote: r.sourceQuote,
        startOffset: r.sourceStartOffset,
        endOffset: r.sourceEndOffset,
        isExactMatch: Boolean(r.sourceStartOffset !== null),
      }));

    findings.push({
      findingId,
      origin: "engineering_knowledge_base",
      classification: rule.findingClassification,
      severity: rule.suggestedSeverity,
      title: `Missing Domain Decision: ${rule.title}`,
      affectedRequirementIds: matchedIds,
      sourceEvidence: evidenceReqs,
      triggeredRuleIds: [rule.ruleId],
      references: [rule.reference],
      detectionMethodology: rule.detectionMethodology,
      structuredEvidence: {
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        domain: rir.domain,
        applicability: "applicable",
        applicabilityReason: reason,
        expectedRequirementOrDecision: rule.expectedRequirementOrDecision,
      },
      explanation: rule.explanationTemplate,
      potentialImpact:
        "Unresolved domain decisions cause ambiguous engineering assumptions, edge-case bugs, and rework.",
      verificationStatus: "verified_deterministic",
      suggestedResolution: rule.expectedRequirementOrDecision,
      clarificationQuestion: rule.clarificationQuestion,
      limitations: rule.limitations,
    });
  }

  const normalizedExtra = llmExtraSuggestions
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  let aiSuggestionCounter = 1;
  for (const suggestion of normalizedExtra) {
    findings.push({
      findingId: `FND-AIS-${String(aiSuggestionCounter++).padStart(3, "0")}`,
      origin: "ai_semantic_analysis",
      classification: "ai_suggestion",
      severity: "low",
      title: "AI-Proposed Gap Suggestion (Unverified)",
      affectedRequirementIds: [],
      sourceEvidence: [],
      triggeredRuleIds: [],
      references: [],
      detectionMethodology:
        "Proposed by LLM semantic gap extraction without a matching deterministic knowledge rule.",
      structuredEvidence: {
        isAiCandidate: true,
        suggestion,
      },
      explanation: suggestion,
      potentialImpact:
        "Advisory consideration only; confirm with stakeholders before adding to project scope.",
      verificationStatus: "ai_candidate_unverified",
      suggestedResolution:
        "Review with client stakeholders and convert to a human-added requirement if in scope.",
      clarificationQuestion: `Is the following capability or edge case in scope: "${suggestion}"?`,
      limitations:
        "Unverified AI suggestion (`ai_candidate_unverified`); not deterministically verified by engineering rules.",
    });
  }

  const caps = normalizeCapabilities(rir.detectedCapabilities);
  const template =
    rir.domain === "unsupported" ? null : DOMAIN_TEMPLATES[rir.domain];
  const optionalCapabilities = template
    ? template.optionalCapabilities.filter((c) => !caps.has(c.toLowerCase()))
    : [];

  const confirmedClientRequirements = rir.requirements
    .filter(
      (r) =>
        r.origin === "explicit_client_requirement" && r.status === "confirmed"
    )
    .map((r) => `${r.id}: ${r.title}`);

  const aiInferredAssumptions = [
    ...rir.requirements
      .filter((r) => r.origin === "ai_inferred_assumption")
      .map((r) => `${r.id}: ${r.title}`),
    ...rir.assumptions
      .filter((a) => a.origin === "ai_inferred_assumption")
      .map((a) => `${a.id}: ${a.statement}`),
  ];

  const coveragePercentage =
    applicableCount === 0
      ? 0
      : Math.round((satisfiedCount / Math.max(1, applicableCount)) * 100);

  return {
    domain: rir.domain,
    detectedCapabilities: [...rir.detectedCapabilities],
    totalCandidateRules: candidateRules.length,
    applicableCount,
    notApplicableCount: notApplicableRules.length,
    unknownApplicabilityCount: unknownApplicabilityRules.length,
    satisfiedCount,
    missingDecisionCount,
    coveragePercentage,
    buckets: {
      confirmedClientRequirements,
      missingDecisionsUnderApplicableRules,
      potentiallyMissingRequirements,
      optionalCapabilities,
      aiInferredAssumptions,
      notApplicableRules,
      unknownApplicabilityRules,
      aiSuggestionsExtra: normalizedExtra,
    },
    findings,
  };
}
