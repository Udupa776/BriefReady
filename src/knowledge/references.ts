import type { EngineeringReference } from "../types/findings";

/**
 * Verified public engineering reference principles used to ground knowledge rules.
 *
 * Integrity note: Entries use paraphrased engineering principles from established
 * public bodies of knowledge without fabricated section/clause identifiers and
 * without claiming formal standards certification or compliance.
 */
export const PUBLIC_REFERENCES = {
  ISO_29148_UNAMBIGUOUS: {
    source: "ISO/IEC/IEEE 29148 (Paraphrased Principle)",
    topic: "Unambiguous Requirements",
    summary:
      "Each requirement should be stated clearly so that all stakeholders interpret it consistently without vague qualifiers or subjective terms.",
  },
  ISO_29148_VERIFIABLE: {
    source: "ISO/IEC/IEEE 29148 (Paraphrased Principle)",
    topic: "Verifiable & Measurable Criteria",
    summary:
      "Requirements should include concrete, measurable acceptance criteria and units so completion can be verified through inspection, analysis, or testing.",
  },
  ISO_29148_COMPLETE_CONSISTENT: {
    source: "ISO/IEC/IEEE 29148 (Paraphrased Principle)",
    topic: "Completeness & Consistency",
    summary:
      "Requirement sets should specify actors, actions, preconditions, and boundaries without internal contradictions across constraints or policies.",
  },
  ISO_29148_TRACEABLE: {
    source: "ISO/IEC/IEEE 29148 (Paraphrased Principle)",
    topic: "Traceability & Explicit Origin",
    summary:
      "Requirements should trace back to authoritative stakeholder sources and distinguish confirmed needs from inferred assumptions.",
  },
  ISO_29148_SINGULAR_BOUNDED: {
    source: "ISO/IEC/IEEE 29148 (Paraphrased Principle)",
    topic: "Singular & Bounded Statements",
    summary:
      "Each requirement should express a single cohesive capability or constraint with explicit operational bounds rather than bundling unrelated concerns.",
  },
  NASA_SE_VALIDATION_COMPLETENESS: {
    source: "NASA Systems Engineering / Requirements Validation Principles",
    topic: "Boundary, Failure & Interface Completeness",
    summary:
      "Requirements validation checklists examine whether preconditions, failure modes, off-nominal behaviour, and external interfaces are explicitly defined.",
  },
  NASA_SE_TESTABILITY_CLARITY: {
    source: "NASA Systems Engineering / Requirements Validation Principles",
    topic: "Operational Testability & Quantification",
    summary:
      "Performance, timing, capacity, and quality expectations should include quantified thresholds, operating conditions, and observable outcomes.",
  },
  NASA_SE_DEPENDENCY_CONSISTENCY: {
    source: "NASA Systems Engineering / Requirements Validation Principles",
    topic: "Allocation, Dependencies & Assumption Check",
    summary:
      "Requirement dependencies and underlying assumptions should be explicit, acyclic, and consistent with system operational states.",
  },
  OWASP_ASVS_AUTHENTICATION: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Authentication & Credential Management",
    summary:
      "Systems with protected user accounts should specify authentication mechanisms, credential strength/recovery rules, and multi-factor boundaries where risk warrants.",
  },
  OWASP_ASVS_ACCESS_CONTROL: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Authorization & Privilege Separation",
    summary:
      "Requirements should define role-based or attribute-based access rules, least-privilege boundaries, and administrative privilege separation.",
  },
  OWASP_ASVS_SESSION_MANAGEMENT: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Session Lifecycle & Expiry",
    summary:
      "Authenticated systems should define session lifetime, idle timeout, logout invalidation, and token revocation behaviour.",
  },
  OWASP_ASVS_VALIDATION_UPLOADS: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Input Validation & File Upload Controls",
    summary:
      "User inputs and uploaded files should have explicit requirements for format allowlists, size limits, sanitization, and safe storage.",
  },
  OWASP_ASVS_DATA_PRIVACY: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Sensitive Data Protection & Privacy",
    summary:
      "Requirements handling PII, health, or financial records should specify data classification, encryption in transit/at rest, consent, and retention/deletion rules.",
  },
  OWASP_ASVS_API_LOGGING: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "API Abuse Protection, Audit Logging & Secrets",
    summary:
      "Exposed APIs and webhooks should specify rate limiting, signature verification, secret handling, and tamper-evident audit logging requirements.",
  },
  OWASP_ASVS_PAYMENT_BOUNDARY: {
    source: "OWASP ASVS (Paraphrased Security Requirement Category)",
    topic: "Payment Processing Boundary",
    summary:
      "Applications accepting online payments should define tokenized payment gateway boundaries so raw cardholder data is not handled unnecessarily.",
  },
  ISO_31000_RISK_ASSESSMENT: {
    source: "ISO 31000 Risk Management (Paraphrased Principle)",
    topic: "Likelihood-Impact Heuristic Risk Identification",
    summary:
      "Early risk assessment evaluates identified uncertainties by estimating likelihood and consequence severity to prioritize mitigation before commitments are made.",
  },
  DOMAIN_ENGINEERING_PRACTICE: {
    source: "Software Requirement Engineering Domain Models (Paraphrased)",
    topic: "Conditional Domain Decision Coverage",
    summary:
      "Domain-specific requirements engineering checks conditional operational decisions (such as fulfillment, scheduling, or ledger integrity) only when relevant capabilities apply.",
  },
} as const satisfies Record<string, EngineeringReference>;

export type PublicReferenceKey = keyof typeof PUBLIC_REFERENCES;
