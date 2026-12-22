import type { ContradictionPattern } from "../types/knowledge";
import { PUBLIC_REFERENCES } from "./references";

export const CONTRADICTION_PATTERNS: ContradictionPattern[] = [
  {
    patternId: "CP-001",
    version: "1.0.0",
    category: "numeric",
    title: "Incompatible Numeric Upper vs. Lower Bounds",
    description:
      "Two structured numeric constraints on the same normalized subject impose non-overlapping bounds (e.g., <= 200ms vs >= 500ms).",
    constraintCategories: ["numeric"],
    detectionLogic:
      "Normalize unit-compatible bounds into [min, max] intervals per subject; flag contradiction when maxLowerBound > minUpperBound (or strict inequality intersection is empty).",
    defaultSeverity: "critical",
    resolutionHint:
      "Separate endpoints with distinct SLA tiers (e.g., standard queries vs async reporting) or align on one feasible numeric threshold.",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
  },
  {
    patternId: "CP-002",
    version: "1.0.0",
    category: "action_policy",
    title: "Required vs. Prohibited Action on Same Subject",
    description:
      "One requirement allows or requires a workflow/action while another explicitly prohibits it (e.g., guest checkout allowed vs guest checkout prohibited).",
    constraintCategories: ["action_policy", "authentication"],
    detectionLogic:
      "Compare normalized subject predicates where one constraint uses operator 'allowed' or 'required' and another uses 'prohibited' (or conflicting guest_access vs mandatory_login).",
    defaultSeverity: "critical",
    resolutionHint:
      "Confirm with stakeholders whether the action is permitted, conditional on a role/step, or strictly disallowed.",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
  },
  {
    patternId: "CP-003",
    version: "1.0.0",
    category: "authentication",
    title: "Conflicting Authentication Policy",
    description:
      "Anonymous/unauthenticated access is granted for a resource or flow while another rule mandates authenticated/MFA login prior to access.",
    constraintCategories: ["authentication"],
    detectionLogic:
      "Match overlapping resource/workflow subjects where one constraint specifies no-auth/anonymous/guest and another sets authentication 'required'.",
    defaultSeverity: "critical",
    resolutionHint:
      "Clarify which specific routes are public vs authentication-gated, or introduce an explicit post-guest account upgrade flow.",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_AUTHENTICATION,
  },
  {
    patternId: "CP-004",
    version: "1.0.0",
    category: "authorization",
    title: "Conflicting Role Access / Permission Rule",
    description:
      "A specific actor/role is both granted and denied access to the same object or operation.",
    constraintCategories: ["authorization"],
    detectionLogic:
      "Group authorization constraints by (role, object); flag when 'allowed'/'required' co-occurs with 'prohibited'.",
    defaultSeverity: "high",
    resolutionHint:
      "Define explicit role hierarchy, field-level redaction, or exception conditions in the RBAC matrix.",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
  },
  {
    patternId: "CP-005",
    version: "1.0.0",
    category: "deadline",
    title: "Conflicting Delivery, Cancellation or SLA Deadlines",
    description:
      "Deadlines or notice windows for the same workflow conflict across requirements (e.g., 24h notice vs instant penalty-free cancel).",
    constraintCategories: ["deadline", "numeric"],
    detectionLogic:
      "Normalize deadline constraints into comparable time units and check interval consistency or conflicting equality values.",
    defaultSeverity: "high",
    resolutionHint:
      "Align on a single authoritative cutoff window and document any tier exceptions explicitly.",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
  },
  {
    patternId: "CP-006",
    version: "1.0.0",
    category: "numeric",
    title: "Incompatible Capacity, Quota or Budget Limits",
    description:
      "Capacity, file size, rate limit, or concurrency bounds conflict across requirements targeting the same resource.",
    constraintCategories: ["numeric"],
    detectionLogic:
      "Check equality vs inequality or min > max incompatibilities across capacity/quota subjects after unit normalization.",
    defaultSeverity: "high",
    resolutionHint:
      "Reconcile conflicting resource caps or scope different limits to distinct tiers/roles.",
    reference: PUBLIC_REFERENCES.NASA_SE_TESTABILITY_CLARITY,
  },
  {
    patternId: "CP-007",
    version: "1.0.0",
    category: "retention",
    title: "Data Retention vs. Immediate Deletion Conflict",
    description:
      "Requirements mandate retaining records for a fixed audit period while simultaneously requiring immediate hard-deletion on user request.",
    constraintCategories: ["data", "action_policy", "deadline"],
    detectionLogic:
      "Detect co-occurrence of mandatory retention duration (>0 days) and immediate purge/no-storage constraints on the same data class.",
    defaultSeverity: "high",
    resolutionHint:
      "Specify anonymization/pseudonymization of PII while retaining legally required non-PII ledger/audit records.",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
  },
  {
    patternId: "CP-008",
    version: "1.0.0",
    category: "behavioural",
    title: "Synchronous vs. Asynchronous / Offline Mode Conflict",
    description:
      "A flow is required to execute strictly synchronously within real-time bounds while also requiring offline/deferred or blocking manual approval.",
    constraintCategories: ["behavioural", "action_policy"],
    detectionLogic:
      "Identify conflicting execution-mode predicates (e.g., synchronous_immediate vs async_deferred / manual_review_blocking) on the same workflow.",
    defaultSeverity: "medium",
    resolutionHint:
      "Separate synchronous acknowledgement from asynchronous background completion with clear user status feedback.",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
  },
  {
    patternId: "CP-009",
    version: "1.0.0",
    category: "behavioural",
    title: "Conflicting FSM Transition Guards",
    description:
      "State transition guards prevent reaching a required goal state from an allowed starting state (e.g., guest transition blocked by mandatory auth guard).",
    constraintCategories: ["behavioural", "authentication", "authorization"],
    detectionLogic:
      "Check state-machine transitions and guard constraints for mutually exclusive preconditions along required goal paths.",
    defaultSeverity: "critical",
    resolutionHint:
      "Update either the entry workflow or the transition guard so every intended user path can reach a valid goal state.",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
  },
  {
    patternId: "CP-010",
    version: "1.0.0",
    category: "scope",
    title: "Scope Inclusion vs. Exclusion Conflict",
    description:
      "A capability or platform is explicitly included in one requirement while explicitly excluded elsewhere (e.g., digital-only vs physical shipping).",
    constraintCategories: ["action_policy", "data"],
    detectionLogic:
      "Compare scope capability constraints where one asserts required/allowed and another asserts prohibited/excluded on the same capability.",
    defaultSeverity: "high",
    resolutionHint:
      "Confirm final product scope boundaries with stakeholders and remove out-of-scope statements.",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
  },
];
