import type {
  InterpretationOption,
  InterpretationScenario,
  InterpretationSimulationResult,
  RIRDocument,
} from "@/types";
import { scanVagueTerms } from "../compiler/classifier";

const INTERPRETATION_LIBRARY: Record<
  string,
  (reqId: string, impacted: string[]) => InterpretationOption[]
> = {
  fast: (reqId, impacted) => [
    {
      label: "Strict Real-Time Budget",
      assumption: "API p95 latency <= 200ms and UI transitions <= 100ms under peak load.",
      downstreamImpact:
        "Requires edge caching, read replicas, and strict synchronous aggregation limits; may conflict with heavy synchronous reporting.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "+2 performance & feasibility effort; -3 ambiguity risk",
    },
    {
      label: "Standard Web Latency",
      assumption: "API p95 latency <= 1000ms and initial page load <= 2.5s.",
      downstreamImpact:
        "Achievable with standard indexing and pagination without specialized caching infrastructure.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Neutral infrastructure cost; resolves ambiguity",
    },
  ],
  secure: (reqId, impacted) => [
    {
      label: "Baseline Web Security",
      assumption: "TLS in transit, hashed passwords, RBAC checks, and session expiry.",
      downstreamImpact:
        "Covers standard account protection without compliance-grade audit immutability.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Moderate security coverage; insufficient for PHI/payment compliance",
    },
    {
      label: "Hardened / Compliance-Grade Security",
      assumption: "Mandatory MFA, encrypted sensitive fields at rest, immutable audit logs, and tokenized payment gateway boundary.",
      downstreamImpact:
        "Adds authentication steps and audit storage deliverables; must be reconciled with guest-access expectations.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "-6 security/privacy risk; increases auth scope",
    },
  ],
  scalable: (reqId, impacted) => [
    {
      label: "SMB / Regional Load",
      assumption: "Up to 500 concurrent users and 50 requests/sec peak.",
      downstreamImpact: "Single-region managed database and stateless Next.js deployment suffice.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Low rework risk",
    },
    {
      label: "High-Concurrency Enterprise Load",
      assumption: "10,000+ concurrent users, horizontal autoscaling, and async job queues.",
      downstreamImpact:
        "Requires asynchronous queueing, rate limiting, and connection pooling across all dependent endpoints.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "High architectural impact if added late",
    },
  ],
  reliable: (reqId, impacted) => [
    {
      label: "Business-Hours Availability (99.5%)",
      assumption: "Scheduled maintenance windows allowed; manual retry on transient errors.",
      downstreamImpact: "Lower operational cost; unsuitable for emergency or 24/7 clinical scheduling.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Potential SLA mismatch for critical workflows",
    },
    {
      label: "High Availability (99.9%+)",
      assumption: "Multi-AZ failover, automated retries/idempotency, and graceful degradation.",
      downstreamImpact: "Requires idempotent booking/payment handlers and automated health monitoring.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "-4 operational rework risk",
    },
  ],
};

function buildGenericInterpretations(
  vagueTerm: string,
  reqId: string,
  impacted: string[]
): InterpretationOption[] {
  return [
    {
      label: `Conservative Interpretation of "${vagueTerm}"`,
      assumption: `Define minimal baseline thresholds for "${vagueTerm}" using standard defaults.`,
      downstreamImpact:
        "Lower initial implementation effort, but carries stakeholder expectation mismatch risk if implicit expectations are stricter.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Moderate stakeholder alignment risk unless confirmed",
    },
    {
      label: `Strict Measurable Interpretation of "${vagueTerm}"`,
      assumption: `Attach explicit quantitative SLAs, validation rules, or UX benchmarks for "${vagueTerm}".`,
      downstreamImpact:
        "Increases upfront specification precision and QA testability across linked deliverables.",
      affectedRequirementIds: [reqId, ...impacted],
      estimatedRiskDelta: "Reduces rework & ambiguity risk once approved",
    },
  ];
}

/**
 * Generates bounded hypothetical interpretation scenarios for ambiguous terms.
 * Always explicitly flagged with `isHypothetical: true`.
 */
export function simulateInterpretations(
  rir: RIRDocument
): InterpretationSimulationResult {
  const scenarios: InterpretationScenario[] = [];
  const maxScenarios = 12;

  for (const req of rir.requirements) {
    if (scenarios.length >= maxScenarios) break;

    const terms =
      req.ambiguityDetails?.vagueTerms && req.ambiguityDetails.vagueTerms.length > 0
        ? req.ambiguityDetails.vagueTerms
        : scanVagueTerms(`${req.title} ${req.description}`);

    if (terms.length === 0) continue;

    // Dependent requirements that would be impacted
    const related = rir.requirements
      .filter(
        (other) =>
          other.id !== req.id &&
          (other.dependencies.includes(req.id) ||
            req.dependencies.includes(other.id) ||
            other.category === req.category)
      )
      .slice(0, 3)
      .map((other) => other.id);

    for (const term of terms.slice(0, 3)) {
      if (scenarios.length >= maxScenarios) break;
      const builder = INTERPRETATION_LIBRARY[term.toLowerCase()];
      const interpretations = builder
        ? builder(req.id, related)
        : buildGenericInterpretations(term, req.id, related);

      scenarios.push({
        requirementId: req.id,
        vagueTerm: term,
        interpretations,
      });
    }
  }

  return {
    isHypothetical: true,
    scenarios,
  };
}
