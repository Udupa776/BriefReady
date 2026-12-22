import {
  extractConstraints as compilerExtractConstraints,
  extractPurchaseScope,
  isPromptInjectionClause,
  isPureGreetingClause,
  scanVagueTerms as compilerScanVagueTerms,
} from "@/core/compiler/classifier";
import {
  LLMExtractedRequirement,
  LLMExtractionResult,
  LLMResolutionProposalItem,
  LLMResolutionProposalResult,
  PriorityLevel,
  ProjectDomain,
  RequirementStatus,
  RequirementType,
  StructuredConstraint,
} from "@/types";
import {
  LLMProvider,
  LLMProviderCallOptions,
  LLMProviderResult,
  ResolvePromptInput,
} from "../provider";

const VAGUE_TERMS_CATALOG: { term: string; missing: string }[] = [
  { term: "high performance", missing: "Target latency (e.g. p95 <= 300ms) and throughput (req/s)" },
  { term: "user-friendly", missing: "Measurable usability criteria (e.g. task completion rate, WCAG level)" },
  { term: "easy to use", missing: "Measurable onboarding time or max steps per core workflow" },
  { term: "strong security", missing: "Concrete auth, encryption, RBAC, and session policies" },
  { term: "real-time", missing: "Maximum acceptable update propagation delay in milliseconds/seconds" },
  { term: "fast", missing: "Target response time percentile (e.g. p95 <= 300ms)" },
  { term: "secure", missing: "Authentication, authorization, encryption, and audit requirements" },
  { term: "scalable", missing: "Expected concurrent users, peak RPS, and data volume targets" },
  { term: "reliable", missing: "Target uptime SLA (e.g. 99.9%) and recovery objectives" },
  { term: "modern", missing: "Supported browser/platform versions and UI framework standards" },
  { term: "efficient", missing: "Resource utilization limits or workflow completion time targets" },
  { term: "intuitive", missing: "Usability heuristics or user testing acceptance thresholds" },
  { term: "flexible", missing: "Specific configurable parameters and extension boundaries" },
  { term: "responsive", missing: "Viewport breakpoints and target UI interaction latency" },
];

const DOMAIN_KEYWORDS: Record<Exclude<ProjectDomain, "unsupported">, string[]> = {
  ecommerce: [
    "store",
    "ecommerce",
    "e-commerce",
    "online shopping",
    "shopping",
    "cart",
    "checkout",
    "product",
    "products",
    "purchase",
    "buyers",
    "order",
    "orders",
    "shipping",
    "inventory",
    "merchant",
    "storefront",
    "electronics store",
  ],
  healthcare: [
    "hospital",
    "patient",
    "patients",
    "doctor",
    "doctors",
    "clinic",
    "medical",
    "symptom",
    "symptoms",
    "insurance",
    "consultation",
    "specialty",
    "prescription",
    "phi",
    "ehr",
  ],
  education: [
    "course",
    "courses",
    "student",
    "students",
    "instructor",
    "instructors",
    "assignment",
    "assignments",
    "grade",
    "grades",
    "lesson",
    "lessons",
    "learning",
    "guardian",
    "minor",
    "enroll",
  ],
  banking_finance: [
    "bank",
    "banking",
    "ledger",
    "transfer",
    "transfers",
    "kyc",
    "aml",
    "wallet",
    "transaction",
    "transactions",
    "fraud",
    "balance",
    "fintech",
    "currency",
  ],
  booking_reservation: [
    "reservation",
    "reserve",
    "booking",
    "coworking",
    "desk",
    "meeting room",
    "room availability",
    "time slot",
    "check-in",
    "waitlist",
  ],
  general_web: [
    "portal",
    "dashboard",
    "web app",
    "platform",
    "admin",
    "users",
    "workflow",
    "operations",
  ],
};

const UNSUPPORTED_HARDWARE_KEYWORDS = [
  "avionics",
  "flight controller",
  "microcontroller",
  "embedded firmware",
  "fpga",
  "asic",
  "pcb layout",
  "plc ladder",
  "nuclear reactor",
];

