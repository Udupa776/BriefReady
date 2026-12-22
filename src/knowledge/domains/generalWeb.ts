import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const GENERAL_WEB_TEMPLATE: DomainTemplate = {
  domain: "general_web",
  displayName: "General Web / SaaS Portal",
  description:
    "General-purpose web applications, multi-tenant operations portals, internal approval workflows, and reporting dashboards.",
  coreCapabilities: [
    "role_based_access",
    "user_authentication",
    "search_filtering",
  ],
  optionalCapabilities: [
    "admin_panel",
    "reporting_export",
    "file_upload",
    "external_integration",
    "notifications",
  ],
  keywords: [
    "portal",
    "dashboard",
    "web",
    "app",
    "saas",
    "multi-tenant",
    "workflow",
    "admin",
    "user",
    "report",
  ],
  ruleIds: [
    "DR-GW-001",
    "DR-GW-002",
    "DR-GW-003",
    "DR-GW-004",
    "DR-GW-005",
    "DR-GW-006",
  ],
};

export const GENERAL_WEB_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-GW-001",
    version: "1.0.0",
    category: "domain",
    title: "User Roles, Tenant Isolation & Permission Boundaries",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: ["role_based_access", "admin_panel"],
    triggerConditions: {
      anyKeywords: ["role", "rbac", "admin", "permission", "tenant", "analyst", "access"],
      anyCapabilities: ["role_based_access", "admin_panel"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["role_based_access"],
      conditionDescription:
        "Applies when the web application defines multiple user roles, admin panels, or multi-tenant data.",
    },
    expectedRequirementOrDecision:
      "Specify each user role's allowed/denied actions and tenant-isolation guarantees for multi-tenant data.",
    detectionMethodology:
      "Checks web portal requirements for explicit role capability boundaries and multi-tenant isolation rules.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Role-based or multi-tenant access is mentioned without an explicit permission matrix defining per-role and cross-tenant boundaries.",
    clarificationQuestion:
      "What exact permissions does each user role hold, and how is data isolated across tenants or departments?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
    limitations:
      "Flags missing RBAC requirement specifications; does not verify middleware implementation.",
  },
  {
    ruleId: "DR-GW-002",
    version: "1.0.0",
    category: "domain",
    title: "Account Registration, Sign-In & Recovery Workflow",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: ["user_authentication"],
    triggerConditions: {
      anyKeywords: ["login", "sign in", "register", "signup", "password", "sso", "oauth"],
      anyCapabilities: ["user_authentication"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["user_authentication"],
      conditionDescription:
        "Applies when users sign in or manage accounts on the web application.",
    },
    expectedRequirementOrDecision:
      "Define onboarding mode (self-signup vs invite-only), authentication methods (email/password, SSO), and account/password recovery rules.",
    detectionMethodology:
      "Checks authentication requirements for onboarding mode, recovery workflow, and lockout behaviour.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "User authentication is required, but account onboarding (invite-only vs self-registration) and password recovery rules are unspecified.",
    clarificationQuestion:
      "Can users self-register or are accounts invite/admin-provisioned, and how are password resets or SSO failures handled?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
    limitations:
      "Conditional on user_authentication capability.",
  },
  {
    ruleId: "DR-GW-003",
    version: "1.0.0",
    category: "domain",
    title: "Error States, Empty States & Degraded Operation",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: ["error", "empty", "timeout", "unavailable", "fallback", "retry"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to interactive web applications that handle user inputs, searches, or backend requests.",
    },
    expectedRequirementOrDecision:
      "Define user-visible behaviour for validation failures, empty data sets, backend timeouts, and partial dependency failures.",
    detectionMethodology:
      "Checks web application requirements for off-nominal, error, and empty-state specifications.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Application requirements focus on happy-path workflows without specifying error, timeout, or empty-state behaviour.",
    clarificationQuestion:
      "How should the interface behave on invalid inputs, empty results, or upstream service failures?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Advisory completeness check; cannot prescribe specific UI visual copy.",
  },
  {
    ruleId: "DR-GW-004",
    version: "1.0.0",
    category: "domain",
    title: "Supported Browsers, Devices & Accessibility Baseline",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: [],
    triggerConditions: {
      anyKeywords: ["browser", "mobile", "responsive", "desktop", "wcag", "accessibility"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to browser-delivered web applications and user portals.",
    },
    expectedRequirementOrDecision:
      "Define target browser support, mobile/desktop responsiveness expectations, and accessibility target.",
    detectionMethodology:
      "Inspects non-functional requirements for device/viewport and accessibility criteria.",
    findingClassification: "domain_gap",
    suggestedSeverity: "low",
    explanationTemplate:
      "Web portal requirements do not define supported viewports/browsers or accessibility expectations.",
    clarificationQuestion:
      "Which desktop/mobile viewports and browsers must be supported, and is a specific accessibility baseline required?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Low-severity NFR completeness check.",
  },
  {
    ruleId: "DR-GW-005",
    version: "1.0.0",
    category: "domain",
    title: "Search, Filtering & Pagination Bounds",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: ["search_filtering"],
    triggerConditions: {
      anyKeywords: ["search", "filter", "list", "table", "pagination", "sort"],
      anyCapabilities: ["search_filtering"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["search_filtering"],
      conditionDescription:
        "Applies when the portal provides search, filtering, or large tabular listings.",
    },
    expectedRequirementOrDecision:
      "Specify default/maximum page sizes, sortable/filterable fields, and performance expectations for large datasets.",
    detectionMethodology:
      "Checks search and list requirements for bounded pagination and explicit filter criteria.",
    findingClassification: "missing_decision",
    suggestedSeverity: "low",
    explanationTemplate:
      "Search or listing workflows do not specify pagination bounds, default sort order, or filterable attributes.",
    clarificationQuestion:
      "What pagination page sizes, searchable fields, and sort options should data tables support?",
    reference: PUBLIC_REFERENCES.ISO_29148_SINGULAR_BOUNDED,
    limitations:
      "Conditional on search_filtering capability.",
  },
  {
    ruleId: "DR-GW-006",
    version: "1.0.0",
    category: "domain",
    title: "Data Export Formats, Size Limits & Access Controls",
    applicableDomains: ["general_web"],
    isGlobal: false,
    applicableCapabilities: ["reporting_export"],
    triggerConditions: {
      anyKeywords: ["export", "csv", "pdf", "report", "download", "excel"],
      anyCapabilities: ["reporting_export"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["reporting_export"],
      conditionDescription:
        "Applies only when users or admins can export reports or datasets.",
    },
    expectedRequirementOrDecision:
      "Define export formats (CSV/JSON/PDF), row/time-range limits, asynchronous generation thresholds, and role authorization for exports.",
    detectionMethodology:
      "Checks reporting/export capabilities for format, volume limit, and sensitive-field filtering rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Reporting/export capability is requested without specifying export formats, row limits, or sensitive-column redaction rules.",
    clarificationQuestion:
      "Which export formats are required, which roles may export data, and are there row/date-range limits or masked fields?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations:
      "Conditional on reporting_export capability; returns not_applicable when export is absent.",
  },
];
