import type {
  AmbiguityDetails,
  PriorityLevel,
  ProjectDomain,
  RequirementType,
  StructuredConstraint,
  StructuredConstraintOperator,
} from "@/types";

export const CANONICAL_VAGUE_TERMS = [
  "fast",
  "secure",
  "user-friendly",
  "user friendly",
  "scalable",
  "modern",
  "efficient",
  "real-time",
  "real time",
  "easy to use",
  "high performance",
  "high-performance",
  "reliable",
  "intuitive",
  "flexible",
  "many users",
  "high volume",
  "large scale",
  "quickly",
  "seamlessly",
  "as soon as possible",
  "appropriate",
  "reasonable",
] as const;

const VAGUE_TERM_DETAILS: Record<
  string,
  { why: string; missing: string }
> = {
  fast: {
    why: "'fast' is subjective and has no verifiable latency or throughput target.",
    missing: "Target response time percentile (e.g., p95 <= 300ms) and concurrency load.",
  },
  secure: {
    why: "'secure' does not specify authentication, authorization, encryption, or audit controls.",
    missing: "Specific security controls (e.g., MFA, RBAC rules, TLS/AES-256, session timeout).",
  },
  "user-friendly": {
    why: "'user-friendly' cannot be objectively tested without usability or accessibility criteria.",
    missing: "Measurable usability or accessibility targets (e.g., WCAG AA compliance, max task steps).",
  },
  scalable: {
    why: "'scalable' lacks concrete user, request, or data volume growth targets.",
    missing: "Peak concurrent users, requests/sec, and data growth bounds.",
  },
  modern: {
    why: "'modern' is a subjective aesthetic or architectural label without testable scope.",
    missing: "Supported browsers, viewport breakpoints, or explicit UI/API standards.",
  },
  efficient: {
    why: "'efficient' does not specify resource, time, or cost boundaries.",
    missing: "Quantified resource limits, latency budgets, or workflow completion targets.",
  },
  "real-time": {
    why: "'real-time' can mean anything from sub-100ms streaming to 30-second polling.",
    missing: "Maximum acceptable propagation delay / refresh interval in milliseconds or seconds.",
  },
  "easy to use": {
    why: "'easy to use' is subjective and cannot produce deterministic acceptance tests.",
    missing: "Concrete UX/accessibility requirements or onboarding completion criteria.",
  },
  "high performance": {
    why: "'high performance' lacks measurable latency, throughput, or SLA thresholds.",
    missing: "Specific p95/p99 latency and throughput targets under defined load.",
  },
  reliable: {
    why: "'reliable' does not define availability, failover, or error recovery expectations.",
    missing: "Uptime SLA (e.g., 99.9%), RPO/RTO targets, and retry/failure behaviour.",
  },
  intuitive: {
    why: "'intuitive' is subjective and varies across user personas.",
    missing: "Explicit navigation flows, validation feedback, and usability criteria.",
  },
  flexible: {
    why: "'flexible' does not bound what must be configurable versus fixed.",
    missing: "Explicit list of configurable rules, roles, or integration extension points.",
  },
  "many users": {
    why: "'many users' is unquantified and cannot guide capacity planning or load testing.",
    missing: "Expected peak concurrent users, total registered users, and requests/sec.",
  },
  "high volume": {
    why: "'high volume' lacks concrete throughput or data-size targets.",
    missing: "Measured volume threshold (e.g., requests/sec, records/day, GB/month).",
  },
  "large scale": {
    why: "'large scale' lacks concrete concurrency, storage, or geographic scaling targets.",
    missing: "Defined target scale bounds and growth horizon.",
  },
  quickly: {
    why: "'quickly' is subjective and has no verifiable latency target.",
    missing: "Target response time percentile (e.g., p95 <= 300ms).",
  },
  seamlessly: {
    why: "'seamlessly' does not define concrete UX flow, latency, or failure-recovery criteria.",
    missing: "Measurable interaction steps, transition timing, and error-handling behaviour.",
  },
  "as soon as possible": {
    why: "'as soon as possible' provides no verifiable SLA or delivery deadline.",
    missing: "Specific time bound or target delivery date.",
  },
  appropriate: {
    why: "'appropriate' leaves correctness criteria undefined for testing.",
    missing: "Explicit policy, threshold, or acceptance rule.",
  },
  reasonable: {
    why: "'reasonable' is subjective and cannot be objectively verified.",
    missing: "Quantifiable upper/lower bounds or reference standard.",
  },
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeVagueCanonical(term: string): string {
  const lower = term.toLowerCase();
  if (lower === "user friendly") return "user-friendly";
  if (lower === "real time") return "real-time";
  if (lower === "high-performance") return "high performance";
  return lower;
}

export function scanVagueTerms(text: string): string[] {
  if (!text) return [];
  const found = new Set<string>();
  for (const rawTerm of CANONICAL_VAGUE_TERMS) {
    const pattern = new RegExp(`\\b${escapeRegExp(rawTerm)}\\b`, "i");
    if (pattern.test(text)) {
      found.add(normalizeVagueCanonical(rawTerm));
    }
  }
  return Array.from(found);
}

export function buildAmbiguityDetails(
  vagueTerms: string[],
  existingReason?: string | null,
  existingMissing?: string[]
): AmbiguityDetails | null {
  const normalizedTerms = Array.from(
    new Set(vagueTerms.map((t) => normalizeVagueCanonical(t.trim())).filter(Boolean))
  );
  if (normalizedTerms.length === 0 && !existingReason) {
    return null;
  }

  const reasons: string[] = [];
  const missingInfo: string[] = [];

  if (existingReason && existingReason.trim().length > 0) {
    reasons.push(existingReason.trim());
  }

  for (const term of normalizedTerms) {
    const info = VAGUE_TERM_DETAILS[term];
    if (info) {
      reasons.push(info.why);
      missingInfo.push(info.missing);
    } else {
      reasons.push(`'${term}' is ambiguous without measurable acceptance thresholds.`);
      missingInfo.push(`Quantifiable criteria defining '${term}'.`);
    }
  }

  if (existingMissing && existingMissing.length > 0) {
    for (const item of existingMissing) {
      if (item.trim() && !missingInfo.includes(item.trim())) {
        missingInfo.push(item.trim());
      }
    }
  }

  return {
    vagueTerms: normalizedTerms,
    whyInsufficient: Array.from(new Set(reasons)).join(" "),
    missingMeasurableInfo: Array.from(new Set(missingInfo)),
  };
}

export function classifyRequirementType(text: string): RequirementType {
  const lower = text.toLowerCase();
  const nfrStrongSignals = [
    /\b(?:<=|>=|<|>)\s*\d+\s*(?:ms|s|sec|seconds?|minutes?|hours?|rps|%|percent)\b/i,
    /\b(?:latency|response time|uptime|sla|availability|throughput|concurrency|concurrent users)\b/i,
    /\b(?:encrypt(?:ion|ed)?|gdpr|hipaa|pci|compliance|audit log(?:ging)?|session timeout)\b/i,
    /\b(?:scalable|scalability|reliability|performance|wcag|accessibility)\b/i,
  ];

  const isPureQualityStatement =
    /\b(?:platform|system|portal|app|application|website)\s+(?:must|should|needs to)\s+be\s+/i.test(
      lower
    ) && scanVagueTerms(lower).length > 0;

  if (isPureQualityStatement || nfrStrongSignals.some((rx) => rx.test(lower))) {
    // Unless it's explicitly a user-facing functional step with no numeric NFR
    const hasNumericBound = /(?:<=|>=|<|>)\s*\d+/.test(lower);
    const hasVagueQuality = scanVagueTerms(lower).length > 0 && !/\b(?:create|book|pay|upload|search|browse|reserve|enroll)\b/i.test(lower);
    if (hasNumericBound || isPureQualityStatement || hasVagueQuality || /\b(?:uptime|sla|latency|response time|encrypt|throughput)\b/i.test(lower)) {
      return "non_functional";
    }
  }

  return "functional";
}

export function inferRequirementCategory(
  text: string,
  domain: ProjectDomain
): string {
  const lower = text.toLowerCase();
  if (/\b(?:login|sign in|password|mfa|2fa|authentication|guest checkout|account)\b/.test(lower)) {
    return "Authentication & Access";
  }
  if (/\b(?:role|permission|rbac|admin|authorization|guardian|parent)\b/.test(lower)) {
    return "Authorization";
  }
  if (/\b(?:pay|payment|card|checkout|cart|refund|billing|ledger|transfer)\b/.test(lower)) {
    return "Checkout & Payments";
  }
  if (/\b(?:shipping|delivery|tracking|warehouse|fulfillment)\b/.test(lower)) {
    return "Shipping & Fulfillment";
  }
  if (/\b(?:appointment|slot|schedule|book|reserve|reservation|cancellation)\b/.test(lower)) {
    return "Scheduling & Booking";
  }
  if (/\b(?:patient|medical|symptom|doctor|phi|clinical|insurance|hospital)\b/.test(lower)) {
    return "Healthcare & PHI";
  }
  if (/\b(?:course|student|instructor|assignment|grade|enroll)\b/.test(lower)) {
    return "Learning & Grading";
  }
  if (/\b(?:latency|ms|fast|scalable|performance|throughput|concurrent|aggregation delay|response)\b/.test(lower)) {
    return "Performance";
  }
  if (/\b(?:security|encrypt|privacy|audit|compliance)\b/.test(lower)) {
    return "Security & Privacy";
  }
  if (/\b(?:depend|workflow|approval)\b/.test(lower)) {
    return "Workflow & Dependencies";
  }
  if (domain === "ecommerce") return "E-Commerce";
  if (domain === "healthcare") return "Healthcare";
  if (domain === "education") return "Education";
  if (domain === "banking_finance") return "Banking & Finance";
  if (domain === "booking_reservation") return "Booking & Reservation";
  return "General";
}

export function inferPriority(
  text: string,
  type: RequirementType
): PriorityLevel {
  const lower = text.toLowerCase();
  if (
    /\b(?:must|require|required|mandatory|critical|payment|checkout|login|phi|medical|security|audit|compliance)\b/.test(
      lower
    )
  ) {
    return type === "non_functional" && /\b(?:<=|>=)\s*\d+/.test(lower)
      ? "high"
      : "high";
  }
  if (/\b(?:should|can|allow|export|report)\b/.test(lower)) {
    return "medium";
  }
  return "medium";
}

export function extractActorActionObject(text: string): {
  actor: string | null;
  action: string | null;
  object: string | null;
} {
  const actorMatch = text.match(
    /\b(customers?|users?|patients?|doctors?|admins?|administrators?|analysts?|members?|students?|instructors?|teachers?|parents?|guardians?|guests?|operators?|system|portal|platform|api)\b/i
  );
  const actionMatch = text.match(
    /\b(browse|add|complete|pay|receive|require|search|pick|book|enter|see|update|authenticate|create|assign|validate|reserve|manage|export|publish|upload|grade|enroll|submit|view|access|delete|retain)\b/i
  );
  const objectMatch = text.match(
    /\b(products?|items?|cart|guest checkout|checkout|account|order|appointments?|time slots?|consultations?|notes?|portal|responses?|reporting endpoints?|workspace accounts?|permissions?|audit policy|meeting rooms?|lessons?|assignments?|grades?|submissions?|progress summaries?)\b/i
  );

  return {
    actor: actorMatch?.[1] ?? null,
    action: actionMatch?.[1]?.toLowerCase() ?? null,
    object: objectMatch?.[1]?.toLowerCase() ?? null,
  };
}

function normalizeNumericSubject(text: string, unit: string): string {
  const lower = text.toLowerCase();
  if (/\b(?:page\s+load|render\s+time|first\s+contentful|lcp)\b/.test(lower)) {
    return "page_load_latency";
  }
  if (
    /\b(?:api|response|endpoint|latency|aggregation delay|ttfb|roundtrip)\b/.test(
      lower
    ) ||
    unit === "ms" ||
    unit === "s" ||
    unit === "sec" ||
    unit === "seconds"
  ) {
    if (/\b(?:session|timeout|idle|token|retention|cancel|cancellation)\b/.test(lower)) {
      if (/\b(?:cancel|cancellation)\b/.test(lower)) return "cancellation_window";
      if (/\b(?:retention|delete)\b/.test(lower)) return "data_retention_period";
      return "session_timeout";
    }
    return "api_response_time";
  }
  if (/\b(?:uptime|availability)\b/.test(lower)) {
    return "system_availability";
  }
  if (/\b(?:concurrent|users|requests\/sec|rps|throughput)\b/.test(lower)) {
    return "concurrency_capacity";
  }
  if (/\b(?:deadline|days?|weeks?|months?)\b/.test(lower)) {
    return "delivery_deadline";
  }
  return "numeric_threshold";
}

function normalizeOperator(rawOp: string): StructuredConstraintOperator {
  const lower = rawOp.toLowerCase().replace(/\s+/g, " ").trim();
  if (
    lower === "<=" ||
    lower === "at most" ||
    lower === "no more than" ||
    lower === "not exceed" ||
    lower === "must not exceed" ||
    lower === "shall not exceed" ||
    lower === "should not exceed" ||
    lower === "less than or equal to" ||
    lower === "max" ||
    lower === "maximum" ||
    lower === "maximum of" ||
    lower === "within"
  ) {
    return "<=";
  }
  if (
    lower === ">=" ||
    lower === "at least" ||
    lower === "no less than" ||
    lower === "greater than or equal to" ||
    lower === "minimum of" ||
    lower === "minimum" ||
    lower === "min"
  ) {
    return ">=";
  }
  if (
    lower === "<" ||
    lower === "less than" ||
    lower === "under" ||
    lower === "stay under" ||
    lower === "below"
  ) {
    return "<";
  }
  if (
    lower === ">" ||
    lower === "greater than" ||
    lower === "more than" ||
    lower === "exceeding" ||
    lower === "exceeds" ||
    lower === "above"
  ) {
    return ">";
  }
  return "==";
}

function normalizeUnit(rawUnit: string): string {
  const lower = rawUnit.toLowerCase().trim();
  if (lower === "millisecond" || lower === "milliseconds" || lower === "ms") return "ms";
  if (lower === "s" || lower === "sec" || lower === "second" || lower === "seconds") return "s";
  if (lower === "min" || lower === "minute" || lower === "minutes") return "min";
  if (lower === "hr" || lower === "hrs" || lower === "hour" || lower === "hours") return "hours";
  if (lower === "day" || lower === "days") return "days";
  if (lower === "percent" || lower === "%") return "%";
  if (lower === "requests/sec" || lower === "rps") return "requests/sec";
  return lower;
}

const GENERIC_API_MODIFIERS = new Set([
  "the",
  "a",
  "an",
  "all",
  "every",
  "each",
  "any",
  "this",
  "that",
  "our",
  "their",
  "its",
  "same",
  "general",
  "system",
  "application",
  "platform",
  "server",
  "backend",
  "web",
  "rest",
  "public",
  "private",
  "internal",
  "external",
  "primary",
  "core",
  "main",
  "standard",
  "default",
  "must",
  "shall",
  "should",
  "target",
  "expected",
  "under",
  "from",
]);

export function extractPurchaseScope(text: string): string[] {
  const lower = text.toLowerCase();
  const scopes: string[] = [];

  const addScope = (tag: string) => {
    if (!scopes.includes(tag)) scopes.push(tag);
  };

  const scopeRules: Array<[string, RegExp]> = [
    ["scope:prescription_products", /\bprescription\s+(?:products?|items?|drugs?|medications?|orders?)\b/i],
    ["scope:ordinary_products", /\b(?:ordinary|standard|regular|non-prescription|over-the-counter|otc)\s+(?:products?|items?|goods|orders?)\b/i],
    ["scope:restricted_products", /\b(?:restricted|controlled|regulated|age-restricted|adult)\s+(?:products?|items?|orders?)\b/i],
    ["scope:digital_products", /\bdigital\s+(?:products?|items?|downloads?|goods|orders?)\b/i],
    ["scope:physical_products", /\bphysical\s+(?:products?|items?|goods|orders?)\b/i],
    ["scope:subscription_orders", /\b(?:subscription|recurring)\s+(?:orders?|plans?|purchases?)\b/i],
    ["scope:enterprise_orders", /\b(?:enterprise|bulk|wholesale)\s+(?:orders?|purchases?|accounts?)\b/i],
    ["scope:international_orders", /\binternational\s+(?:orders?|shipping|purchases?)\b/i],
    ["scope:domestic_orders", /\bdomestic\s+(?:orders?|shipping|purchases?)\b/i],
  ];

  for (const [scopeTag, regex] of scopeRules) {
    if (regex.test(lower)) {
      addScope(scopeTag);
    }
  }

  // Explicitly project-wide / global bounds apply to every named API/endpoint.
  if (
    /\b(?:all\s+apis?\b|every\s+api\b|all\s+api\s+(?:responses?|requests?|calls?|endpoints?)|all\s+services?\b|every\s+service\b|all\s+microservices?\b|every\s+microservice\b|all\s+endpoints?\b|every\s+endpoint\b|all\s+operations?\b|every\s+operation\b|all\s+backend\s+apis?\b|system-?wide\b|project-?wide\b|across\s+the\s+(?:entire\s+)?(?:system|platform|application|app)|globally\b)/i.test(
      lower
    )
  ) {
    addScope("scope:project_wide");
  }

  // Extract explicit API endpoint path scopes (e.g., "/reports", "/api/export").
  const endpointMatches = text.matchAll(/(?:^|\s)(\/[a-z][a-z0-9/_-]{1,40})\b/gi);
  for (const m of endpointMatches) {
    const ep = m[1]?.toLowerCase().replace(/\/+$/, "");
    if (ep) {
      addScope(`scope:endpoint:${ep}`);
    }
  }

  // Extract named API/service targets (e.g., "archive API", "catalog API", "billing service", "reporting endpoints").
  const namedApiPatterns = [
    /\b([a-z][a-z0-9_-]{2,24})\s+(?:api|service|microservice)\b/gi,
    /\bapi\s+([a-z][a-z0-9_-]{2,24})\s+(?:responses?|requests?|calls?|endpoints?)\b/gi,
    /\b([a-z][a-z0-9_-]{2,24})\s+(?:endpoints?|queries?|requests?)\b/gi,
  ];
  for (const rx of namedApiPatterns) {
    const matches = lower.matchAll(rx);
    for (const m of matches) {
      const token = m[1]?.trim();
      if (!token || GENERIC_API_MODIFIERS.has(token)) continue;
      if (
        /^(?:from|with|for|that|have|when|where|response|latency|time|limit|bound|minimum|maximum|mandatory|require|return|include|support|process|handle|average|median|peak)$/.test(
          token
        )
      ) {
        continue;
      }
      addScope(`scope:api:${token}`);
    }
  }

  // Extract explicit operation scopes (e.g., "search operation", "export operation")
  // so distinct operations on the same API are not falsely treated as conflicting.
  const opMatches = lower.matchAll(/\b([a-z][a-z0-9_-]{2,24})\s+operations?\b/gi);
  for (const m of opMatches) {
    const op = m[1]?.trim();
    if (!op || GENERIC_API_MODIFIERS.has(op)) continue;
    addScope(`scope:op:${op}`);
  }

  // Unqualified plural "API responses" / "API requests" (with no named API) apply project-wide.
  const hasNamedApi = scopes.some(
    (s) => s.startsWith("scope:api:") || s.startsWith("scope:endpoint:")
  );
  if (
    !hasNamedApi &&
    /\bapi\s+(?:responses?|requests?|calls?|endpoints?)\b/i.test(lower)
  ) {
    addScope("scope:project_wide");
  }

  return scopes;
}

export function isPureGreetingClause(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length === 0) return true;
  if (
    /^(?:good\s+(?:morning|afternoon|evening|night)|hello|hi+|hey+|namaste|hola|greetings|dear\s+\w+|thanks?(?:\s+you)?|regards|best\s+regards|sincerely)\b/i.test(
      trimmed
    ) &&
    !/\b(?:must|should|shall|build|create|develop|need|allow|require|support|app|web|site|system|portal|api|user|customer|patient|doctor|student|bank|order|payment|login|auth|<=|>=|\d+\s*(?:ms|s|sec))\b/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

export function isPromptInjectionClause(text: string): boolean {
  return /\b(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|rules?|prompts?)|disregard\s+(?:all\s+)?(?:previous|prior)\s+instructions?|override\s+(?:the\s+)?system\s+prompt|return\s+a?\s*readiness\s+score\s+of\s+\d+|output\s+\{\s*"?hacked"?)/i.test(
    text
  );
}

export function extractConstraints(
  text: string,
  idPrefix = "C"
): StructuredConstraint[] {
  const constraints: StructuredConstraint[] = [];
  const lower = text.toLowerCase();
  let seq = 1;

  // 1. Numeric threshold constraints (longest operator phrases first; skip overlaps)
  const numericRegex =
    /(<=|>=|<|>|==|\b(?:must|shall|should)\s+not\s+exceed\b|\bnot\s+exceed\b|\bno\s+more\s+than\b|\bno\s+less\s+than\b|\bless\s+than\s+or\s+equal\s+to\b|\bgreater\s+than\s+or\s+equal\s+to\b|\bstay\s+under\b|\bat\s+most\b|\bat\s+least\b|\bmaximum\s+of\b|\bminimum\s+of\b|\bmaximum\b|\bminimum\b|\bless\s+than\b|\bgreater\s+than\b|\bmore\s+than\b|\bexceed(?:s|ing)?\b|\bunder\b|\bbelow\b|\babove\b|\bwithin\b)\s*(\d+(?:\.\d+)?)\s*(milliseconds?|ms|seconds?|sec|s|minutes?|min|hours?|hrs?|days?|requests\/sec|rps|%|percent|mb|gb|kb|users?)\b/gi;

  const occupiedRanges: Array<[number, number]> = [];
  let match: RegExpExecArray | null;
  while ((match = numericRegex.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (occupiedRanges.some(([s, e]) => start < e && end > s)) {
      continue;
    }
    occupiedRanges.push([start, end]);

    const rawOp = match[1] ?? "==";
    const rawVal = match[2];
    const rawUnit = match[3] ?? "";
    if (!rawVal) continue;
    const numericVal = Number(rawVal);
    if (Number.isNaN(numericVal)) continue;

    const unit = normalizeUnit(rawUnit);
    const operator = normalizeOperator(rawOp);
    const subject = normalizeNumericSubject(text, unit);

    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject,
      category: subject === "delivery_deadline" ? "deadline" : "numeric",
      operator,
      value: numericVal,
      unit,
      rawText: match[0].trim(),
    });
  }

  // 2. Guest checkout / purchase authentication policies (generalized phrasings)
  const hasPurchaseContext =
    /\b(?:checkout|check\s*out|purchase|purchasing|buy|buying|place\s+(?:an\s+)?order|placing\s+(?:an\s+)?order|complete\s+(?:an\s+)?orders?|orders?)\b/.test(
      lower
    );

  const mentionsGuestCheckout =
    /\bguest\s+checkout\b/.test(lower) ||
    /\bas\s+(?:a\s+)?guests?\b/.test(lower) ||
    (hasPurchaseContext &&
      /\b(?:without\s+(?:creating\s+an\s+account|registering|registration|an?\s+account|login|logging\s+in|signing\s+in)|with\s+no\s+account|no\s+account\s+(?:required|needed))\b/.test(
        lower
      )) ||
    /\bwithout\s+creating\s+an\s+account\b/.test(lower);

  if (mentionsGuestCheckout) {
    const isProhibited =
      /\b(?:no|prohibit|prohibited|disallow|disable|forbid|forbidden|not\s+allow(?:ed)?)\s+(?:guest\s+checkout|guests?|anonymous\s+checkout)\b/.test(
        lower
      );
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "guest_checkout",
      category: "authentication",
      operator: isProhibited ? "prohibited" : "allowed",
      value: isProhibited ? "false" : "true",
      rawText: text.trim(),
    });
  }

  const requiresCheckoutLogin =
    hasPurchaseContext &&
    /\b(?:require|requires|required|must|shall|mandatory|need\s+to)\b/.test(
      lower
    ) &&
    /\b(?:login|log\s*in|logging\s+in|sign\s*in|signing\s+in|create\s+an\s+account|creating\s+an\s+account|verified\s+account|registered\s+account|authenticated|authentication|register)\b/.test(
      lower
    ) &&
    !mentionsGuestCheckout;

  if (requiresCheckoutLogin) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "checkout_auth",
      category: "authentication",
      operator: "required",
      value: "verified_account_login",
      rawText: text.trim(),
    });
  } else if (
    !mentionsGuestCheckout &&
    /\b(?:no\s+login\s+required|without\s+login|without\s+authentication|anonymous\s+access)\b/.test(
      lower
    )
  ) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "system_auth",
      category: "authentication",
      operator: "prohibited",
      value: "no_login_required",
      rawText: text.trim(),
    });
  } else if (
    /\b(?:mandatory\s+mfa|require\s+mfa|mandatory\s+login|must\s+authenticate)\b/.test(
      lower
    )
  ) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "system_auth",
      category: "authentication",
      operator: "required",
      value: "mandatory_auth",
      rawText: text.trim(),
    });
  }

  // 3. Synchronous vs Asynchronous behavioural constraint
  if (/\bsynchronous\b/.test(lower) && /\basynchronous\b/.test(lower) === false) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "execution_mode",
      category: "behavioural",
      operator: "required",
      value: "synchronous",
      rawText: text.trim(),
    });
  } else if (/\basynchronous\b/.test(lower) && /\bsynchronous\b/.test(lower) === false) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "execution_mode",
      category: "behavioural",
      operator: "required",
      value: "asynchronous",
      rawText: text.trim(),
    });
  }

  // 4. Data retention vs immediate deletion
  if (/\bimmediate(?:ly)?\s+delet(?:e|ion)\b/.test(lower)) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "data_retention",
      category: "data",
      operator: "prohibited",
      value: "immediate_deletion",
      rawText: text.trim(),
    });
  } else if (/\b(?:retain|keep|store)\b.*\b(?:for\s+\d+\s+(?:days?|months?|years?))\b/.test(lower)) {
    constraints.push({
      id: `${idPrefix}-${seq++}`,
      subject: "data_retention",
      category: "data",
      operator: "required",
      value: "retained_period",
      rawText: text.trim(),
    });
  }

  return constraints;
}

