import { CONTRADICTION_PATTERNS, PUBLIC_REFERENCES } from "@/knowledge";
import type {
  ContradictionCategory,
  ContradictionDetail,
  EngineeringReference,
  ExplainabilityPayload,
  RequirementItem,
  RIRDocument,
  SeverityLevel,
  StructuredConstraint,
} from "@/types";

interface NormalizedNumeric {
  value: number;
  baseUnit: string;
  operator: "<=" | ">=" | "<" | ">" | "==";
}

function normalizeSubject(subject: string): string {
  const lower = subject.toLowerCase().trim().replace(/[\s-]+/g, "_");
  if (
    lower === "api_latency" ||
    lower === "response_time" ||
    lower === "api_response_time" ||
    lower === "api_reporting_response_time" ||
    lower === "reporting_response_time" ||
    lower === "endpoint_latency" ||
    lower === "all_api_responses" ||
    lower === "api_reporting_endpoints"
  ) {
    return "api_response_time";
  }
  return lower;
}

function toBaseNumeric(
  constraint: StructuredConstraint
): NormalizedNumeric | null {
  if (
    constraint.value === undefined ||
    constraint.operator === undefined ||
    constraint.operator === "required" ||
    constraint.operator === "prohibited" ||
    constraint.operator === "allowed"
  ) {
    return null;
  }

  const num =
    typeof constraint.value === "number"
      ? constraint.value
      : Number(constraint.value);
  if (Number.isNaN(num)) {
    return null;
  }

  const unit = (constraint.unit ?? "").toLowerCase().trim();
  let multiplier = 1;
  let baseUnit = unit || "unit";

  if (unit === "ms" || unit === "millisecond" || unit === "milliseconds") {
    multiplier = 1;
    baseUnit = "ms";
  } else if (unit === "s" || unit === "sec" || unit === "second" || unit === "seconds") {
    multiplier = 1000;
    baseUnit = "ms";
  } else if (unit === "min" || unit === "minute" || unit === "minutes") {
    multiplier = 60_000;
    baseUnit = "ms";
  } else if (unit === "hour" || unit === "hours" || unit === "hr" || unit === "hrs") {
    multiplier = 3_600_000;
    baseUnit = "ms";
  } else if (unit === "day" || unit === "days") {
    multiplier = 86_400_000;
    baseUnit = "ms";
  } else if (unit === "kb") {
    multiplier = 1024;
    baseUnit = "bytes";
  } else if (unit === "mb") {
    multiplier = 1024 * 1024;
    baseUnit = "bytes";
  } else if (unit === "gb") {
    multiplier = 1024 * 1024 * 1024;
    baseUnit = "bytes";
  } else if (unit === "%" || unit === "percent") {
    multiplier = 1;
    baseUnit = "%";
  }

  return {
    value: num * multiplier,
    baseUnit,
    operator: constraint.operator,
  };
}

function areNumericConstraintsIncompatible(
  a: NormalizedNumeric,
  b: NormalizedNumeric
): { conflict: boolean; reason: string } {
  if (a.baseUnit !== b.baseUnit) {
    return { conflict: false, reason: "" };
  }

  // Convert both into interval bounds: [min, max] with inclusive/exclusive flags
  const toBounds = (n: NormalizedNumeric) => {
    switch (n.operator) {
      case "<=":
        return { min: -Infinity, minInc: false, max: n.value, maxInc: true };
      case "<":
        return { min: -Infinity, minInc: false, max: n.value, maxInc: false };
      case ">=":
        return { min: n.value, minInc: true, max: Infinity, maxInc: false };
      case ">":
        return { min: n.value, minInc: false, max: Infinity, maxInc: false };
      case "==":
        return { min: n.value, minInc: true, max: n.value, maxInc: true };
    }
  };

  const intA = toBounds(a);
  const intB = toBounds(b);

  const lower =
    intA.min > intB.min
      ? { val: intA.min, inc: intA.minInc }
      : intB.min > intA.min
        ? { val: intB.min, inc: intB.minInc }
        : { val: intA.min, inc: intA.minInc && intB.minInc };

  const upper =
    intA.max < intB.max
      ? { val: intA.max, inc: intA.maxInc }
      : intB.max < intA.max
        ? { val: intB.max, inc: intB.maxInc }
        : { val: intA.max, inc: intA.maxInc && intB.maxInc };

  if (lower.val > upper.val) {
    return {
      conflict: true,
      reason: `Empty feasible numeric interval: lower bound (${lower.val} ${a.baseUnit}) exceeds upper bound (${upper.val} ${a.baseUnit}).`,
    };
  }

  if (lower.val === upper.val && (!lower.inc || !upper.inc)) {
    return {
      conflict: true,
      reason: `Empty feasible numeric interval at boundary ${lower.val} ${a.baseUnit} due to strict inequality.`,
    };
  }

  return { conflict: false, reason: "" };
}

