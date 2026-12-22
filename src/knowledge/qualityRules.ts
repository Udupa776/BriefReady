import type {
  ExplainabilityPayload,
  FindingSourceEvidence,
} from "../types/findings";
import type {
  KnowledgeRule,
  RuleEvaluationResult,
} from "../types/knowledge";
import type { RequirementItem, RIRDocument } from "../types/rir";
import { PUBLIC_REFERENCES } from "./references";

export const VAGUE_PERFORMANCE_TERMS = [
  "fast",
  "quick",
  "quickly",
  "instant",
  "instantly",
  "real-time",
  "realtime",
  "high performance",
  "high-performance",
  "responsive",
  "low latency",
  "speedy",
];

export const VAGUE_SECURITY_TERMS = [
  "secure",
  "securely",
  "strong security",
  "high security",
  "safe",
  "safely",
  "unhackable",
  "tamper-proof",
  "bulletproof",
];

export const VAGUE_USABILITY_TERMS = [
  "user-friendly",
  "user friendly",
  "intuitive",
  "easy to use",
  "easy-to-use",
  "modern",
  "clean",
  "seamless",
  "seamlessly",
  "smooth",
  "pleasant",
];

export const VAGUE_RELIABILITY_TERMS = [
  "scalable",
  "reliable",
  "reliability",
  "robust",
  "resilient",
  "fault-tolerant",
  "always available",
  "high availability",
];

export const VAGUE_FLEXIBILITY_TERMS = [
  "flexible",
  "efficient",
  "efficiently",
  "optimal",
  "optimized",
  "extensible",
  "configurable",
  "customizable",
  "dynamic",
];

export const AMBIGUOUS_SCOPE_TERMS = [
  "etc.",
  "etc",
  "and so on",
  "various",
  "several",
  "appropriate",
  "as needed",
  "if necessary",
  "reasonable",
  "adequate",
  "sufficient",
];

