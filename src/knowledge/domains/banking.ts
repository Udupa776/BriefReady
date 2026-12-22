import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const BANKING_TEMPLATE: DomainTemplate = {
  domain: "banking_finance",
  displayName: "Banking & Financial Applications",
  description:
    "Financial accounts, fund transfers, ledgers, KYC onboarding, fraud limits, multi-factor authentication, and immutable audit trails.",
  coreCapabilities: [
    "financial_transactions",
    "user_authentication",
    "role_based_access",
  ],
  optionalCapabilities: [
    "kyc_verification",
    "external_integration",
    "reporting_export",
    "notifications",
  ],
  keywords: [
    "bank",
    "banking",
    "finance",
    "financial",
    "ledger",
    "transfer",
    "wallet",
    "kyc",
    "aml",
    "transaction",
    "balance",
    "account",
  ],
  ruleIds: [
    "DR-BF-001",
    "DR-BF-002",
    "DR-BF-003",
    "DR-BF-004",
    "DR-BF-005",
    "DR-BF-006",
    "DR-BF-007",
  ],
};

export const BANKING_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-BF-001",
    version: "1.0.0",
    category: "domain",
    title: "Multi-Factor & Step-Up Authentication for Financial Actions",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["financial_transactions", "user_authentication"],
    triggerConditions: {
      anyKeywords: ["mfa", "2fa", "otp", "transfer", "payout", "beneficiary", "withdraw"],
      anyCapabilities: ["financial_transactions", "user_authentication"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to banking and financial apps performing fund transfers, beneficiary changes, or withdrawals.",
    },
    expectedRequirementOrDecision:
      "Require multi-factor authentication at login and step-up verification for sensitive monetary transfers or credential changes.",
    detectionMethodology:
      "Checks banking requirements for MFA and step-up authorization triggers on sensitive financial operations.",
    findingClassification: "security_gap",
    suggestedSeverity: "critical",
    explanationTemplate:
      "Financial transaction workflows must specify MFA and step-up verification thresholds before executing transfers or beneficiary edits.",
    clarificationQuestion:
      "Which MFA methods are required at sign-in, and which transactions or threshold amounts trigger step-up re-verification?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
    limitations:
      "Identifies missing authentication policy requirements; does not verify cryptographic token flows.",
  },
  {
    ruleId: "DR-BF-002",
    version: "1.0.0",
    category: "domain",
    title: "Idempotent Ledger & Double-Spend Prevention",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["financial_transactions"],
    triggerConditions: {
      anyKeywords: ["ledger", "transfer", "debit", "credit", "idempotent", "balance", "double"],
      anyCapabilities: ["financial_transactions"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["financial_transactions"],
      conditionDescription:
        "Applies when monetary balances are debited, credited, or transferred.",
    },
    expectedRequirementOrDecision:
      "Define atomic balance updates, idempotency keys for retries, overdraft rules, and reversal/compensating-entry semantics.",
    detectionMethodology:
      "Inspects transaction requirements for duplicate-submission protection, negative-balance rules, and ledger consistency.",
    findingClassification: "domain_gap",
    suggestedSeverity: "critical",
    explanationTemplate:
      "Financial transaction requirements lack explicit idempotency, retry deduplication, and overdraft/insufficient-funds behaviour.",
    clarificationQuestion:
      "How are duplicate transfer requests prevented on network retries, and are negative balances/overdrafts strictly prohibited?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Flags missing functional ledger invariants; does not verify database isolation levels.",
  },
  {
    ruleId: "DR-BF-003",
    version: "1.0.0",
    category: "domain",
    title: "Transaction Limits & Fraud Threshold Controls",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["financial_transactions"],
    triggerConditions: {
      anyKeywords: ["limit", "daily", "threshold", "fraud", "velocity", "cap", "hold"],
      anyCapabilities: ["financial_transactions"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["financial_transactions"],
      conditionDescription:
        "Applies when users initiate monetary transfers or payments.",
    },
    expectedRequirementOrDecision:
      "Specify per-transaction and daily/monthly transfer limits, velocity caps, and manual review/hold states for flagged activity.",
    detectionMethodology:
      "Checks monetary requirements for quantified transfer caps and suspicious-activity hold rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Financial transfer workflows omit per-transaction/daily limits and rules for holding or reviewing anomalous transactions.",
    clarificationQuestion:
      "What per-transaction and daily transfer limits apply, and what happens when a transaction triggers a fraud/velocity hold?",
    reference: PUBLIC_REFERENCES.ISO_31000_RISK_ASSESSMENT,
    limitations:
      "Identifies missing operational limit decisions; does not design fraud ML models.",
  },
  {
    ruleId: "DR-BF-004",
    version: "1.0.0",
    category: "domain",
    title: "KYC / Identity Verification Onboarding Rules",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["kyc_verification"],
    triggerConditions: {
      anyKeywords: ["kyc", "aml", "identity", "verification", "onboarding", "passport"],
      anyCapabilities: ["kyc_verification"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["kyc_verification"],
      conditionDescription:
        "Applies when customer identity verification (KYC/AML) gates account activation or transaction tiers.",
    },
    expectedRequirementOrDecision:
      "Define verification tiers, required identity artifacts, unverified-account restrictions, and rejection/appeal workflows.",
    detectionMethodology:
      "Checks KYC-enabled requirements for account state restrictions prior to verification and failure handling.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "KYC onboarding is indicated without specifying what unverified users can/cannot do or how failed verifications are handled.",
    clarificationQuestion:
      "Which actions are blocked before KYC completion, and what happens if identity verification fails or remains pending?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Conditional on kyc_verification capability; does not verify jurisdictional AML regulations.",
  },
  {
    ruleId: "DR-BF-005",
    version: "1.0.0",
    category: "domain",
    title: "Immutable Financial Audit Logging",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["financial_transactions"],
    triggerConditions: {
      anyKeywords: ["audit", "log", "ledger", "statement", "immutable", "history"],
      anyCapabilities: ["financial_transactions"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to all banking and financial platforms recording account or ledger state changes.",
    },
    expectedRequirementOrDecision:
      "Require append-only audit logs capturing actor, timestamp, before/after state, and correlation IDs for all financial and permission events.",
    detectionMethodology:
      "Checks financial requirements for immutable audit logging and retention expectations.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Banking workflows must define immutable audit trails for transfers, balance adjustments, and administrative overrides.",
    clarificationQuestion:
      "Which financial and administrative events must be immutably logged, and for how long must audit records be retained?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations:
      "Checks requirement coverage only; does not validate storage append-only enforcement.",
  },
  {
    ruleId: "DR-BF-006",
    version: "1.0.0",
    category: "domain",
    title: "Currency Precision, Rounding & Settlement Rules",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["financial_transactions"],
    triggerConditions: {
      anyKeywords: ["currency", "rounding", "decimal", "fx", "exchange", "settlement"],
      anyCapabilities: ["financial_transactions"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["financial_transactions"],
      conditionDescription:
        "Applies when financial balances, fees, or multi-currency amounts are computed.",
    },
    expectedRequirementOrDecision:
      "Specify supported currencies, minor-unit precision, rounding mode, fee calculation, and settlement cutoffs.",
    detectionMethodology:
      "Checks financial computation requirements for precision, rounding, and settlement timing definitions.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Financial calculations lack explicit currency precision, rounding rules, and settlement timing specifications.",
    clarificationQuestion:
      "Which currencies are supported, what decimal/rounding rule applies to fees/conversions, and what are settlement timelines?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Detects missing specification details; does not verify numeric types in implementation code.",
  },
  {
    ruleId: "DR-BF-007",
    version: "1.0.0",
    category: "domain",
    title: "Financial Idle Session Timeout & Token Revocation",
    applicableDomains: ["banking_finance"],
    isGlobal: false,
    applicableCapabilities: ["user_authentication"],
    triggerConditions: {
      anyKeywords: ["session", "timeout", "idle", "logout", "token", "expire"],
      anyCapabilities: ["user_authentication"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to authenticated financial applications handling account access.",
    },
    expectedRequirementOrDecision:
      "Define short idle session timeout (e.g., minutes), absolute session lifetime, and immediate revocation upon password reset or suspicious activity.",
    detectionMethodology:
      "Checks financial auth requirements for quantified session idle/absolute timeout values.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Banking portal requirements lack quantified idle session timeout and forced-logout/revocation boundaries.",
    clarificationQuestion:
      "After how many minutes of inactivity should authenticated sessions expire, and what events force global session revocation?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_SESSION_MANAGEMENT,
    limitations:
      "Flags missing session timeout specifications; does not verify cookie/JWT implementation.",
  },
];