function getPatternReference(patternId: string): {
  title: string;
  reference: EngineeringReference;
} {
  const pattern = CONTRADICTION_PATTERNS?.find((p) => p.patternId === patternId);
  if (pattern) {
    return { title: pattern.title, reference: pattern.reference };
  }
  return {
    title: "Deterministic Constraint Contradiction",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
  };
}

interface ConstraintPairCandidate {
  isUncertainAmbiguity?: boolean;
  category: ContradictionCategory;
  severity: SeverityLevel;
  patternId: string;
  title: string;
  explanation: string;
  suggestedResolution: string;
  evidenceSummary: Record<string, unknown>;
}

type ScopeRelation = "same_scope" | "different_scope" | "uncertain_scope";

function classifyScopeRelation(
  reqA: RequirementItem,
  reqB: RequirementItem,
  isNumeric: boolean
): { relation: ScopeRelation; reason: string; targetLabel: string | null } {
  const scopesA = reqA.conditions.filter((c) => c.startsWith("scope:"));
  const scopesB = reqB.conditions.filter((c) => c.startsWith("scope:"));

  const wideA = scopesA.includes("scope:project_wide");
  const wideB = scopesB.includes("scope:project_wide");

  const apiA = scopesA.filter(
    (s) => s.startsWith("scope:api:") || s.startsWith("scope:endpoint:")
  );
  const apiB = scopesB.filter(
    (s) => s.startsWith("scope:api:") || s.startsWith("scope:endpoint:")
  );
  const opA = scopesA.filter((s) => s.startsWith("scope:op:"));
  const opB = scopesB.filter((s) => s.startsWith("scope:op:"));

  // For numeric bounds across APIs/endpoints, project-wide scope explicitly covers any named target.
  if (isNumeric) {
    // Distinct named operations on the same API (e.g., search operation vs export operation)
    // do not conflict.
    if (opA.length > 0 && opB.length > 0) {
      const opSetB = new Set(opB);
      if (!opA.some((o) => opSetB.has(o))) {
        return {
          relation: "different_scope",
          reason: `Constraints apply to distinct operations (${opA
            .map((s) => s.replace("scope:op:", ""))
            .join(", ")} vs ${opB
            .map((s) => s.replace("scope:op:", ""))
            .join(", ")}).`,
          targetLabel: null,
        };
      }
    }
    if (wideA || wideB) {
      const target =
        apiA[0]?.replace(/^scope:(?:api|endpoint):/, "") ??
        apiB[0]?.replace(/^scope:(?:api|endpoint):/, "") ??
        "all APIs / endpoints";
      return {
        relation: "same_scope",
        reason:
          "At least one constraint is explicitly project-wide and therefore applies to the target API/endpoint.",
        targetLabel: target,
      };
    }

    if (apiA.length > 0 && apiB.length > 0) {
      const setB = new Set(apiB);
      const shared = apiA.filter((s) => setB.has(s));
      if (shared.length > 0) {
        return {
          relation: "same_scope",
          reason: `Both constraints explicitly target the same scope (${shared
            .map((s) => s.replace(/^scope:(?:api|endpoint):/, ""))
            .join(", ")}).`,
          targetLabel: shared[0]!.replace(/^scope:(?:api|endpoint):/, ""),
        };
      }
      return {
        relation: "different_scope",
        reason: `Constraints target distinct scopes (${apiA
          .map((s) => s.replace(/^scope:(?:api|endpoint):/, ""))
          .join(", ")} vs ${apiB
          .map((s) => s.replace(/^scope:(?:api|endpoint):/, ""))
          .join(", ")}).`,
        targetLabel: null,
      };
    }

    if ((apiA.length > 0 && apiB.length === 0) || (apiB.length > 0 && apiA.length === 0)) {
      return {
        relation: "uncertain_scope",
        reason:
          "One constraint names a specific API/endpoint while the other leaves its target unnamed without stating project-wide applicability.",
        targetLabel: null,
      };
    }
  }

  // Non-numeric / purchase scope disjointness (e.g., ordinary vs prescription, physical vs subscription)
  const prodScopesA = scopesA.filter(
    (s) => s !== "scope:project_wide" && !s.startsWith("scope:api:") && !s.startsWith("scope:endpoint:")
  );
  const prodScopesB = scopesB.filter(
    (s) => s !== "scope:project_wide" && !s.startsWith("scope:api:") && !s.startsWith("scope:endpoint:")
  );
  if (prodScopesA.length > 0 && prodScopesB.length > 0) {
    const setB = new Set(prodScopesB);
    if (!prodScopesA.some((s) => setB.has(s))) {
      return {
        relation: "different_scope",
        reason: `Constraints apply to disjoint product/order scopes (${prodScopesA.join(", ")} vs ${prodScopesB.join(", ")}).`,
        targetLabel: null,
      };
    }
  }

  return {
    relation: "same_scope",
    reason: "No conflicting scope qualifiers restrict overlap between these requirements.",
    targetLabel: null,
  };
}

