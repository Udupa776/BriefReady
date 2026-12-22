import type { ExplainabilityPayload } from "../types/findings";
import type {
  ApplicabilityOutcome,
  KnowledgeRule,
  RuleEvaluationResult,
} from "../types/knowledge";
import type { RequirementItem, RIRDocument } from "../types/rir";
import { normalizeCapabilities } from "./capabilities";
import { PUBLIC_REFERENCES } from "./references";

const SECURITY_LIMITATION_NOTE =
  "Flags missing or underspecified security requirements in the specification; does NOT scan code or detect vulnerabilities in unbuilt software.";

export const SECURITY_RULES: KnowledgeRule[] = [
  {
    ruleId: "SR-001",
    version: "1.0.0",
    category: "security",
    title: "Authentication Mechanism & Protected Boundary",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["user_authentication", "role_based_access", "admin_panel"],
    triggerConditions: {
      anyKeywords: ["login", "sign in", "account", "auth", "member", "admin", "doctor", "student"],
      anyCapabilities: ["user_authentication", "role_based_access", "admin_panel"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["user_authentication"],
      conditionDescription:
        "Applies when users, practitioners, or administrators authenticate to access protected data or actions.",
    },
    expectedRequirementOrDecision:
      "Specify supported authentication mechanisms (password, OAuth/SSO, MFA) and which endpoints/views require authentication.",
    detectionMethodology:
      "Checks whether authentication-bearing workflows specify concrete authentication mechanisms and protected route boundaries.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "System includes authenticated or role-restricted actors without specifying concrete authentication methods and protection boundaries.",
    clarificationQuestion:
      "Which authentication method(s) (email/password, SSO, MFA) are required, and which actions require sign-in?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-002",
    version: "1.0.0",
    category: "security",
    title: "Authorization & Role-Based Access Control (RBAC)",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["role_based_access", "admin_panel"],
    triggerConditions: {
      anyKeywords: ["role", "admin", "rbac", "permission", "doctor", "patient", "instructor", "student", "analyst"],
      anyCapabilities: ["role_based_access", "admin_panel"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["role_based_access"],
      conditionDescription:
        "Applies when multiple user roles or privileged administrative operations exist.",
    },
    expectedRequirementOrDecision:
      "Define explicit per-role permissions, ownership checks (users access only their own records), and default-deny access rules.",
    detectionMethodology:
      "Checks multi-role or admin workflows for explicit permission boundaries and ownership/tenant isolation rules.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Multiple roles or privileged actions are specified without an explicit authorization matrix and record-ownership rule.",
    clarificationQuestion:
      "Which resources and actions are restricted per role, and how is cross-user/cross-tenant access prevented?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-003",
    version: "1.0.0",
    category: "security",
    title: "Sensitive Data Classification & Encryption Controls",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["phi_handling", "financial_transactions", "online_payment"],
    triggerConditions: {
      anyKeywords: [
        "patient",
        "symptom",
        "medical",
        "insurance",
        "card",
        "payment",
        "bank",
        "password",
        "ssn",
        "phi",
        "pii",
        "phone",
      ],
      anyCapabilities: ["phi_handling", "financial_transactions", "online_payment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when requirements collect or process PII, health records, credentials, or financial/payment data.",
    },
    expectedRequirementOrDecision:
      "Classify sensitive fields and require transport encryption (TLS) and encryption at rest or tokenization for sensitive records.",
    detectionMethodology:
      "Checks requirements referencing PII/PHI/financial data for explicit encryption-in-transit, encryption-at-rest, or protection rules.",
    findingClassification: "security_gap",
    suggestedSeverity: "critical",
    explanationTemplate:
      "Sensitive user, medical, or payment data is handled without explicit transport/storage protection requirements.",
    clarificationQuestion:
      "Which fields are classified as sensitive/PII/PHI, and what encryption or tokenization requirements apply at rest and in transit?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-004",
    version: "1.0.0",
    category: "security",
    title: "Password, Credential & Brute-Force Protection Policy",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["user_authentication"],
    triggerConditions: {
      anyKeywords: ["password", "credential", "login", "sign in", "signup"],
      anyCapabilities: ["user_authentication"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["user_authentication"],
      excludedCapabilities: ["sso_only", "passwordless_only"],
      conditionDescription:
        "Applies when password-based authentication is used (not applicable for SSO-only systems).",
    },
    expectedRequirementOrDecision:
      "Specify minimum password complexity/length, secure hashing expectation, lockout/throttling after failed attempts, and reset token expiry.",
    detectionMethodology:
      "Checks password-authenticated workflows for credential strength, brute-force throttling, and reset policy specifications.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Password-based login is indicated without specifying credential strength, failed-attempt throttling, or password reset rules.",
    clarificationQuestion:
      "What password policy, brute-force lockout threshold, and password-reset token expiry apply?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-005",
    version: "1.0.0",
    category: "security",
    title: "Session Lifecycle, Timeout & Revocation",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["user_authentication"],
    triggerConditions: {
      anyKeywords: ["session", "login", "sign in", "logout", "token", "authenticated"],
      anyCapabilities: ["user_authentication"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["user_authentication"],
      conditionDescription:
        "Applies when users maintain authenticated sessions.",
    },
    expectedRequirementOrDecision:
      "Define session idle timeout, absolute expiration, explicit logout invalidation, and token revocation on role/password changes.",
    detectionMethodology:
      "Checks authenticated workflows for explicit session timeout and invalidation rules.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Authenticated sessions are required without specifying session duration, idle timeout, or logout revocation behaviour.",
    clarificationQuestion:
      "What idle and maximum session lifetimes apply, and how are sessions invalidated on logout or password change?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_SESSION_MANAGEMENT,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-006",
    version: "1.0.0",
    category: "security",
    title: "Input Validation, Size Bounds & Output Encoding",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: ["form", "input", "enter", "search", "submit", "comment", "notes", "portal", "api"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to interactive web/API applications accepting untrusted user-supplied text or parameters.",
    },
    expectedRequirementOrDecision:
      "Require server-side schema validation, payload size bounds, and safe output encoding against injection/XSS.",
    detectionMethodology:
      "Checks user-input requirements for explicit server-side validation, length bounds, or sanitization criteria.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "User-supplied input flows lack explicit server-side validation, length limits, and sanitization requirements.",
    clarificationQuestion:
      "What server-side input validation limits and allowed character/format rules apply to user-submitted fields?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_VALIDATION_UPLOADS,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-007",
    version: "1.0.0",
    category: "security",
    title: "File Upload Type, Size & Storage Isolation",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["file_upload"],
    triggerConditions: {
      anyKeywords: ["upload", "file", "pdf", "attachment", "document", "image", "video"],
      anyCapabilities: ["file_upload"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["file_upload"],
      excludedCapabilities: ["no_file_upload"],
      conditionDescription:
        "Applies ONLY when file upload capability is present.",
    },
    expectedRequirementOrDecision:
      "Specify allowed file extensions/MIME types, maximum file size, malware/content inspection expectations, and non-public/signed download access.",
    detectionMethodology:
      "Checks file-upload requirements for MIME allowlists, size limits, and download authorization.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "File upload capability lacks allowed MIME/extension rules, max file size caps, and access-controlled storage requirements.",
    clarificationQuestion:
      "Which file formats and maximum upload sizes are allowed, and how is access to uploaded files authorized?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_VALIDATION_UPLOADS,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-008",
    version: "1.0.0",
    category: "security",
    title: "API Rate Limiting & Abuse Protection",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["user_authentication", "online_payment", "appointment_booking", "search_filtering"],
    triggerConditions: {
      anyKeywords: ["api", "endpoint", "portal", "login", "checkout", "booking", "search"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to network-exposed portals and APIs vulnerable to automated abuse or scraping.",
    },
    expectedRequirementOrDecision:
      "Define request rate limits per IP/user/tenant and graceful 429 throttling behaviour on sensitive endpoints.",
    detectionMethodology:
      "Checks API/portal requirements for explicit rate limiting or abuse throttling criteria.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Exposed endpoints and portals lack explicit rate-limiting or automated abuse throttling requirements.",
    clarificationQuestion:
      "What request rate limits should protect authentication, search, and transaction endpoints?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-009",
    version: "1.0.0",
    category: "security",
    title: "Payment Tokenization & PCI Scope Boundary",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["online_payment"],
    triggerConditions: {
      anyKeywords: ["pay", "payment", "card", "credit card", "checkout", "stripe"],
      anyCapabilities: ["online_payment"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["online_payment"],
      excludedCapabilities: ["offline_payment_only"],
      conditionDescription:
        "Applies ONLY when online card or digital payments are accepted.",
    },
    expectedRequirementOrDecision:
      "Require hosted checkout or tokenized payment processor integration so raw card PAN/CVV numbers never touch application servers.",
    detectionMethodology:
      "Checks online payment requirements for explicit gateway tokenization boundaries and non-storage of raw card numbers.",
    findingClassification: "security_gap",
    suggestedSeverity: "critical",
    explanationTemplate:
      "Online card payment is requested without explicitly specifying payment gateway tokenization so raw cardholder data is never stored.",
    clarificationQuestion:
      "Will card details be handled strictly via hosted/tokenized payment provider fields rather than application servers?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_PAYMENT_BOUNDARY,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-010",
    version: "1.0.0",
    category: "security",
    title: "Privacy Notice, Consent & PII Minimization",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["phi_handling", "minor_users", "user_authentication"],
    triggerConditions: {
      anyKeywords: ["name", "phone", "email", "address", "insurance", "symptom", "minor", "child", "patient"],
      anyCapabilities: ["phi_handling", "minor_users"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when collecting personal contact, identity, health, or minor user information.",
    },
    expectedRequirementOrDecision:
      "Define user privacy consent capture, data minimization (collect only necessary fields), and external-processing notice.",
    detectionMethodology:
      "Checks PII-collecting requirements for consent capture and data-minimization specifications.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Personal or sensitive data is collected without explicit user consent capture or data-minimization requirements.",
    clarificationQuestion:
      "What user privacy consent must be recorded before collecting personal details, and are all requested fields strictly necessary?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-011",
    version: "1.0.0",
    category: "security",
    title: "Data Retention, Deletion & User Export Policy",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["phi_handling", "financial_transactions", "user_authentication", "reporting_export"],
    triggerConditions: {
      anyKeywords: ["delete", "retention", "archive", "export", "history", "account", "patient", "record"],
      anyCapabilities: ["phi_handling", "financial_transactions", "user_authentication"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when persistent user, booking, transaction, or healthcare records are stored.",
    },
    expectedRequirementOrDecision:
      "Specify record retention periods, account/data deletion vs anonymization rules, and legal/audit retention exceptions.",
    detectionMethodology:
      "Checks data-storing requirements for explicit retention durations and deletion/anonymization workflows.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Persistent records lack defined retention durations and account deletion/anonymization behaviour.",
    clarificationQuestion:
      "How long must user and project records be retained, and how are deletion requests handled?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-012",
    version: "1.0.0",
    category: "security",
    title: "Security & Administrative Audit Logging",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["role_based_access", "admin_panel", "phi_handling", "financial_transactions"],
    triggerConditions: {
      anyKeywords: ["admin", "audit", "role", "permission", "approve", "grade", "consultation", "transfer"],
      anyCapabilities: ["role_based_access", "admin_panel", "phi_handling", "financial_transactions"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to privileged, approval-workflow, financial, or regulated applications.",
    },
    expectedRequirementOrDecision:
      "Require tamper-evident audit logging of authentication events, privilege changes, data exports, and sensitive record updates without logging secrets/PII.",
    detectionMethodology:
      "Checks privileged/sensitive workflows for explicit audit-event logging and secret-exclusion requirements.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Privileged or sensitive workflows lack requirements specifying which security events are audit-logged and how secrets/PII are excluded from logs.",
    clarificationQuestion:
      "Which sensitive actions require audit logging, and how are logs protected from tampering and secret leakage?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-013",
    version: "1.0.0",
    category: "security",
    title: "Administrative Privilege Separation & Safeguards",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["admin_panel"],
    triggerConditions: {
      anyKeywords: ["admin", "administrator", "manage room", "moderation", "superadmin"],
      anyCapabilities: ["admin_panel"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["admin_panel"],
      conditionDescription:
        "Applies ONLY when administrative panels or privileged admin management actions are specified.",
    },
    expectedRequirementOrDecision:
      "Separate administrative privileges from standard user roles, require MFA/re-auth for destructive admin actions, and restrict admin routes.",
    detectionMethodology:
      "Checks admin-enabled requirements for privilege separation, MFA expectations, and destructive-action confirmation.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Administrative capabilities are requested without specifying privilege separation, step-up auth, or destructive-action safeguards.",
    clarificationQuestion:
      "How are admin accounts provisioned and protected (e.g., mandatory MFA, confirmation on destructive changes)?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-014",
    version: "1.0.0",
    category: "security",
    title: "Webhook & External Callback Signature Verification",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["online_payment", "external_integration"],
    triggerConditions: {
      anyKeywords: ["webhook", "callback", "payment", "stripe", "external", "notification"],
      anyCapabilities: ["online_payment", "external_integration"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["online_payment"],
      conditionDescription:
        "Applies when asynchronous payment or third-party webhooks notify the application of state transitions.",
    },
    expectedRequirementOrDecision:
      "Require cryptographic signature verification (e.g., HMAC), timestamp/replay protection, and idempotent processing for incoming webhooks.",
    detectionMethodology:
      "Checks payment/integration workflows for webhook authenticity and replay-protection requirements.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "External/payment state callbacks lack requirements for cryptographic signature verification and replay protection.",
    clarificationQuestion:
      "If asynchronous payment or partner webhooks are used, how are signatures verified and duplicate deliveries deduplicated?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations: SECURITY_LIMITATION_NOTE,
  },
  {
    ruleId: "SR-015",
    version: "1.0.0",
    category: "security",
    title: "Secret Management & Client-Side Key Isolation",
    applicableDomains: [],
    isGlobal: true,
    applicableCapabilities: ["online_payment", "external_integration", "user_authentication"],
    triggerConditions: {
      anyKeywords: ["api key", "secret", "token", "gateway", "integration", "oauth", "payment"],
      anyCapabilities: ["online_payment", "external_integration"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when the application integrates with external APIs, payment gateways, or token signing.",
    },
    expectedRequirementOrDecision:
      "Require that API secrets, signing keys, and service credentials remain strictly server-side in environment/secret stores and never ship to browser clients.",
    detectionMethodology:
      "Checks integration/auth requirements for server-side secret isolation and rotation expectations.",
    findingClassification: "security_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "External service or token workflows do not explicitly require server-side secret isolation and key rotation rules.",
    clarificationQuestion:
      "Which integration credentials must stay strictly server-side, and how are keys rotated if compromised?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations: SECURITY_LIMITATION_NOTE,
  },
];

function collectRirCorpus(rir: RIRDocument): string {
  const parts = [
    rir.originalRequestText,
    rir.summary,
    ...rir.requirements.map(
      (r) =>
        `${r.title} ${r.description} ${r.acceptanceCriteria.join(" ")} ${r.preconditions.join(" ")} ${r.constraints.map((c) => c.rawText).join(" ")}`
    ),
  ];
  return parts.join(" ").toLowerCase();
}

function findTriggeringRequirementIds(
  rule: KnowledgeRule,
  reqs: RequirementItem[]
): string[] {
  const keywords = rule.triggerConditions.anyKeywords ?? [];
  if (keywords.length === 0) return [];
  const matched: string[] = [];
  for (const r of reqs) {
    if (r.status === "missing") continue;
    const text = `${r.title} ${r.description} ${r.sourceQuote ?? ""}`;
    const hits = keywords.some((kw) =>
      new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        text
      )
    );
    if (hits) {
      matched.push(r.id);
    }
  }
  return matched;
}

function tailorSecurityCopy(
  rule: KnowledgeRule,
  rir: RIRDocument
): { explanation: string; clarificationQuestion: string } {
  const caps = normalizeCapabilities(rir.detectedCapabilities);
  const isHealthcare =
    rir.domain === "healthcare" || caps.has("phi_handling");
  const isFinancial =
    rir.domain === "banking_finance" ||
    caps.has("financial_transactions") ||
    caps.has("online_payment");
  const isBooking =
    rir.domain === "booking_reservation" || caps.has("appointment_booking");
  const isEducation = rir.domain === "education";

  if (rule.ruleId === "SR-011") {
    const noun = isHealthcare
      ? "patient, clinical, and account"
      : isFinancial
        ? "account, payment, and transaction"
        : isBooking
          ? "booking, reservation, and account"
          : isEducation
            ? "student, submission, and grade"
            : "user and business";
    return {
      explanation: `Persistent ${noun} records lack defined retention durations and account deletion/anonymization behaviour.`,
      clarificationQuestion: `How long must ${noun} records be retained, and how are deletion or export requests handled?`,
    };
  }

  if (rule.ruleId === "SR-012") {
    const noun = isHealthcare
      ? "clinical record access, appointment approvals, and role changes"
      : isFinancial
        ? "transfers, refunds, privilege changes, and exports"
        : isBooking
          ? "reservation overrides, cancellations, and admin room changes"
          : isEducation
            ? "grade updates, enrollment changes, and admin actions"
            : "authentication events, privilege changes, and data exports";
    return {
      explanation: `Privileged workflows lack requirements specifying audit logging for ${noun} and secret/PII exclusion from logs.`,
      clarificationQuestion: `Which sensitive actions (${noun}) require tamper-evident audit logging, and how are logs protected from secret/PII leakage?`,
    };
  }

  if (rule.ruleId === "SR-003") {
    const noun = isHealthcare
      ? "medical/patient (PHI)"
      : isFinancial
        ? "payment/financial"
        : isEducation
          ? "student/minor personal"
          : "sensitive personal";
    return {
      explanation: `Requirements handle ${noun} data without explicit encryption-in-transit (TLS) and at-rest protection rules.`,
      clarificationQuestion: `Which ${noun} fields are classified as sensitive, and what encryption or tokenization rules apply at rest and in transit?`,
    };
  }

  return {
    explanation: rule.explanationTemplate,
    clarificationQuestion: rule.clarificationQuestion,
  };
}

function checkSecuritySatisfaction(
  rule: KnowledgeRule,
  corpus: string,
  reqs: RequirementItem[]
): {
  satisfied: boolean;
  relatedReqIds: string[];
} {
  const hasAny = (re: RegExp) => re.test(corpus);
  const matchingReqIds = findTriggeringRequirementIds(rule, reqs);

  switch (rule.ruleId) {
    case "SR-001":
      return {
        satisfied:
          hasAny(/\b(oauth|sso|mfa|2fa|password|email and password|jwt|session)\b/) &&
          hasAny(/\b(require|must authenticate|sign in|login|protected)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-002":
      return {
        satisfied:
          hasAny(/\b(rbac|role-based|permission|only view|isolated|least privilege|own records|authorized)\b/) &&
          hasAny(/\b(deny|restrict|cannot|only|role)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-003":
      return {
        satisfied: hasAny(/\b(tls|https|encrypt|encryption at rest|aes|tokenized|hashed|bcrypt|argon2)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-004":
      return {
        satisfied: hasAny(/\b(password policy|min(?:imum)? \d+ char|lockout|brute-force|bcrypt|argon2|reset token)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-005":
      return {
        satisfied: hasAny(/\b(session timeout|idle timeout|expire|revocation|logout invalidat)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-006":
      return {
        satisfied: hasAny(/\b(input validation|sanitiz|schema validation|zod|max length|xss|escape)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-007":
      return {
        satisfied: hasAny(/\b(mime|allowed file|file size|max(?:imum)? \d+\s*(?:mb|kb)|virus|malware|signed url)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-008":
      return {
        satisfied: hasAny(/\b(rate limit|throttl|429|requests per minute|abuse protection)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-009":
      return {
        satisfied: hasAny(/\b(pci|tokeniz|hosted checkout|never store card|stripe elements)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-010":
      return {
        satisfied: hasAny(/\b(privacy consent|consent banner|data minimization|gdpr|hipaa consent)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-011":
      return {
        satisfied: hasAny(/\b(retention|delete account|anonymiz|purge|retain(?:ed)? for)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-012":
      return {
        satisfied: hasAny(/\b(audit log|audit trail|immutable log|security log)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-013":
      return {
        satisfied: hasAny(/\b(admin mfa|privilege separation|admin audit|confirm destructive)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-014":
      return {
        satisfied: hasAny(/\b(webhook signature|hmac|replay protection|verify signature)\b/),
        relatedReqIds: matchingReqIds,
      };
    case "SR-015":
      return {
        satisfied: hasAny(/\b(secret management|server-side secret|never expose key|key rotation|env)\b/),
        relatedReqIds: matchingReqIds,
      };
    default:
      return { satisfied: false, relatedReqIds: [] };
  }
}

function determineSecurityRuleApplicability(
  rule: KnowledgeRule,
  rir: RIRDocument,
  corpus: string
): { outcome: ApplicabilityOutcome; reason: string } {
  const caps = normalizeCapabilities(rir.detectedCapabilities);

  if (rir.domain === "unsupported" && caps.size === 0) {
    return {
      outcome: "not_applicable",
      reason:
        "Unsupported domain without recognized software security capabilities; avoiding false-positive security findings.",
    };
  }

  for (const excluded of rule.applicabilityConditions.excludedCapabilities ?? []) {
    if (caps.has(excluded.toLowerCase())) {
      return {
        outcome: "not_applicable",
        reason: `Excluded capability '${excluded}' is active.`,
      };
    }
  }

  const required = rule.applicabilityConditions.requiredCapabilities ?? [];
  if (required.length > 0) {
    const allCapsPresent = required.every((c) => caps.has(c.toLowerCase()));
    if (allCapsPresent) {
      return {
        outcome: "applicable",
        reason: `Required capability [${required.join(", ")}] detected in RIR.`,
      };
    }
    const keywords = rule.triggerConditions.anyKeywords ?? [];
    const keywordMatch = keywords.some((kw) =>
      new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        corpus
      )
    );
    if (keywordMatch) {
      // Special check: if file_upload is not in caps but pdf/video is mentioned, it's applicable
      return {
        outcome: "applicable",
        reason: `Security rule keyword trigger matched in request/requirements.`,
      };
    }
    return {
      outcome: "not_applicable",
      reason: `Required capability [${required.join(", ")}] is absent.`,
    };
  }

  const anyCaps = rule.triggerConditions.anyCapabilities ?? [];
  if (anyCaps.some((c) => caps.has(c.toLowerCase()))) {
    return {
      outcome: "applicable",
      reason: `Capability in [${anyCaps.join(", ")}] is active.`,
    };
  }

  const keywords = rule.triggerConditions.anyKeywords ?? [];
  if (
    keywords.some((kw) =>
      new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        corpus
      )
    )
  ) {
    return {
      outcome: "applicable",
      reason: "Triggered by domain/input characteristics in RIR.",
    };
  }

  return {
    outcome: "not_applicable",
    reason: "Trigger conditions for this security rule were not observed.",
  };
}

export function evaluateSecurityRules(rir: RIRDocument): {
  findings: ExplainabilityPayload[];
  ruleResults: RuleEvaluationResult[];
} {
  const corpus = collectRirCorpus(rir);
  const findings: ExplainabilityPayload[] = [];
  const ruleResults: RuleEvaluationResult[] = [];
  let findingCounter = 1;

  for (const rule of SECURITY_RULES) {
    const { outcome, reason } = determineSecurityRuleApplicability(
      rule,
      rir,
      corpus
    );

    if (outcome !== "applicable") {
      ruleResults.push({
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        title: rule.title,
        applicability: outcome,
        applicabilityReason: reason,
        passed: true,
        matchedRequirementIds: [],
      });
      continue;
    }

    const { satisfied, relatedReqIds } = checkSecuritySatisfaction(
      rule,
      corpus,
      rir.requirements
    );

    if (satisfied) {
      ruleResults.push({
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        title: rule.title,
        applicability: "applicable",
        applicabilityReason: reason,
        passed: true,
        matchedRequirementIds: relatedReqIds,
      });
    } else {
      const findingId = `FND-SR-${String(findingCounter++).padStart(3, "0")}`;
      const tailored = tailorSecurityCopy(rule, rir);
      const evidenceReqs = rir.requirements
        .filter((r) => relatedReqIds.includes(r.id) && r.sourceQuote)
        .slice(0, 3)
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
        title: `Missing Security Requirement: ${rule.title}`,
        affectedRequirementIds: relatedReqIds,
        sourceEvidence: evidenceReqs,
        triggeredRuleIds: [rule.ruleId],
        references: [rule.reference],
        detectionMethodology: rule.detectionMethodology,
        structuredEvidence: {
          ruleId: rule.ruleId,
          ruleVersion: rule.version,
          applicabilityReason: reason,
          scope: relatedReqIds.length === 0 ? "project_level_gap" : "requirement_linked",
          expectedRequirementOrDecision: rule.expectedRequirementOrDecision,
        },
        explanation: tailored.explanation,
        potentialImpact:
          "Unclear security boundaries can lead to inconsistent access checks, exposed sensitive data, or costly late-stage architecture changes.",
        verificationStatus: "verified_deterministic",
        suggestedResolution: rule.expectedRequirementOrDecision,
        clarificationQuestion: tailored.clarificationQuestion,
        limitations: rule.limitations,
      });

      ruleResults.push({
        ruleId: rule.ruleId,
        ruleVersion: rule.version,
        title: rule.title,
        applicability: "applicable",
        applicabilityReason: reason,
        passed: false,
        matchedRequirementIds: relatedReqIds,
        missingDecisionTitle: rule.title,
        findingId,
      });
    }
  }

  return { findings, ruleResults };
}