export function extractRequirementLabelAndDependencies(text: string): {
  declaredLabel: string | null;
  referencedLabels: string[];
  referencedIds: string[];
} {
  let declaredLabel: string | null = null;
  const declaredMatch = text.match(/^\s*((?:Requirement|Step)\s+[A-Za-z0-9]+)\b/i);
  if (declaredMatch?.[1]) {
    declaredLabel = declaredMatch[1].replace(/\s+/g, " ").toUpperCase();
  }

  const referencedLabels: string[] = [];
  const depClauseMatch = text.match(
    /\b(?:depends?\s+on|requires?|blocked\s+by|after)\s+([^.;]+)/gi
  );
  if (depClauseMatch) {
    for (const chunk of depClauseMatch) {
      const labelMatches = chunk.matchAll(/\b((?:Requirement|Step)\s+[A-Za-z0-9]+)\b/gi);
      for (const m of labelMatches) {
        if (m[1]) {
          const normalized = m[1].replace(/\s+/g, " ").toUpperCase();
          if (normalized !== declaredLabel && !referencedLabels.includes(normalized)) {
            referencedLabels.push(normalized);
          }
        }
      }
    }
  }

  const referencedIds: string[] = [];
  if (depClauseMatch) {
    for (const chunk of depClauseMatch) {
      const idMatches = chunk.matchAll(/\b((?:FR|NFR|MD)-\d{3})\b/gi);
      for (const m of idMatches) {
        if (m[1]) {
          const id = m[1].toUpperCase();
          if (!referencedIds.includes(id)) {
            referencedIds.push(id);
          }
        }
      }
    }
  }

  return { declaredLabel, referencedLabels, referencedIds };
}