function evaluateConstraintPair(
  reqA: RequirementItem,
  cA: StructuredConstraint,
  reqB: RequirementItem,
  cB: StructuredConstraint
): ConstraintPairCandidate | null {
  const isNumericPair =
    cA.category === "numeric" ||
    cA.category === "deadline" ||
    cB.category === "numeric" ||
    cB.category === "deadline";

  const scopeCheck = classifyScopeRelation(reqA, reqB, isNumericPair);
  if (scopeCheck.relation === "different_scope") {
    return null;
  }

  const subjA = normalizeSubject(cA.subject);
  const subjB = normalizeSubject(cB.subject);

  // 1. Numeric / deadline interval checks on compatible subjects
  if (subjA === subjB) {
    const numA = toBaseNumeric(cA);
    const numB = toBaseNumeric(cB);
    if (numA && numB) {
      const check = areNumericConstraintsIncompatible(numA, numB);
      if (check.conflict) {
        if (scopeCheck.relation === "uncertain_scope") {
          return {
            isUncertainAmbiguity: true,
            category: "numeric",
            severity: "medium",
            patternId: "CP-001",
            title: `Unclear target scope for potentially conflicting numeric bounds (${subjA.replace(/_/g, " ")})`,
            explanation: `${reqA.id} specifies "${cA.rawText}" (${numA.operator} ${numA.value} ${numA.baseUnit}) and ${reqB.id} specifies "${cB.rawText}" (${numB.operator} ${numB.value} ${numB.baseUnit}). ${scopeCheck.reason} No confirmed contradiction is reported until the target API/endpoint is clarified.`,
            suggestedResolution:
              "Clarify which API, endpoint, or operation each numeric bound applies to.",
            evidenceSummary: {
              metric: subjA,
              scopeRelation: "uncertain_scope",
              scopeReason: scopeCheck.reason,
              scopeA: reqA.conditions.filter((c) => c.startsWith("scope:")),
              scopeB: reqB.conditions.filter((c) => c.startsWith("scope:")),
              normalizedA: numA,
              normalizedB: numB,
              rawA: cA.rawText,
              rawB: cB.rawText,
            },
          };
        }

        const isDeadline =
          cA.category === "deadline" || cB.category === "deadline";
        const patternId = isDeadline ? "CP-005" : "CP-001";
        const targetText = scopeCheck.targetLabel
          ? ` for "${scopeCheck.targetLabel}"`
          : "";
        return {
          category: isDeadline ? "deadline" : "numeric",
          severity: "critical",
          patternId,
          title: `Incompatible numeric constraints on ${subjA.replace(/_/g, " ")}${targetText}`,
          explanation: `${reqA.id} specifies "${cA.rawText}" (${numA.operator} ${numA.value} ${numA.baseUnit}) while ${reqB.id} specifies "${cB.rawText}" (${numB.operator} ${numB.value} ${numB.baseUnit})${targetText}. ${scopeCheck.reason} ${check.reason}`,
          suggestedResolution:
            "Separate endpoints/tiers into distinct scoped rules or adjust the conflicting threshold bounds until a non-empty feasible interval exists.",
          evidenceSummary: {
            applicableApi: scopeCheck.targetLabel ?? "all_apis",
            target: scopeCheck.targetLabel ?? "shared_metric",
            metric: subjA,
            scopeRelation: scopeCheck.relation,
            scopeReason: scopeCheck.reason,
            scopeA: reqA.conditions.filter((c) => c.startsWith("scope:")),
            scopeB: reqB.conditions.filter((c) => c.startsWith("scope:")),
            normalizedA: numA,
            normalizedB: numB,
            rawA: cA.rawText,
            rawB: cB.rawText,
            whyIntervalEmpty: check.reason,
          },
        };
      }
    }
  }

  if (scopeCheck.relation === "uncertain_scope") {
    return null;
  }

  // 2. Guest checkout allowed/required vs mandatory checkout authentication (Scenario A)
  const isGuestVsAuthConflict =
    (subjA === "guest_checkout" &&
      (cA.operator === "allowed" || cA.operator === "required") &&
      subjB === "checkout_auth" &&
      cB.operator === "required") ||
    (subjB === "guest_checkout" &&
      (cB.operator === "allowed" || cB.operator === "required") &&
      subjA === "checkout_auth" &&
      cA.operator === "required");

  if (isGuestVsAuthConflict) {
    return {
      category: "authentication",
      severity: "critical",
      patternId: "CP-003",
      title: "Conflicting checkout authentication policy (guest checkout vs mandatory login)",
      explanation: `${reqA.id} and ${reqB.id} impose mutually exclusive checkout authentication policies: guest checkout is permitted without an account, while verified account login is simultaneously required for all checkout actions.`,
      suggestedResolution:
        "Decide whether guest checkout is allowed for standard orders (requiring login only for saved accounts/subscriptions) or enforce login for all checkouts and remove guest checkout.",
      evidenceSummary: {
        constraintA: { id: cA.id, subject: subjA, operator: cA.operator, raw: cA.rawText },
        constraintB: { id: cB.id, subject: subjB, operator: cB.operator, raw: cB.rawText },
      },
    };
  }

  // 3. Same-subject required/allowed vs prohibited conflict
  if (subjA === subjB) {
    const aPositive = cA.operator === "required" || cA.operator === "allowed";
    const bPositive = cB.operator === "required" || cB.operator === "allowed";
    const aProhibited = cA.operator === "prohibited";
    const bProhibited = cB.operator === "prohibited";

    if ((aPositive && bProhibited) || (bPositive && aProhibited)) {
      const cat: ContradictionCategory =
        cA.category === "authentication" || cB.category === "authentication"
          ? "authentication"
          : cA.category === "authorization" || cB.category === "authorization"
            ? "authorization"
            : cA.category === "data" || cB.category === "data"
              ? "retention"
              : "action_policy";

      return {
        category: cat,
        severity:
          cat === "authentication" || cat === "authorization"
            ? "critical"
            : "high",
        patternId: cat === "authentication" ? "CP-003" : cat === "retention" ? "CP-007" : "CP-002",
        title: `Conflicting ${subjA.replace(/_/g, " ")} policy (allowed/required vs prohibited)`,
        explanation: `${reqA.id} sets ${subjA} to '${cA.operator}', whereas ${reqB.id} sets ${subjA} to '${cB.operator}'. Both constraints cannot be satisfied simultaneously.`,
        suggestedResolution:
          "Clarify the authoritative policy or restrict each rule to non-overlapping user roles or preconditions.",
        evidenceSummary: {
          subject: subjA,
          operatorA: cA.operator,
          operatorB: cB.operator,
        },
      };
    }

    // 4. Conflicting equality values on same behavioural/data/execution subject (e.g., synchronous vs asynchronous)
    if (
      cA.operator === "required" &&
      cB.operator === "required" &&
      cA.value !== undefined &&
      cB.value !== undefined &&
      String(cA.value).toLowerCase() !== String(cB.value).toLowerCase()
    ) {
      const isSyncAsync =
        subjA === "execution_mode" ||
        cA.category === "behavioural" ||
        cB.category === "behavioural";
      return {
        category: isSyncAsync ? "behavioural" : "scope",
        severity: "high",
        patternId: isSyncAsync ? "CP-008" : "CP-010",
        title: `Conflicting required values for ${subjA.replace(/_/g, " ")}`,
        explanation: `${reqA.id} requires '${String(cA.value)}' while ${reqB.id} requires '${String(cB.value)}' on ${subjA}.`,
        suggestedResolution:
          "Define explicit boundary conditions specifying when each mode applies.",
        evidenceSummary: {
          subject: subjA,
          valueA: cA.value,
          valueB: cB.value,
        },
      };
    }
  }

  return null;
}