function detectDomain(text: string): ProjectDomain {
  const lower = text.toLowerCase();
  const hasUnsupported = UNSUPPORTED_HARDWARE_KEYWORDS.some((kw) =>
    lower.includes(kw)
  );
  const hasWebSignals =
    lower.includes("web") ||
    lower.includes("portal") ||
    lower.includes("app") ||
    lower.includes("api") ||
    lower.includes("login");

  if (hasUnsupported && !hasWebSignals) {
    return "unsupported";
  }

  let bestDomain: ProjectDomain = "general_web";
  let bestScore = 0;

  (
    Object.keys(DOMAIN_KEYWORDS) as Array<Exclude<ProjectDomain, "unsupported">>
  ).forEach((domain) => {
    if (domain === "general_web") return;
    const score = DOMAIN_KEYWORDS[domain].reduce((acc, kw) => {
      return acc + (lower.includes(kw) ? 1 : 0);
    }, 0);
    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
    }
  });

  return bestScore >= 2 ? bestDomain : "general_web";
}

function detectCapabilities(text: string, domain: ProjectDomain): string[] {
  const lower = text.toLowerCase();
  const caps = new Set<string>();

  const checks: [string, RegExp][] = [
    ["online_payment", /\b(pay|payment|checkout|card|stripe|billing|fee|refund)\b/i],
    ["physical_shipping", /\b(ship|shipping|delivery|track|tracking|parcel|courier)\b/i],
    [
      "user_authentication",
      /\b(login|log in|sign in|sign-in|account|password|authenticate|authentication|mfa|2fa|sso|oauth)\b/i,
    ],
    [
      "guest_access",
      /\b(guest checkout|guest access|guest user|as\s+(?:a\s+)?guests?|without creating an account|without account|with no account|without login|without logging in)\b/i,
    ],
    [
      "appointment_booking",
      /\b(appointment|slot|slots|consultation|schedule|reserve|reservation|booking|book)\b/i,
    ],
    [
      "resource_reservation",
      /\b(desk|room|meeting room|room availability|coworking|venue|table)\b/i,
    ],
    [
      "phi_handling",
      /\b(patient|medical|symptom|symptoms|diagnosis|prescription|clinical|insurance|hospital|doctor|phi|hipaa)\b/i,
    ],
    ["file_upload", /\b(upload|pdf|attachment|document|file|video)\b/i],
    ["media_streaming", /\b(video lesson|video lessons|stream|streaming|playback)\b/i],
    [
      "role_based_access",
      /\b(role|role-based|rbac|admin|admins|analyst|analysts|instructor|student|doctor|patient|permission|permissions|guardian|parent)\b/i,
    ],
    [
      "admin_panel",
      /\b(admin|admins|manage room|room inventory|admin panel|backoffice|moderation)\b/i,
    ],
    ["minor_users", /\b(minor|minors|guardian|guardians|parent|parents|child)\b/i],
    [
      "course_enrollment",
      /\b(course|courses|enroll|enrollment|curriculum|cohort)\b/i,
    ],
    [
      "assignment_submission",
      /\b(assignment|assignments|submit|submission|submissions|homework)\b/i,
    ],
    [
      "assessment_grading",
      /\b(grade|grades|grading|quiz|exam|assessment|rubric)\b/i,
    ],
    [
      "financial_transactions",
      /\b(bank|banking|ledger|transfer|transfers|debit|credit|wallet|transaction|transactions|balance|payout|withdraw)\b/i,
    ],
    ["kyc_verification", /\b(kyc|aml|identity verification)\b/i],
    ["reporting_export", /\b(report|reporting|export|csv|analytics|usage)\b/i],
    ["search_filtering", /\b(search|filter|browse|specialty)\b/i],
    ["multi_tenant", /\b(multi-tenant|multi tenant|tenant|workspace)\b/i],
    ["notifications", /\b(notify|notification|notifications|reminder|alert|confirmation)\b/i],
    ["refunds_cancellations", /\b(refund|cancel|cancellation|reschedule)\b/i],
    ["external_integration", /\b(integration|webhook|external api|third-party|ehr)\b/i],
  ];

  for (const [cap, regex] of checks) {
    if (regex.test(lower)) {
      caps.add(cap);
    }
  }

  if (domain === "ecommerce" && /\b(cart|checkout|order)\b/i.test(lower)) {
    caps.add("cart_checkout");
  }

  return Array.from(caps);
}

function splitSentencesPreservingQuotes(rawText: string): string[] {
  const normalizedLines = rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const clauses: string[] = [];
  for (const line of normalizedLines) {
    // Split on sentence boundaries not breaking decimals or Requirement labels
    const parts = line
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 6);
    if (parts.length > 0) {
      clauses.push(...parts);
    } else if (line.length >= 6) {
      clauses.push(line);
    }
  }
  return clauses;
}

