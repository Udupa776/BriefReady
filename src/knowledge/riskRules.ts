import type { RiskRule } from "../types/knowledge";
import { PUBLIC_REFERENCES } from "./references";

export const RISK_RULES: RiskRule[] = [
  {
    ruleId: "RK-001",
    version: "1.0.0",
    category: "requirement_ambiguity",
    title: "Unresolved Ambiguous Requirement Wording",
    triggerSource: "finding_classification",
    triggerValue: "ambiguity",
    baseLikelihood: 3,
    baseImpact: 3,
    escalationRule:
      "Likelihood increases by +1 when >=3 ambiguity findings exist and +1 when critical/high-priority requirements lack acceptance criteria (capped at 5).",
    mitigationTemplate:
      "Replace qualitative terms with measurable acceptance criteria and obtain explicit stakeholder sign-off.",
    reference: PUBLIC_REFERENCES.ISO_31000_RISK_ASSESSMENT,
    limitations:
      "Heuristic assessment based on detected ambiguity density; does not reflect team domain familiarity.",
  },
  {
    ruleId: "RK-002",
    version: "1.0.0",
    category: "missing_requirement",
    title: "Missing Domain Decisions & Coverage Gaps",
    triggerSource: "coverage_gap",
    triggerValue: "missing_decision",
    baseLikelihood: 4,
    baseImpact: 3,
    escalationRule:
      "Impact increases to 4 when >=3 applicable domain rules are unsatisfied or domain coverage falls below 60%.",
    mitigationTemplate:
      "Resolve open domain clarification questions and document missing operational workflows before sprint commitment.",
    reference: PUBLIC_REFERENCES.ISO_31000_RISK_ASSESSMENT,
    limitations:
      "Evaluated over applicable knowledge rules; project-specific exemptions require human review.",
  },
  {
    ruleId: "RK-003",
    version: "1.0.0",
    category: "contradiction",
    title: "Conflicting Policies or Numeric Constraints",
    triggerSource: "finding_classification",
    triggerValue: "contradiction",
    baseLikelihood: 5,
    baseImpact: 5,
    escalationRule:
      "Any verified deterministic contradiction produces critical impact (5) and likelihood (5) until resolved.",
    mitigationTemplate:
      "Reconcile conflicting constraints with stakeholders and update one or both requirements via closed-loop resolution.",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Deterministic contradiction checks cover structured constraints; subtle semantic conflicts remain candidates for human review.",
  },
  {
    ruleId: "RK-004",
    version: "1.0.0",
    category: "dependency",
    title: "Circular Requirement Dependency Cycle",
    triggerSource: "dependency_cycle",
    triggerValue: "dependency_cycle",
    baseLikelihood: 5,
    baseImpact: 4,
    escalationRule:
      "Any cycle in the requirement dependency graph prevents topological ordering and sets likelihood=5, impact>=4.",
    mitigationTemplate:
      "Break the dependency cycle by introducing an explicit intermediate state, phased onboarding, or decoupling shared prerequisites.",
    reference: PUBLIC_REFERENCES.NASA_SE_DEPENDENCY_CONSISTENCY,
    limitations:
      "Operates over declared dependencies in the RIR; implicit unrecorded dependencies are not visible.",
  },
  {
    ruleId: "RK-005",
    version: "1.0.0",
    category: "technical_feasibility",
    title: "Aggressive or Conflicting Technical Constraints",
    triggerSource: "finding_classification",
    triggerValue: "contradiction",
    baseLikelihood: 4,
    baseImpact: 4,
    escalationRule:
      "Triggered at likelihood=4, impact=4 when numeric latency/throughput bounds conflict or unquantified real-time demands appear.",
    mitigationTemplate:
      "Validate performance/consistency tradeoffs with engineering benchmarks and agree on realistic p95/p99 targets.",
    reference: PUBLIC_REFERENCES.NASA_SE_TESTABILITY_CLARITY,
    limitations:
      "Heuristic feasibility indicator; does not benchmark target production infrastructure.",
  },
  {
    ruleId: "RK-006",
    version: "1.0.0",
    category: "security",
    title: "Missing Security Requirement Controls",
    triggerSource: "finding_classification",
    triggerValue: "security_gap",
    baseLikelihood: 4,
    baseImpact: 4,
    escalationRule:
      "Impact escalates to 5 when authentication, RBAC, or payment boundary controls are missing on sensitive domains.",
    mitigationTemplate:
      "Define explicit authentication, authorization, input validation, and audit logging requirements before implementation.",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
    limitations:
      "Assesses missing security requirements only; does not test code or infrastructure vulnerabilities.",
  },
  {
    ruleId: "RK-007",
    version: "1.0.0",
    category: "privacy",
    title: "Underspecified PII / PHI Privacy & Retention Controls",
    triggerSource: "finding_classification",
    triggerValue: "security_gap",
    baseLikelihood: 4,
    baseImpact: 5,
    escalationRule:
      "Triggered at impact=5 when PHI, minor student records, or personal contact/insurance data lack encryption, consent, or retention rules.",
    mitigationTemplate:
      "Specify consent capture, field minimization, encryption at rest/transit, and retention/deletion policies.",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations:
      "Heuristic privacy risk flag; does not replace formal privacy counsel or DPIA.",
  },
  {
    ruleId: "RK-008",
    version: "1.0.0",
    category: "performance",
    title: "Unbounded Scale, Latency or Concurrency Risk",
    triggerSource: "finding_classification",
    triggerValue: "ambiguity",
    baseLikelihood: 3,
    baseImpact: 4,
    escalationRule:
      "Triggered when qualitative speed/scalability terms appear without measurable latency or concurrent user thresholds.",
    mitigationTemplate:
      "Establish numeric response-time SLOs, pagination bounds, and expected concurrent load figures.",
    reference: PUBLIC_REFERENCES.NASA_SE_TESTABILITY_CLARITY,
    limitations:
      "Identifies missing performance targets rather than predicting runtime bottlenecks.",
  },
  {
    ruleId: "RK-009",
    version: "1.0.0",
    category: "scope",
    title: "Unbounded Scope & Unconfirmed Assumptions",
    triggerSource: "coverage_gap",
    triggerValue: "domain_gap",
    baseLikelihood: 3,
    baseImpact: 3,
    escalationRule:
      "Likelihood scales with unreviewed AI assumptions and open-ended scope markers ('etc.', 'various').",
    mitigationTemplate:
      "Enumerate in-scope vs out-of-scope deliverables explicitly and review all inferred assumptions with the client.",
    reference: PUBLIC_REFERENCES.ISO_29148_SINGULAR_BOUNDED,
    limitations:
      "Heuristic scope-creep risk signal.",
  },
  {
    ruleId: "RK-010",
    version: "1.0.0",
    category: "stakeholder_alignment",
    title: "Unreviewed Requirements & Missing Human Approval",
    triggerSource: "unreviewed_requirements",
    triggerValue: "unreviewed",
    baseLikelihood: 4,
    baseImpact: 3,
    escalationRule:
      "Likelihood increases when >50% of requirements remain unreviewed or lack stakeholder ownership.",
    mitigationTemplate:
      "Conduct explicit stakeholder review and mark confirmed requirements as human-approved in BriefReady.",
    reference: PUBLIC_REFERENCES.ISO_29148_TRACEABLE,
    limitations:
      "Reflects approval state recorded inside BriefReady RIR.",
  },
  {
    ruleId: "RK-011",
    version: "1.0.0",
    category: "behavioural_failure",
    title: "Blocked Workflow or Unreachable State Goal",
    triggerSource: "fsm_failure",
    triggerValue: "behavioural_failure",
    baseLikelihood: 5,
    baseImpact: 4,
    escalationRule:
      "Any verified FSM counterexample showing an unreachable goal or blocked flow escalates likelihood=5 and impact>=4.",
    mitigationTemplate:
      "Resolve the contradictory transition guard or missing path identified in the FSM counterexample trace.",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Applies only when a bounded FSM model is supported; returns inconclusive/unsupported otherwise.",
  },
  {
    ruleId: "RK-012",
    version: "1.0.0",
    category: "rework",
    title: "High Rework Risk from Missing Criteria & Unsupported Claims",
    triggerSource: "finding_classification",
    triggerValue: "quality_defect",
    baseLikelihood: 4,
    baseImpact: 3,
    escalationRule:
      "Likelihood rises to 4–5 when multiple requirements lack acceptance criteria, failure paths, or valid source evidence.",
    mitigationTemplate:
      "Add measurable acceptance criteria, failure behaviour, and verified source traceability before engineering handoff.",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Heuristic rework indicator derived from defect counts.",
  },
  {
    ruleId: "RK-013",
    version: "1.0.0",
    category: "integration",
    title: "Underspecified External API / Gateway Integration",
    triggerSource: "finding_classification",
    triggerValue: "missing_decision",
    baseLikelihood: 3,
    baseImpact: 4,
    escalationRule:
      "Triggered when payment gateways, EHR/insurance APIs, or external webhooks lack protocol, timeout, or fallback specifications.",
    mitigationTemplate:
      "Document interface contracts, authentication/signing mechanisms, timeout thresholds, and degraded-mode fallbacks.",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Flags missing external interface specs; does not probe external sandbox endpoints.",
  },
  {
    ruleId: "RK-014",
    version: "1.0.0",
    category: "compliance_uncertainty",
    title: "Unclear Domain Regulatory & Consent Obligations",
    triggerSource: "finding_classification",
    triggerValue: "domain_gap",
    baseLikelihood: 3,
    baseImpact: 5,
    escalationRule:
      "Impact=5 when healthcare (PHI), banking (KYC/ledger), or minor student data workflows lack explicit consent/audit policies.",
    mitigationTemplate:
      "Clarify applicable regulatory boundaries, audit trail retention, and user/guardian consent requirements with compliance stakeholders.",
    reference: PUBLIC_REFERENCES.ISO_31000_RISK_ASSESSMENT,
    limitations:
      "Identifies requirement gaps around regulated data; NOT legal or regulatory compliance certification.",
  },
  {
    ruleId: "RK-015",
    version: "1.0.0",
    category: "dependency",
    title: "Missing or Dangling Dependency Target",
    triggerSource: "finding_classification",
    triggerValue: "missing_dependency",
    baseLikelihood: 4,
    baseImpact: 3,
    escalationRule:
      "Triggered when one or more requirements reference non-existent requirement IDs in `dependencies`.",
    mitigationTemplate:
      "Create the missing prerequisite requirement or remove stale/invalid dependency references.",
    reference: PUBLIC_REFERENCES.NASA_SE_DEPENDENCY_CONSISTENCY,
    limitations:
      "Detects dangling ID references within the RIR graph.",
  },
];