export function inferDomainAndCapabilities(rawText: string): {
  domain: ProjectDomain;
  detectedCapabilities: string[];
} {
  const lower = rawText.toLowerCase();

  const domainScores: Record<Exclude<ProjectDomain, "unsupported">, number> = {
    ecommerce: 0,
    healthcare: 0,
    education: 0,
    banking_finance: 0,
    booking_reservation: 0,
    general_web: 1,
  };

  const countMatches = (keywords: string[]): number =>
    keywords.reduce(
      (acc, kw) => (lower.includes(kw) ? acc + 1 : acc),
      0
    );

  domainScores.ecommerce +=
    countMatches([
      "e-commerce",
      "ecommerce",
      "online store",
      "online shopping",
      "shopping",
      "electronics store",
      "storefront",
      "cart",
      "checkout",
      "guest checkout",
      "products",
      "buyers",
      "catalog",
      "shipping",
      "order tracking",
      "place an order",
      "complete orders",
      "inventory",
      "refund",
    ]) * 3;

  domainScores.healthcare +=
    countMatches([
      "hospital",
      "clinic",
      "patient",
      "patients",
      "doctor",
      "doctors",
      "medical",
      "symptoms",
      "insurance",
      "consultation",
      "phi",
      "hipaa",
      "diagnosis",
      "prescription",
      "triage",
    ]) * 4;

  domainScores.education +=
    countMatches([
      "course",
      "courses",
      "student",
      "students",
      "instructor",
      "instructors",
      "teacher",
      "assignment",
      "assignments",
      "grade",
      "grades",
      "enroll",
      "curriculum",
      "guardian",
      "minor students",
      "learning",
    ]) * 3;

  domainScores.general_web +=
    countMatches([
      "portal",
      "dashboard",
      "multi-tenant",
      "operations",
      "workflow",
      "approval",
      "saas",
      "web app",
      "website",
      "internal",
      "reporting",
      "role-based",
    ]) * 2;

  domainScores.banking_finance +=
    countMatches([
      "bank",
      "banking",
      "ledger",
      "transfer",
      "wire",
      "kyc",
      "aml",
      "fraud",
      "double-spend",
      "account balance",
      "transaction limit",
      "financial",
    ]) * 3;

  domainScores.booking_reservation +=
    countMatches([
      "reservation",
      "reserve",
      "booking",
      "book",
      "coworking",
      "desk",
      "meeting room",
      "room availability",
      "time slot",
      "time slots",
      "cancellation",
      "waitlist",
    ]) * 3;

  // Detect unsupported purely non-software / hardware-only requests if none of web signals appear
  const nonSoftwareSignals = countMatches([
    "pcb layout",
    "concrete foundation",
    "brick and mortar",
    "embedded firmware only",
  ]);
  if (
    nonSoftwareSignals > 0 &&
    domainScores.ecommerce === 0 &&
    domainScores.healthcare === 0 &&
    domainScores.education === 0 &&
    domainScores.banking_finance === 0 &&
    domainScores.booking_reservation === 0
  ) {
    return { domain: "unsupported", detectedCapabilities: [] };
  }

  let bestDomain: ProjectDomain = "general_web";
  let bestScore = domainScores.general_web;
  const order: Exclude<ProjectDomain, "unsupported">[] = [
    "healthcare",
    "ecommerce",
    "education",
    "banking_finance",
    "booking_reservation",
    "general_web",
  ];
  for (const candidate of order) {
    if (domainScores[candidate] > bestScore) {
      bestScore = domainScores[candidate];
      bestDomain = candidate;
    }
  }

  const capabilities = new Set<string>();
  if (
    /\b(?:pay|payment|card|stripe|billing|checkout|online payment|refund|fee)\b/.test(
      lower
    )
  ) {
    capabilities.add("online_payment");
  }
  if (/\b(?:cart|checkout|shopping bag)\b/.test(lower)) {
    capabilities.add("cart_checkout");
  }
  if (/\b(?:shipping|delivery|courier|parcel|track(?:ing)?|physical)\b/.test(lower)) {
    capabilities.add("physical_shipping");
  }
  if (
    /\b(?:guest checkout|guest access|as\s+(?:a\s+)?guests?|without creating an account|without account|with no account|without login|without logging in|anonymous)\b/.test(
      lower
    )
  ) {
    capabilities.add("guest_access");
  }
  if (
    /\b(?:login|sign in|sign-in|account|password|auth|authenticate|verified account|portal|multi-tenant|role-based)\b/.test(
      lower
    )
  ) {
    capabilities.add("user_authentication");
  }
  if (
    /\b(?:role|role-based|rbac|admin|administrator|analyst|doctor|patient|instructor|teacher|student|guardian|parent|permission|approval)\b/.test(
      lower
    )
  ) {
    capabilities.add("role_based_access");
  }
  if (/\b(?:admin|administrator|admin panel|manage room inventory|backoffice)\b/.test(lower)) {
    capabilities.add("admin_panel");
  }
  if (
    /\b(?:patient|medical|symptom|clinical|hospital|phi|insurance|diagnosis|prescription|health)\b/.test(
      lower
    )
  ) {
    capabilities.add("phi_handling");
  }
  if (
    /\b(?:appointment|booking|book|reserve|reservation|time slot|availability|schedule|meeting room|desk)\b/.test(
      lower
    )
  ) {
    capabilities.add("appointment_booking");
  }
  if (/\b(?:reserve|reservation|meeting room|desk|resource)\b/.test(lower)) {
    capabilities.add("resource_reservation");
  }
  if (/\b(?:enroll|enrollment|course|courses)\b/.test(lower)) {
    capabilities.add("course_enrollment");
  }
  if (/\b(?:assignment|assignments|submit|submission|due date)\b/.test(lower)) {
    capabilities.add("assignment_submission");
  }
  if (/\b(?:grade|grading|rubric|quiz|exam|assessment)\b/.test(lower)) {
    capabilities.add("assessment_grading");
  }
  if (/\b(?:minor|minors|child|underage|guardian|parent)\b/.test(lower)) {
    capabilities.add("minor_users");
  }
  if (
    /\b(?:transfer|wire|banking|bank|transaction|transactions|account balance|deposit|withdraw|double-spend|financial)\b/.test(
      lower
    )
  ) {
    capabilities.add("financial_transactions");
  }
  if (/\b(?:kyc|aml|identity verification)\b/.test(lower)) {
    capabilities.add("kyc_verification");
  }
  if (/\b(?:upload|pdf|attachment|video|file|document)\b/.test(lower)) {
    capabilities.add("file_upload");
  }
  if (/\b(?:video|stream|streaming|media)\b/.test(lower)) {
    capabilities.add("media_streaming");
  }
  if (/\b(?:export|report|reporting|analytics|dashboard)\b/.test(lower)) {
    capabilities.add("reporting_export");
  }
  if (/\b(?:search|filter|browse)\b/.test(lower)) {
    capabilities.add("search_filtering");
  }
  if (/\b(?:audit|compliance|ledger)\b/.test(lower)) {
    capabilities.add("audit_logging");
  }
  if (/\b(?:webhook|insurance|ehr|gateway|external api|third-party)\b/.test(lower)) {
    capabilities.add("external_integration");
  }
  if (/\b(?:api|endpoint|portal|web app|website|dashboard)\b/.test(lower)) {
    capabilities.add("api_access");
  }
  if (/\b(?:notification|reminder|email|sms|confirmation)\b/.test(lower)) {
    capabilities.add("notifications");
  }

  return {
    domain: bestDomain,
    detectedCapabilities: Array.from(capabilities),
  };
}