function inferRequirementType(clause: string): RequirementType {
  const lower = clause.toLowerCase();
  const nfrSignals =
    /\b(latency|response|responses|ms|milliseconds|uptime|availability|delay|concurrent|scalable|scalability|reliable|reliability|fast|secure|security|user-friendly|easy to use|intuitive|high performance|performance|privacy|compliance|audit)\b/i;
  const actionSignals =
    /\b(browse|add|checkout|search|pick|book|see|update|publish|upload|grade|enroll|submit|view|create|assign|validate|reserve|manage|export|sign in|authenticate)\b/i;

  if (nfrSignals.test(lower) && !actionSignals.test(lower)) {
    return "non_functional";
  }
  if (
    /\b(<=|>=|<|>)\s*\d+\s*(ms|s|sec|seconds|%|percent)\b/i.test(lower) ||
    /\b(must be fast|should be reliable|needs strong security|high performance)\b/i.test(
      lower
    )
  ) {
    return "non_functional";
  }
  return "functional";
}

function inferCategory(clause: string, type: RequirementType): string {
  const lower = clause.toLowerCase();
  if (/\b(login|auth|password|mfa|guest checkout|sign in|account)\b/.test(lower)) {
    return "Authentication";
  }
  if (/\b(role|rbac|permission|admin|guardian|access)\b/.test(lower)) {
    return "Authorization";
  }
  if (/\b(pay|payment|card|refund|checkout|fee)\b/.test(lower)) {
    return "Payments & Checkout";
  }
  if (/\b(ship|shipping|delivery|tracking)\b/.test(lower)) {
    return "Fulfillment & Shipping";
  }
  if (/\b(patient|medical|symptom|insurance|phi|privacy)\b/.test(lower)) {
    return "Privacy & Healthcare";
  }
  if (/\b(ms|latency|delay|performance|fast|scalable|concurrent|uptime)\b/.test(lower)) {
    return "Performance & Scalability";
  }
  if (/\b(security|audit|compliance)\b/.test(lower)) {
    return "Security & Compliance";
  }
  if (/\b(booking|reserve|reservation|appointment|slot|schedule)\b/.test(lower)) {
    return "Scheduling & Booking";
  }
  if (/\b(course|student|instructor|assignment|grade|lesson)\b/.test(lower)) {
    return "Education & Learning";
  }
  if (/\b(report|export|analytics)\b/.test(lower)) {
    return "Reporting";
  }
  return type === "non_functional" ? "Quality Attributes" : "Core Functionality";
}

function extractActorActionObject(clause: string): {
  actor: string | null;
  action: string | null;
  object: string | null;
} {
  const actorMatch = clause.match(
    /\b(customers?|users?|patients?|doctors?|admins?|analysts?|instructors?|students?|parents?|guardians?|members?)\b/i
  );
  const actor = actorMatch?.[1] ?? null;

  const verbMatch = clause.match(
    /\b(browse|add|complete|pay|receive|require|search|pick|book|enter|see|update|authenticate|create|assign|validate|reserve|manage|export|publish|upload|grade|enroll|submit|view|access)\b\s+([a-z0-9\s-]{2,40}?)(?=[.,;]|$|\band\b|\bwith\b|\bbefore\b)/i
  );

  return {
    actor,
    action: verbMatch?.[1]?.toLowerCase() ?? null,
    object: verbMatch?.[2]?.trim() ?? null,
  };
}

function extractConstraintsFromClause(
  clause: string,
  reqIndex: number
): StructuredConstraint[] {
  return compilerExtractConstraints(clause, `CON-${reqIndex}`);
}

function scanVagueTerms(
  clause: string,
  constraints: StructuredConstraint[]
): {
  vagueTerms: string[];
  whyAmbiguous: string | null;
  missingMeasurableInfo: string[];
} {
  const hasNumericMeasurement = constraints.some(
    (c) => c.category === "numeric" || c.category === "deadline"
  );

  const matchedTerms = compilerScanVagueTerms(clause);
  if (matchedTerms.length === 0 || hasNumericMeasurement) {
    return {
      vagueTerms: [],
      whyAmbiguous: null,
      missingMeasurableInfo: [],
    };
  }

  const missingInfo = matchedTerms.map((term) => {
    const entry = VAGUE_TERMS_CATALOG.find((e) => e.term === term);
    return entry?.missing ?? `Quantifiable acceptance target defining '${term}'.`;
  });

  return {
    vagueTerms: matchedTerms,
    whyAmbiguous: `Uses subjective/unbounded terminology (${matchedTerms.join(", ")}) without testable thresholds.`,
    missingMeasurableInfo: missingInfo,
  };
}