export const QUALITY_RULES: KnowledgeRule[] = [
  {
    ruleId: "QR-001",
    version: "1.0.0",
    category: "quality",
    title: "Unquantified Performance or Latency Qualifier",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: VAGUE_PERFORMANCE_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies to requirements using qualitative speed/latency terms without accompanying measurable numeric thresholds.",
    },
    expectedRequirementOrDecision:
      "Replace qualitative speed terms (e.g., 'fast', 'real-time') with measurable latency/throughput targets and workload conditions.",
    detectionMethodology:
      "Scans requirement text for qualitative performance qualifiers and verifies whether a numeric time/throughput constraint is present.",
    findingClassification: "ambiguity",
    suggestedSeverity: "high",
    explanationTemplate:
      "Requirement uses unquantified performance wording without measurable latency, throughput, or concurrency thresholds.",
    clarificationQuestion:
      "What exact response-time target (e.g., p95 <= 300ms) and concurrent load define acceptable performance?",
    reference: PUBLIC_REFERENCES.ISO_29148_UNAMBIGUOUS,
    limitations:
      "Lexical scan paired with numeric constraint check; domain-specific SLA feasibility requires engineering review.",
  },
  {
    ruleId: "QR-002",
    version: "1.0.0",
    category: "quality",
    title: "Unqualified Security Qualifier",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: VAGUE_SECURITY_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirements state 'secure' or 'strong security' without specifying concrete controls.",
    },
    expectedRequirementOrDecision:
      "Specify concrete security controls (e.g., TLS, password hashing, RBAC, MFA, encryption at rest, rate limits).",
    detectionMethodology:
      "Scans requirement text for generic security adjectives lacking concrete control constraints or security acceptance criteria.",
    findingClassification: "ambiguity",
    suggestedSeverity: "high",
    explanationTemplate:
      "Requirement relies on generic security phrasing ('secure', 'strong security') without defining concrete controls or verification criteria.",
    clarificationQuestion:
      "Which specific security controls (authentication, authorization, encryption, audit logging, rate limits) are required?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
    limitations:
      "Checks requirement specificity only; does not evaluate threat models or runtime implementation security.",
  },
  {
    ruleId: "QR-003",
    version: "1.0.0",
    category: "quality",
    title: "Subjective Usability or Aesthetic Phrasing",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: VAGUE_USABILITY_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirements use subjective UX terms ('user-friendly', 'intuitive', 'easy to use', 'modern').",
    },
    expectedRequirementOrDecision:
      "Translate subjective usability claims into observable criteria (e.g., max steps, keyboard navigation, accessibility target, mobile breakpoints).",
    detectionMethodology:
      "Detects subjective usability qualifiers that lack observable UX or accessibility acceptance criteria.",
    findingClassification: "ambiguity",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Subjective usability phrasing cannot be objectively tested without measurable workflow or accessibility criteria.",
    clarificationQuestion:
      "What observable usability metrics (e.g., completion steps, mobile breakpoints, accessibility target) define 'user-friendly'?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Detects subjective adjectives; UX quality ultimately requires usability testing with target users.",
  },
  {
    ruleId: "QR-004",
    version: "1.0.0",
    category: "quality",
    title: "Unbounded Scalability or Reliability Claim",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: VAGUE_RELIABILITY_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies when scalability or reliability is stated without uptime percentages, user volume, or recovery targets.",
    },
    expectedRequirementOrDecision:
      "Define target concurrent users, request rates, availability/uptime SLO, or RTO/RPO targets.",
    detectionMethodology:
      "Matches scalability/reliability qualifiers and checks for numeric capacity or availability units.",
    findingClassification: "ambiguity",
    suggestedSeverity: "high",
    explanationTemplate:
      "Scalability or reliability is requested without quantified load expectations, uptime targets, or failure recovery thresholds.",
    clarificationQuestion:
      "What expected concurrent user volume, data growth rate, and availability target must the system sustain?",
    reference: PUBLIC_REFERENCES.NASA_SE_TESTABILITY_CLARITY,
    limitations:
      "Cannot determine hardware/cost feasibility without infrastructure architecture.",
  },
  {
    ruleId: "QR-005",
    version: "1.0.0",
    category: "quality",
    title: "Vague Efficiency or Flexibility Qualifier",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: VAGUE_FLEXIBILITY_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies when terms like 'flexible', 'efficient', or 'customizable' appear without bounded scope.",
    },
    expectedRequirementOrDecision:
      "Enumerate exactly which parameters or workflows must be configurable or what resource efficiency bound applies.",
    detectionMethodology:
      "Scans for unbounded flexibility/efficiency adjectives lacking concrete configuration items or metrics.",
    findingClassification: "ambiguity",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Requirement includes vague flexibility or efficiency terms without specifying what can vary or how efficiency is measured.",
    clarificationQuestion:
      "Which specific parameters or rules need to be configurable, and by which user roles?",
    reference: PUBLIC_REFERENCES.ISO_29148_UNAMBIGUOUS,
    limitations:
      "Lexical pattern check; context may require stakeholder scoping.",
  },
  {
    ruleId: "QR-006",
    version: "1.0.0",
    category: "quality",
    title: "Missing Measurable Acceptance Criteria",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { requirementTypes: ["functional", "non_functional"] },
    applicabilityConditions: {
      conditionDescription:
        "Applies to all non-missing requirements to verify testability.",
    },
    expectedRequirementOrDecision:
      "Attach at least one concrete, testable acceptance criterion specifying observable pass/fail conditions.",
    detectionMethodology:
      "Checks whether `acceptanceCriteria` is empty on confirmed, ambiguous, or conflicting requirements.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Requirement has no defined acceptance criteria, making verification and QA sign-off ambiguous.",
    clarificationQuestion:
      "What observable acceptance criteria confirm this requirement works as intended?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Checks presence of acceptance criteria; does not prove criteria cover every edge case.",
  },
  {
    ruleId: "QR-007",
    version: "1.0.0",
    category: "quality",
    title: "Undefined Actor on Functional Requirement",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { requirementTypes: ["functional"] },
    applicabilityConditions: {
      conditionDescription:
        "Applies to functional requirements that describe user or system actions.",
    },
    expectedRequirementOrDecision:
      "Specify the responsible actor (user role, external system, or scheduled job) initiating the functional behaviour.",
    detectionMethodology:
      "Verifies that functional requirements have a non-empty `actor` field.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Functional requirement does not identify which user role or system actor performs or triggers the action.",
    clarificationQuestion:
      "Which user role or system component is authorized to perform this action?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Relies on structured `actor` extraction in the RIR.",
  },
  {
    ruleId: "QR-008",
    version: "1.0.0",
    category: "quality",
    title: "Undefined Primary Action",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { requirementTypes: ["functional"] },
    applicabilityConditions: {
      conditionDescription:
        "Applies to functional requirements to ensure an explicit verifiable system or user action.",
    },
    expectedRequirementOrDecision:
      "Specify an explicit, observable action verb and target object.",
    detectionMethodology:
      "Verifies that functional requirements have a non-empty `action` field.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Functional requirement lacks a clear, structured primary action.",
    clarificationQuestion:
      "What specific action must the actor or system perform?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Relies on structured `action` field populated during RIR compilation.",
  },
  {
    ruleId: "QR-009",
    version: "1.0.0",
    category: "quality",
    title: "Undefined Preconditions on Stateful or Protected Action",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: [
        "checkout",
        "pay",
        "transfer",
        "approve",
        "delete",
        "cancel",
        "book",
        "submit",
        "grade",
        "export",
      ],
      requirementTypes: ["functional"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when a functional requirement executes a stateful or privileged operation (payment, booking, approval, deletion, grading, export).",
    },
    expectedRequirementOrDecision:
      "State required preconditions (e.g., authenticated role, valid input state, sufficient stock/balance) before the action executes.",
    detectionMethodology:
      "Checks stateful/privileged functional requirements for non-empty `preconditions` or `conditions`.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Stateful or privileged operation lacks explicit preconditions defining required user/system state before execution.",
    clarificationQuestion:
      "What preconditions (authentication, role, item state) must hold before this operation can proceed?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Triggered by stateful action keywords; passive read requirements are excluded.",
  },
  {
    ruleId: "QR-010",
    version: "1.0.0",
    category: "quality",
    title: "Undefined Failure or Error Behaviour",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: [
        "pay",
        "payment",
        "checkout",
        "upload",
        "submit",
        "book",
        "transfer",
        "api",
        "sync",
        "export",
      ],
      requirementTypes: ["functional"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to operations prone to external failures, validation errors, or concurrency conflicts.",
    },
    expectedRequirementOrDecision:
      "Document failure behaviour, error messages, rollback/retry rules, or degraded fallback behaviour.",
    detectionMethodology:
      "Checks operational requirements for error/failure keywords in description, postconditions, or acceptance criteria.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Requirement describes a happy-path operational flow without specifying what happens on failure, timeout, or invalid state.",
    clarificationQuestion:
      "How should the system respond and recover if this operation fails, times out, or encounters invalid input?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Heuristic keyword check on operational flows.",
  },
  {
    ruleId: "QR-011",
    version: "1.0.0",
    category: "quality",
    title: "Undefined External Interface Contract",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: [
        "webhook",
        "third-party",
        "third party",
        "external api",
        "payment gateway",
        "stripe",
        "ehr",
        "sso",
        "oauth",
        "sms",
      ],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies only when a requirement references external systems, gateways, or third-party APIs.",
    },
    expectedRequirementOrDecision:
      "Specify the external interface protocol/format, authentication method, timeout, and fallback when unavailable.",
    detectionMethodology:
      "Evaluates requirements referencing external services for interface contract, timeout, or failure-mode specifications.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "External system integration is referenced without specifying interface protocol, data schema, or unavailability fallback.",
    clarificationQuestion:
      "Which external system/protocol is used, what data is exchanged, and how are timeouts or outages handled?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Conditional on external interface keywords; returns not_applicable for standalone internal requirements.",
  },
  {
    ruleId: "QR-012",
    version: "1.0.0",
    category: "quality",
    title: "Missing Measurement Unit on Numeric Constraint",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies only when a requirement contains numeric structured constraints.",
    },
    expectedRequirementOrDecision:
      "Every numeric constraint must carry an explicit unit (e.g., ms, seconds, %, MB, users, hours).",
    detectionMethodology:
      "Inspects `constraints` with `category === 'numeric'` or `deadline` to verify `unit` is non-empty.",
    findingClassification: "quality_defect",
    suggestedSeverity: "high",
    explanationTemplate:
      "A numeric constraint lacks a measurement unit, making threshold verification ambiguous.",
    clarificationQuestion:
      "What measurement unit applies to the numeric threshold (e.g., milliseconds, seconds, percentage, MB)?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Applies only to structured numeric/deadline constraints in RIR.",
  },
  {
    ruleId: "QR-013",
    version: "1.0.0",
    category: "quality",
    title: "Incompatible Numeric Bounds Within Single Requirement",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies when a single requirement defines multiple numeric constraints on the same subject.",
    },
    expectedRequirementOrDecision:
      "Ensure lower and upper numeric bounds on the same subject have a non-empty feasible interval.",
    detectionMethodology:
      "Compares numeric constraints grouped by normalized subject within a single requirement for `min > max`.",
    findingClassification: "contradiction",
    suggestedSeverity: "critical",
    explanationTemplate:
      "A single requirement specifies incompatible numeric lower and upper bounds on the same metric.",
    clarificationQuestion:
      "Which numeric bound is authoritative for this metric?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Cross-requirement numeric contradictions are handled comprehensively by the dedicated contradiction detector.",
  },
  {
    ruleId: "QR-014",
    version: "1.0.0",
    category: "quality",
    title: "Unaccepted AI-Inferred Assumption",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirements or assumptions originate from AI inference without explicit human confirmation.",
    },
    expectedRequirementOrDecision:
      "Review AI-inferred assumptions and either approve/convert them via human confirmation or replace with client-confirmed rules.",
    detectionMethodology:
      "Checks requirements with `origin === 'ai_inferred_assumption'` and `approvalStatus !== 'approved'`.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "An AI-inferred assumption remains unreviewed and must not be treated as a client-confirmed fact.",
    clarificationQuestion:
      "Has the stakeholder confirmed this inferred assumption, or should it be revised or removed?",
    reference: PUBLIC_REFERENCES.ISO_29148_TRACEABLE,
    limitations:
      "Tracks provenance state; requires human review to resolve.",
  },
  {
    ruleId: "QR-015",
    version: "1.0.0",
    category: "quality",
    title: "Insufficiently Testable Requirement",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies to requirements marked ambiguous or lacking both structured constraints and verifiable criteria.",
    },
    expectedRequirementOrDecision:
      "Provide concrete inputs, expected outputs, or measurable criteria so QA can construct pass/fail tests.",
    detectionMethodology:
      "Flags requirements where `status === 'ambiguous'` AND (`acceptanceCriteria.length === 0` or `ambiguityDetails !== null`).",
    findingClassification: "ambiguity",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Requirement is currently flagged ambiguous and lacks concrete test conditions to verify completion.",
    clarificationQuestion:
      "How can a QA engineer objectively test and pass/fail this requirement?",
    reference: PUBLIC_REFERENCES.NASA_SE_TESTABILITY_CLARITY,
    limitations:
      "Heuristic testability check; does not generate executable test scripts.",
  },
  {
    ruleId: "QR-016",
    version: "1.0.0",
    category: "quality",
    title: "Open-Ended Scope Terms ('etc.', 'various', 'appropriate')",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: { anyKeywords: AMBIGUOUS_SCOPE_TERMS },
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirement descriptions contain open-ended list markers or vague scope phrases.",
    },
    expectedRequirementOrDecision:
      "Replace open-ended phrases ('etc.', 'various', 'as needed') with an explicit, bounded enumeration.",
    detectionMethodology:
      "Word-boundary scan for open-ended scope markers in requirement title and description.",
    findingClassification: "ambiguity",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Open-ended scope terms create unbounded deliverables and disagreement over what is included in scope.",
    clarificationQuestion:
      "What is the exact, complete list of supported items or conditions covered by this requirement?",
    reference: PUBLIC_REFERENCES.ISO_29148_SINGULAR_BOUNDED,
    limitations:
      "Lexical scan; ignores terms inside direct proper nouns if formatted cleanly.",
  },
  {
    ruleId: "QR-017",
    version: "1.0.0",
    category: "quality",
    title: "Unbounded Volume, List or Concurrency Scope",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: ["unlimited", "all records", "millions", "concurrent users", "bulk"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirements reference large/unlimited collections, bulk actions, or concurrency without bounds.",
    },
    expectedRequirementOrDecision:
      "Define explicit pagination limits, batch caps, or peak concurrency targets.",
    detectionMethodology:
      "Checks volume/bulk keywords for accompanying numeric bounds or pagination limits.",
    findingClassification: "quality_defect",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Bulk or unbounded data operations lack explicit size, pagination, or concurrency bounds.",
    clarificationQuestion:
      "What maximum record counts, page sizes, or batch limits apply to this operation?",
    reference: PUBLIC_REFERENCES.ISO_29148_SINGULAR_BOUNDED,
    limitations:
      "Applies only when bulk/unbounded keywords appear without numeric bounds.",
  },
  {
    ruleId: "QR-018",
    version: "1.0.0",
    category: "quality",
    title: "Overloaded Multi-Concern Requirement",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies when a single requirement bundles four or more distinct imperative actions or clauses.",
    },
    expectedRequirementOrDecision:
      "Split compound requirements into atomic, independently traceable and testable requirements.",
    detectionMethodology:
      "Counts independent clause conjunctions/semicolons in requirement description (threshold >= 4 distinct clauses).",
    findingClassification: "quality_defect",
    suggestedSeverity: "low",
    explanationTemplate:
      "Requirement bundles multiple distinct capabilities into a single item, reducing traceability and independent testing.",
    clarificationQuestion:
      "Should this compound statement be split into separate atomic requirements with individual priorities?",
    reference: PUBLIC_REFERENCES.ISO_29148_SINGULAR_BOUNDED,
    limitations:
      "Heuristic clause-count check; short cohesive lists of attributes are not intended to be split.",
  },
  {
    ruleId: "QR-019",
    version: "1.0.0",
    category: "quality",
    title: "Missing Input Data Validation Rules",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: ["enter", "form", "email", "phone", "insurance", "address", "input"],
      requirementTypes: ["functional"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when a requirement captures structured user form inputs.",
    },
    expectedRequirementOrDecision:
      "Define required vs optional fields, format validation rules, and maximum field lengths.",
    detectionMethodology:
      "Checks form/input capture requirements for explicit validation constraints or acceptance criteria mentioning validation/required fields.",
    findingClassification: "quality_defect",
    suggestedSeverity: "low",
    explanationTemplate:
      "User data entry is specified without stating required fields, format rules, or validation constraints.",
    clarificationQuestion:
      "Which input fields are mandatory, and what format or length validation rules apply?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_VALIDATION_UPLOADS,
    limitations:
      "Low-severity completeness check for form-entry requirements.",
  },
  {
    ruleId: "QR-020",
    version: "1.0.0",
    category: "quality",
    title: "Missing Source Quotation on Explicit Client Requirement",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {},
    applicabilityConditions: {
      conditionDescription:
        "Applies to requirements labeled `explicit_client_requirement`.",
    },
    expectedRequirementOrDecision:
      "Every explicit client requirement must link to an exact source quotation from `originalRequestText`.",
    detectionMethodology:
      "Checks `origin === 'explicit_client_requirement'` for non-empty `sourceQuote`.",
    findingClassification: "unsupported_evidence",
    suggestedSeverity: "high",
    explanationTemplate:
      "Requirement is marked as an explicit client requirement but lacks an authoritative source quotation.",
    clarificationQuestion:
      "Which exact passage from the client request supports this requirement, or should it be reclassified as an assumption?",
    reference: PUBLIC_REFERENCES.ISO_29148_TRACEABLE,
    limitations:
      "Full offset substring alignment is verified separately by the evidence verifier.",
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findMatchedTerms(text: string, terms: string[]): string[] {
  const lower = text.toLowerCase();
  const matched: string[] = [];
  for (const term of terms) {
    const pattern = new RegExp(`\\b${escapeRegex(term.toLowerCase())}\\b`, "i");
    if (pattern.test(lower)) {
      matched.push(term);
    }
  }
  return matched;
}

function hasPerformanceQuantification(req: RequirementItem): boolean {
  const perfUnitRe =
    /^(?:ms|millisecond|milliseconds|s|sec|secs|second|seconds|min|mins|minute|minutes|rps|rpm|req\/s|requests\/sec|requests\/min)$/i;
  if (
    req.constraints.some(
      (c) =>
        (c.category === "numeric" || c.category === "deadline") &&
        c.value !== undefined &&
        c.value !== "" &&
        Boolean(c.unit && perfUnitRe.test(c.unit.trim()))
    )
  ) {
    return true;
  }
  const combined = `${req.description} ${req.acceptanceCriteria.join(" ")}`;
  return /\b\d+(?:\.\d+)?\s*(?:ms|s|sec|secs|seconds|rps|rpm|req\/s)\b/i.test(
    combined
  );
}

function hasReliabilityQuantification(req: RequirementItem): boolean {
  const scaleUnitRe =
    /^(?:%|percent|users|concurrent|concurrent_users|rps|rpm|req\/s|mb|gb|tb|ms|s|sec|secs|seconds|min|mins|minutes|hours|hrs|days)$/i;
  if (
    req.constraints.some(
      (c) =>
        (c.category === "numeric" || c.category === "deadline") &&
        c.value !== undefined &&
        c.value !== "" &&
        Boolean(c.unit && scaleUnitRe.test(c.unit.trim()))
    )
  ) {
    return true;
  }
  const combined = `${req.description} ${req.acceptanceCriteria.join(" ")}`;
  return /\b\d+(?:\.\d+)?\s*(?:%|percent|users|concurrent|rps|rpm|gb|tb)\b/i.test(
    combined
  );
}

function buildEvidence(req: RequirementItem): FindingSourceEvidence[] {
  return [
    {
      requirementId: req.id,
      quote: req.sourceQuote,
      startOffset: req.sourceStartOffset,
      endOffset: req.sourceEndOffset,
      isExactMatch: Boolean(req.sourceQuote && req.sourceStartOffset !== null),
    },
  ];
}

function buildQualityFinding(
  rule: KnowledgeRule,
  req: RequirementItem,
  findingIndex: number,
  extraExplanation: string,
  structuredEvidence: Record<string, unknown>
): ExplainabilityPayload {
  return {
    findingId: `FND-QR-${String(findingIndex).padStart(3, "0")}`,
    origin: "deterministic_rule_execution",
    classification: rule.findingClassification,
    severity: rule.suggestedSeverity,
    title: `${rule.title} (${req.id})`,
    affectedRequirementIds: [req.id],
    sourceEvidence: buildEvidence(req),
    triggeredRuleIds: [rule.ruleId],
    references: [rule.reference],
    detectionMethodology: rule.detectionMethodology,
    structuredEvidence: {
      ruleId: rule.ruleId,
      ruleVersion: rule.version,
      requirementId: req.id,
      ...structuredEvidence,
    },
    explanation: `${rule.explanationTemplate} ${extraExplanation}`.trim(),
    potentialImpact:
      "Leaves implementation and acceptance boundaries open to misinterpretation and late-stage rework.",
    verificationStatus: "verified_deterministic",
    suggestedResolution: rule.expectedRequirementOrDecision,
    clarificationQuestion: rule.clarificationQuestion,
    limitations: rule.limitations,
  };
}

export function evaluateQualityRules(rir: RIRDocument): {
  findings: ExplainabilityPayload[];
  ruleResults: RuleEvaluationResult[];
} {
  const findings: ExplainabilityPayload[] = [];
  const ruleResults: RuleEvaluationResult[] = [];
  let findingCounter = 1;

  const activeReqs = rir.requirements.filter((r) => r.status !== "missing");

  for (const rule of QUALITY_RULES) {
    const failedReqIds: string[] = [];
    let evaluatedAny = false;

    for (const req of activeReqs) {
      const combinedText = `${req.title} ${req.description}`;
      const lowerText = combinedText.toLowerCase();
      const acLower = req.acceptanceCriteria.join(" ").toLowerCase();

      if (rule.ruleId === "QR-001") {
        const terms = findMatchedTerms(combinedText, VAGUE_PERFORMANCE_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          if (!hasPerformanceQuantification(req)) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected unquantified term(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-002") {
        const terms = findMatchedTerms(combinedText, VAGUE_SECURITY_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          const hasConcreteControl =
            /\b(mfa|2fa|rbac|tls|https|aes|sha|bcrypt|argon2|oauth|jwt|encrypt|hash|rate limit|token)\b/i.test(
              `${combinedText} ${acLower}`
            ) ||
            req.constraints.some(
              (c) =>
                c.category === "authentication" || c.category === "authorization"
            );
          if (!hasConcreteControl) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected generic security term(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-003") {
        const terms = findMatchedTerms(combinedText, VAGUE_USABILITY_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          const hasMeasurableUx =
            /\b(wcag|keyboard|click|step|seconds|breakpoint|px|contrast|screen reader)\b/i.test(
              acLower
            );
          if (!hasMeasurableUx) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected subjective UX term(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-004") {
        const terms = findMatchedTerms(combinedText, VAGUE_RELIABILITY_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          if (!hasReliabilityQuantification(req)) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected unquantified reliability/scalability term(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-005") {
        const terms = findMatchedTerms(combinedText, VAGUE_FLEXIBILITY_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          if (req.acceptanceCriteria.length === 0 && req.conditions.length === 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected vague qualifier(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-006") {
        evaluatedAny = true;
        if (req.acceptanceCriteria.length === 0) {
          failedReqIds.push(req.id);
          findings.push(
            buildQualityFinding(
              rule,
              req,
              findingCounter++,
              "Acceptance criteria list is empty.",
              { acceptanceCriteriaCount: 0 }
            )
          );
        }
      } else if (rule.ruleId === "QR-007") {
        if (req.type === "functional") {
          evaluatedAny = true;
          if (!req.actor || req.actor.trim().length === 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "Functional requirement has actor=null.",
                { actor: req.actor }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-008") {
        if (req.type === "functional") {
          evaluatedAny = true;
          if (!req.action || req.action.trim().length === 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "Functional requirement has action=null.",
                { action: req.action }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-009") {
        const triggerTerms = rule.triggerConditions.anyKeywords ?? [];
        if (
          req.type === "functional" &&
          findMatchedTerms(combinedText, triggerTerms).length > 0
        ) {
          evaluatedAny = true;
          if (req.preconditions.length === 0 && req.conditions.length === 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "No preconditions or guard conditions recorded.",
                { preconditionsCount: 0 }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-010") {
        const triggerTerms = rule.triggerConditions.anyKeywords ?? [];
        if (
          req.type === "functional" &&
          findMatchedTerms(combinedText, triggerTerms).length > 0
        ) {
          evaluatedAny = true;
          const hasFailureHandling =
            /\b(fail|failure|error|reject|decline|timeout|retry|rollback|fallback|unavailable|invalid)\b/i.test(
              `${combinedText} ${req.postconditions.join(" ")} ${acLower}`
            );
          if (!hasFailureHandling) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "No error, decline, timeout, or fallback behaviour documented.",
                { failureHandlingFound: false }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-011") {
        const triggerTerms = rule.triggerConditions.anyKeywords ?? [];
        if (findMatchedTerms(combinedText, triggerTerms).length > 0) {
          evaluatedAny = true;
          const hasInterfaceDetail =
            /\b(rest|graphql|fhir|hl7|webhook|oauth|saml|timeout|retry|fallback|schema|hmac|signature)\b/i.test(
              `${combinedText} ${acLower}`
            );
          if (!hasInterfaceDetail) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "External system referenced without protocol, timeout, or fallback specification.",
                { interfaceDetailsFound: false }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-012") {
        const numericConstraints = req.constraints.filter(
          (c) => c.category === "numeric" || c.category === "deadline"
        );
        if (numericConstraints.length > 0) {
          evaluatedAny = true;
          const missingUnit = numericConstraints.filter(
            (c) => !c.unit || c.unit.trim().length === 0
          );
          if (missingUnit.length > 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Constraint(s) missing unit: ${missingUnit.map((c) => c.rawText).join("; ")}.`,
                { constraintIds: missingUnit.map((c) => c.id) }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-013") {
        const numericConstraints = req.constraints.filter(
          (c) => c.category === "numeric" && typeof c.value === "number"
        );
        if (numericConstraints.length >= 2) {
          evaluatedAny = true;
          const bySubject = new Map<string, typeof numericConstraints>();
          for (const c of numericConstraints) {
            const key = c.subject.toLowerCase();
            const list = bySubject.get(key) ?? [];
            list.push(c);
            bySubject.set(key, list);
          }
          for (const [subject, group] of bySubject.entries()) {
            let maxLower = -Infinity;
            let minUpper = Infinity;
            for (const c of group) {
              const val = Number(c.value);
              if (c.operator === ">=" || c.operator === ">") {
                maxLower = Math.max(maxLower, val);
              } else if (c.operator === "<=" || c.operator === "<") {
                minUpper = Math.min(minUpper, val);
              }
            }
            if (maxLower > minUpper) {
              failedReqIds.push(req.id);
              findings.push(
                buildQualityFinding(
                  rule,
                  req,
                  findingCounter++,
                  `Subject '${subject}' has conflicting bounds (>= ${maxLower} vs <= ${minUpper}).`,
                  { subject, maxLower, minUpper }
                )
              );
            }
          }
        }
      } else if (rule.ruleId === "QR-014") {
        if (req.origin === "ai_inferred_assumption") {
          evaluatedAny = true;
          if (req.approvalStatus !== "approved") {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "AI-inferred assumption has not been approved by a human.",
                { origin: req.origin, approvalStatus: req.approvalStatus }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-015") {
        if (req.status === "ambiguous") {
          evaluatedAny = true;
          if (req.acceptanceCriteria.length === 0 || req.ambiguityDetails !== null) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                req.ambiguityDetails?.whyInsufficient ??
                  "Requirement is marked ambiguous and requires measurable clarification.",
                {
                  status: req.status,
                  vagueTerms: req.ambiguityDetails?.vagueTerms ?? [],
                }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-016") {
        const terms = findMatchedTerms(combinedText, AMBIGUOUS_SCOPE_TERMS);
        if (terms.length > 0) {
          evaluatedAny = true;
          failedReqIds.push(req.id);
          findings.push(
            buildQualityFinding(
              rule,
              req,
              findingCounter++,
              `Detected open-ended term(s): ${terms.join(", ")}.`,
              { matchedTerms: terms }
            )
          );
        }
      } else if (rule.ruleId === "QR-017") {
        const terms = findMatchedTerms(
          combinedText,
          rule.triggerConditions.anyKeywords ?? []
        );
        if (terms.length > 0) {
          evaluatedAny = true;
          const hasBound =
            /\b(max|maximum|limit|per page|pagination|\d+\s*(?:concurrent\s+)?(?:records|items|rows|users|requests|mb|gb))\b/i.test(
              `${combinedText} ${acLower}`
            );
          if (!hasBound) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                `Detected unbounded volume/concurrency term(s): ${terms.join(", ")}.`,
                { matchedTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-018") {
        evaluatedAny = true;
        const clauseBreaks =
          (lowerText.match(/\b(?:and also|additionally|furthermore|;)\b/g)?.length ?? 0) +
          (lowerText.match(/,\s*(?:and|then)\b/g)?.length ?? 0);
        if (clauseBreaks >= 3) {
          failedReqIds.push(req.id);
          findings.push(
            buildQualityFinding(
              rule,
              req,
              findingCounter++,
              `Requirement contains ${clauseBreaks + 1} bundled clauses.`,
              { estimatedClauseBreaks: clauseBreaks }
            )
          );
        }
      } else if (rule.ruleId === "QR-019") {
        const terms = findMatchedTerms(
          combinedText,
          rule.triggerConditions.anyKeywords ?? []
        );
        if (req.type === "functional" && terms.length > 0) {
          evaluatedAny = true;
          const hasValidation =
            /\b(valid|validate|validation|format|required|mandatory|max length|regex|schema)\b/i.test(
              `${combinedText} ${acLower}`
            );
          if (!hasValidation) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "Form/data entry lacks validation or required-field rules.",
                { matchedInputTerms: terms }
              )
            );
          }
        }
      } else if (rule.ruleId === "QR-020") {
        if (req.origin === "explicit_client_requirement") {
          evaluatedAny = true;
          if (!req.sourceQuote || req.sourceQuote.trim().length === 0) {
            failedReqIds.push(req.id);
            findings.push(
              buildQualityFinding(
                rule,
                req,
                findingCounter++,
                "Explicit client requirement has empty or null sourceQuote.",
                { origin: req.origin }
              )
            );
          }
        }
      }
    }

    const uniqueFailed = Array.from(new Set(failedReqIds));
    const applicability = evaluatedAny ? "applicable" : "not_applicable";
    ruleResults.push({
      ruleId: rule.ruleId,
      ruleVersion: rule.version,
      title: rule.title,
      applicability,
      applicabilityReason: evaluatedAny
        ? "Evaluated against matching RIR requirements."
        : "No requirements triggered this conditional quality check.",
      passed: uniqueFailed.length === 0,
      matchedRequirementIds: uniqueFailed,
    });
  }

  return { findings, ruleResults };
}