/**
 * Runs deterministic contradiction checks over normalized StructuredConstraint[]
 * pairs across all requirements in the RIR.
 */
export function detectDeterministicContradictions(rir: RIRDocument): {
  deterministic: ContradictionDetail[];
  findings: ExplainabilityPayload[];
} {
  const deterministic: ContradictionDetail[] = [];
  const findings: ExplainabilityPayload[] = [];
  const seenPairs = new Set<string>();

  const reqs = rir.requirements;
  let ctrCounter = 1;

  for (let i = 0; i < reqs.length; i++) {
    const reqA = reqs[i];
    if (!reqA) continue;
    for (let j = i + 1; j < reqs.length; j++) {
      const reqB = reqs[j];
      if (!reqB) continue;

      for (const cA of reqA.constraints) {
        for (const cB of reqB.constraints) {
          const candidate = evaluateConstraintPair(reqA, cA, reqB, cB);
          if (!candidate) continue;

          const pairKey = `${reqA.id}::${reqB.id}::${candidate.isUncertainAmbiguity ? "uncertain" : "ctr"}::${candidate.category}::${candidate.patternId}`;
          if (seenPairs.has(pairKey)) continue;
          seenPairs.add(pairKey);

          const { reference } = getPatternReference(candidate.patternId);

          // Uncertain target scope emits an ambiguity/clarification finding ONLY —
          // never a confirmed critical contradiction or readiness cap.
          if (candidate.isUncertainAmbiguity) {
            const findingId = `FND-AMB-SCP-${String(ctrCounter++).padStart(3, "0")}`;
            findings.push({
              findingId,
              origin: "constraint_verification",
              classification: "ambiguity",
              severity: "medium",
              title: candidate.title,
              affectedRequirementIds: [reqA.id, reqB.id],
              sourceEvidence: [
                {
                  requirementId: reqA.id,
                  quote: reqA.sourceQuote,
                  startOffset: reqA.sourceStartOffset,
                  endOffset: reqA.sourceEndOffset,
                  isExactMatch:
                    reqA.sourceStartOffset !== null &&
                    reqA.sourceEndOffset !== null,
                },
                {
                  requirementId: reqB.id,
                  quote: reqB.sourceQuote,
                  startOffset: reqB.sourceStartOffset,
                  endOffset: reqB.sourceEndOffset,
                  isExactMatch:
                    reqB.sourceStartOffset !== null &&
                    reqB.sourceEndOffset !== null,
                },
              ],
              triggeredRuleIds: [candidate.patternId],
              references: [reference],
              detectionMethodology:
                "Scope-aware numeric bound comparison flagged an unnamed/ambiguous target referent before declaring a contradiction.",
              structuredEvidence: candidate.evidenceSummary,
              explanation: candidate.explanation,
              potentialImpact:
                "If both bounds apply to the same endpoint, they cannot both hold; clarifying the referent avoids guesswork.",
              verificationStatus: "inconclusive",
              suggestedResolution: candidate.suggestedResolution,
              clarificationQuestion: `Which API, endpoint, or operation do the bounds in ${reqA.id} and ${reqB.id} apply to?`,
              limitations:
                "Pronouns like 'it' without an explicit target name are never resolved to an invented API.",
            });
            continue;
          }

          const ctrId = `CTR-${String(ctrCounter).padStart(3, "0")}`;
          const findingId = `FND-CTR-${String(ctrCounter).padStart(3, "0")}`;
          ctrCounter++;

          deterministic.push({
            id: ctrId,
            findingId,
            source: "deterministic",
            category: candidate.category,
            severity: candidate.severity,
            title: candidate.title,
            explanation: candidate.explanation,
            affectedRequirementIds: [reqA.id, reqB.id],
            evidence: [
              {
                requirementId: reqA.id,
                quote: reqA.sourceQuote,
                constraintRaw: cA.rawText,
              },
              {
                requirementId: reqB.id,
                quote: reqB.sourceQuote,
                constraintRaw: cB.rawText,
              },
            ],
            patternId: candidate.patternId,
            suggestedResolution: candidate.suggestedResolution,
          });

          findings.push({
            findingId,
            origin: "constraint_verification",
            classification: "contradiction",
            severity: candidate.severity,
            title: candidate.title,
            affectedRequirementIds: [reqA.id, reqB.id],
            sourceEvidence: [
              {
                requirementId: reqA.id,
                quote: reqA.sourceQuote,
                startOffset: reqA.sourceStartOffset,
                endOffset: reqA.sourceEndOffset,
                isExactMatch:
                  reqA.sourceStartOffset !== null &&
                  reqA.sourceEndOffset !== null,
              },
              {
                requirementId: reqB.id,
                quote: reqB.sourceQuote,
                startOffset: reqB.sourceStartOffset,
                endOffset: reqB.sourceEndOffset,
                isExactMatch:
                  reqB.sourceStartOffset !== null &&
                  reqB.sourceEndOffset !== null,
              },
            ],
            triggeredRuleIds: [candidate.patternId],
            references: [reference],
            detectionMethodology:
              "Deterministic pairwise verification over normalized StructuredConstraint intervals, units, and policy operators.",
            structuredEvidence: {
              contradictionId: ctrId,
              patternId: candidate.patternId,
              ...candidate.evidenceSummary,
            },
            explanation: candidate.explanation,
            potentialImpact:
              "Contradictory requirements cannot both be implemented and verified; engineering teams risk rework or blocked releases if unresolved.",
            verificationStatus: "verified_deterministic",
            suggestedResolution: candidate.suggestedResolution,
            clarificationQuestion: `How should the conflict between ${reqA.id} and ${reqB.id} (${candidate.title}) be resolved?`,
            limitations:
              "Deterministic contradiction checking operates on extracted structured constraints; subtle implicit prose conflicts without structured constraints depend on semantic review.",
          });
        }
      }
    }
  }

  return { deterministic, findings };
}