function extractTitleFromClause(clause: string, index: number): string {
  const reqLabelMatch = clause.match(
    /^(Requirement\s+[A-Z0-9]+\s*\([^)]+\))/i
  );
  if (reqLabelMatch?.[1]) {
    return reqLabelMatch[1].trim();
  }
  const cleaned = clause
    .replace(/^(however|at the same time|additionally|meanwhile),?\s+/i, "")
    .replace(/[.!?]+$/, "")
    .trim();
  if (cleaned.length <= 68) return cleaned || `Requirement ${index}`;
  return `${cleaned.slice(0, 65).trimEnd()}...`;
}

function inferPriority(clause: string, constraints: StructuredConstraint[]): PriorityLevel {
  const lower = clause.toLowerCase();
  if (
    /\b(must|require|critical|security|payment|checkout|medical|phi|ledger)\b/.test(
      lower
    ) ||
    constraints.length > 0
  ) {
    return "high";
  }
  if (/\b(should|can|allow)\b/.test(lower)) {
    return "medium";
  }
  return "medium";
}

function wireDependencies(
  requirements: LLMExtractedRequirement[]
): void {
  const labelToTempId = new Map<string, string>();
  for (const req of requirements) {
    const reqLetterMatch = req.description.match(
      /^\s*((?:Requirement|Step)\s+[A-Za-z0-9]+)\b/i
    );
    if (reqLetterMatch?.[1]) {
      labelToTempId.set(
        reqLetterMatch[1].replace(/\s+/g, " ").toLowerCase(),
        req.tempId
      );
    }
    const parenMatch = req.description.match(/Requirement\s+[A-Z0-9]+\s*\(([^)]+)\)/i);
    if (parenMatch?.[1]) {
      labelToTempId.set(parenMatch[1].trim().toLowerCase(), req.tempId);
    }
    labelToTempId.set(req.title.toLowerCase(), req.tempId);
  }

  for (const req of requirements) {
    const depClauseMatch = req.description.match(
      /\bdepends on\s+([^.;]+)/i
    );
    if (!depClauseMatch?.[1]) continue;

    const depText = depClauseMatch[1].trim().toLowerCase();
    for (const [label, targetId] of labelToTempId.entries()) {
      if (targetId === req.tempId) continue;
      if (depText.includes(label)) {
        if (!req.dependsOnTempIds.includes(targetId)) {
          req.dependsOnTempIds.push(targetId);
        }
      }
    }
  }
}

