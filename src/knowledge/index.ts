export { PUBLIC_REFERENCES, type PublicReferenceKey } from "./references";

export {
  DOMAIN_TEMPLATES,
  DOMAIN_RULES,
  ECOMMERCE_TEMPLATE,
  ECOMMERCE_RULES,
  HEALTHCARE_TEMPLATE,
  HEALTHCARE_RULES,
  EDUCATION_TEMPLATE,
  EDUCATION_RULES,
  BANKING_TEMPLATE,
  BANKING_RULES,
  BOOKING_TEMPLATE,
  BOOKING_RULES,
  GENERAL_WEB_TEMPLATE,
  GENERAL_WEB_RULES,
} from "./domains";

export {
  QUALITY_RULES,
  VAGUE_PERFORMANCE_TERMS,
  VAGUE_SECURITY_TERMS,
  VAGUE_USABILITY_TERMS,
  VAGUE_RELIABILITY_TERMS,
  VAGUE_FLEXIBILITY_TERMS,
  AMBIGUOUS_SCOPE_TERMS,
  evaluateQualityRules,
} from "./qualityRules";

export { SECURITY_RULES, evaluateSecurityRules } from "./securityRules";
export { RISK_RULES } from "./riskRules";
export { CONTRADICTION_PATTERNS } from "./contradictionPatterns";

export {
  CAPABILITY_ALIASES,
  normalizeCapabilitySlug,
  normalizeCapabilities,
} from "./capabilities";

export {
  ALL_KNOWLEDGE_RULES,
  evaluateRuleApplicability,
  retrieveCandidateDomainRules,
  retrieveApplicableRules,
} from "./retriever";

export { analyzeCoverage } from "./coverageAnalyzer";