function buildFsmCandidate(
  requirements: LLMExtractedRequirement[],
  capabilities: string[]
): LLMExtractionResult["fsmCandidate"] {
  const hasGuestAccess =
    capabilities.includes("guest_access") ||
    capabilities.includes("guest_checkout");
  const checkoutAuthReq = requirements.find((r) =>
    r.constraints.some(
      (c) => c.subject === "checkout_auth" && c.operator === "required"
    )
  );
  const guestCheckoutReq = requirements.find((r) =>
    r.constraints.some(
      (c) => c.subject === "guest_checkout" && c.operator === "allowed"
    )
  );

  // If guest checkout and login-required rules have explicitly disjoint scopes
  // (e.g. ordinary products vs prescription products), guest checkout is NOT blocked.
  const guestScopes =
    guestCheckoutReq?.conditions.filter((c) => c.startsWith("scope:")) ?? [];
  const authScopes =
    checkoutAuthReq?.conditions.filter((c) => c.startsWith("scope:")) ?? [];
  const hasDisjointScopes =
    guestScopes.length > 0 &&
    authScopes.length > 0 &&
    !guestScopes.some((s) => authScopes.includes(s));

  const isUnconditionallyBlocked = Boolean(checkoutAuthReq) && !hasDisjointScopes;

  if (hasGuestAccess || (guestCheckoutReq && checkoutAuthReq)) {
    return {
      states: [
        "GuestSession",
        "CartActive",
        "CheckoutInitiated",
        "AuthGate",
        "OrderConfirmed",
        "OrderBlocked",
      ],
      initialState: "GuestSession",
      goalStates: ["OrderConfirmed"],
      transitions: [
        {
          id: "T1",
          from: "GuestSession",
          event: "Add product to cart",
          to: "CartActive",
          guard: null,
          linkedRequirementId: guestCheckoutReq?.tempId ?? null,
        },
        {
          id: "T2",
          from: "CartActive",
          event: "Proceed to checkout",
          to: "CheckoutInitiated",
          guard: "guest_checkout_allowed",
          linkedRequirementId: guestCheckoutReq?.tempId ?? null,
        },
        {
          id: "T3",
          from: "CheckoutInitiated",
          event: isUnconditionallyBlocked
            ? "Verify account login"
            : "Complete guest order",
          to: isUnconditionallyBlocked ? "OrderBlocked" : "OrderConfirmed",
          guard: isUnconditionallyBlocked
            ? "requires_verified_account_login"
            : hasDisjointScopes
              ? guestScopes[0] ?? null
              : null,
          linkedRequirementId: isUnconditionallyBlocked
            ? checkoutAuthReq?.tempId ?? guestCheckoutReq?.tempId ?? null
            : guestCheckoutReq?.tempId ?? null,
        },
      ],
      constraints: isUnconditionallyBlocked
        ? [
            {
              state: "OrderBlocked",
              forbiddenCondition:
                "Guest user cannot reach OrderConfirmed when verified account login is mandatory at checkout.",
              linkedRequirementId: checkoutAuthReq!.tempId,
            },
          ]
        : [],
    };
  }

  return null;
}

function buildDomainSummaryAndTitle(
  domain: ProjectDomain,
  rawText: string
): { title: string; summary: string } {
  const domainTitles: Record<ProjectDomain, string> = {
    ecommerce: "E-Commerce Platform Brief",
    healthcare: "Healthcare Portal Brief",
    education: "Online Education Portal Brief",
    banking_finance: "Banking & Financial Platform Brief",
    booking_reservation: "Booking & Reservation System Brief",
    general_web: "Web Application Project Brief",
    unsupported: "Unsupported / Out-of-Scope System Request",
  };
  const firstSentence =
    rawText.split(/[.!?\n]/).find((s) => s.trim().length > 10)?.trim() ??
    rawText.slice(0, 120);

  return {
    title: domainTitles[domain],
    summary: `Deterministic rule-based extraction of client request (${firstSentence.slice(0, 160)}${firstSentence.length > 160 ? "..." : ""}).`,
  };
}

export class DeterministicProvider implements LLMProvider {
  readonly id = "deterministic" as const;
  readonly model = "deterministic-heuristic-v1";

  isConfigured(): boolean {
    return true;
  }

  async extractRequirements(
    rawText: string,
    options?: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMExtractionResult>> {
    void options;
    const domain = detectDomain(rawText);
    const capabilities = detectCapabilities(rawText, domain);
    const rawClauses = splitSentencesPreservingQuotes(rawText);
    const filteredClauses = rawClauses.filter(
      (clause) => !isPureGreetingClause(clause) && !isPromptInjectionClause(clause)
    );
    const clauses = filteredClauses.length > 0 ? filteredClauses : rawClauses;

    const requirements: LLMExtractedRequirement[] = clauses.map((clause, idx) => {
      const tempId = `TMP-${idx + 1}`;
      const type = inferRequirementType(clause);
      const category = inferCategory(clause, type);
      const { actor, action, object } = extractActorActionObject(clause);
      const constraints = extractConstraintsFromClause(clause, idx + 1);
      const scopeTags = extractPurchaseScope(clause);
      const ambiguity = scanVagueTerms(clause, constraints);
      const status: RequirementStatus =
        ambiguity.vagueTerms.length > 0 ? "ambiguous" : "confirmed";
      const priority = inferPriority(clause, constraints);

      return {
        tempId,
        title: extractTitleFromClause(clause, idx + 1),
        description: clause,
        category,
        type,
        status,
        origin: "explicit_client_requirement",
        actor,
        action,
        object,
        preconditions: [],
        postconditions: [],
        conditions: scopeTags,
        constraints,
        dependsOnTempIds: [],
        priority,
        sourceQuote: clause,
        acceptanceCriteria:
          status === "confirmed" && constraints.length > 0
            ? constraints.map(
                (c) =>
                  `Verify ${c.subject} satisfies ${c.operator ?? ""} ${c.value ?? ""} ${c.unit ?? ""}`.trim()
              )
            : [],
        vagueTerms: ambiguity.vagueTerms,
        whyAmbiguous: ambiguity.whyAmbiguous,
        missingMeasurableInfo: ambiguity.missingMeasurableInfo,
      };
    });

    wireDependencies(requirements);

    const actorsSet = new Set<string>();
    for (const req of requirements) {
      if (req.actor) actorsSet.add(req.actor);
    }

    const { title, summary } = buildDomainSummaryAndTitle(domain, rawText);

    const initialClarifications: LLMExtractionResult["initialClarifications"] =
      [];
    for (const req of requirements) {
      if (req.status === "ambiguous" && req.vagueTerms.length > 0) {
        initialClarifications.push({
          group: req.category,
          priority: req.priority,
          question: `Clarify measurable targets for "${req.vagueTerms.join(", ")}" in "${req.title}".`,
          whyAsked:
            req.whyAmbiguous ??
            "Subjective wording prevents deterministic verification.",
          relatedTempIds: [req.tempId],
        });
      }
    }

    const data: LLMExtractionResult = {
      projectTitle: title,
      summary,
      domain,
      detectedCapabilities: capabilities,
      businessObjectives: [
        `Deliver a verified ${domain.replace(/_/g, " ")} solution matching confirmed client requirements.`,
      ],
      targetUsers:
        actorsSet.size > 0 ? Array.from(actorsSet) : ["End Users", "Administrators"],
      requirements,
      assumptions: [
        {
          statement:
            "Standard HTTPS/TLS transport and browser-responsive UI apply unless overridden by explicit client constraints.",
          rationale:
            "Inferred baseline web operational assumption (deterministic mode); requires human approval.",
        },
      ],
      deliverables: requirements
        .slice(0, 6)
        .map((r) => `Deliver and verify: ${r.title}`),
      semanticContradictionCandidates: [],
      extraGapSuggestions: [],
      fsmCandidate: buildFsmCandidate(requirements, capabilities),
      initialClarifications,
    };

    return {
      data,
      providerUsed: this.id,
      modelUsed: this.model,
      tokenUsage: null,
    };
  }

  async proposeResolutions(
    input: ResolvePromptInput,
    options?: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMResolutionProposalResult>> {
    void options;
    const proposals: LLMResolutionProposalItem[] = [];

    for (const { question, answer } of input.answeredQuestions) {
      const targetId = question.relatedRequirementIds[0] ?? null;
      const targetReq = targetId
        ? input.rir.requirements.find((r) => r.id === targetId) ?? null
        : null;

      const parsedConstraints = extractConstraintsFromClause(answer, 99);
      const criteria = answer
        .split(/[.;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 6)
        .map((s) => `Verified criterion: ${s}`);

      if (targetReq) {
        const isConflict = targetReq.status === "conflicting";
        proposals.push({
          questionId: question.id,
          action: isConflict ? "resolve_contradiction" : "update_requirement",
          targetRequirementId: targetReq.id,
          updatedFields: {
            title: null,
            description: `${targetReq.description} [Clarified: ${answer}]`,
            status: "confirmed",
            priority: null,
            constraints:
              parsedConstraints.length > 0
                ? parsedConstraints
                : targetReq.constraints,
            acceptanceCriteria:
              criteria.length > 0
                ? [...targetReq.acceptanceCriteria, ...criteria]
                : targetReq.acceptanceCriteria,
          },
          rationale: `Applies stakeholder clarification answer for ${question.id} to ${targetReq.id}.`,
        });
      } else {
        proposals.push({
          questionId: question.id,
          action: "add_requirement",
          targetRequirementId: null,
          updatedFields: {
            title: `Clarified decision: ${question.group}`,
            description: answer,
            status: "confirmed",
            priority: question.priority,
            constraints: parsedConstraints.length > 0 ? parsedConstraints : null,
            acceptanceCriteria: criteria.length > 0 ? criteria : [answer],
          },
          rationale: `Creates a clarification-derived requirement from stakeholder answer to ${question.id}.`,
        });
      }
    }

    return {
      data: { proposals },
      providerUsed: this.id,
      modelUsed: this.model,
      tokenUsage: null,
    };
  }
}
