import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const HEALTHCARE_TEMPLATE: DomainTemplate = {
  domain: "healthcare",
  displayName: "Healthcare & Patient Portal",
  description:
    "Clinical portals, hospital appointment scheduling, patient symptom intake, practitioner schedules, and protected health information workflows.",
  coreCapabilities: [
    "phi_handling",
    "appointment_booking",
    "role_based_access",
    "user_authentication",
  ],
  optionalCapabilities: [
    "external_integration",
    "ehr_integration",
    "insurance_verification",
    "prescription_management",
    "telehealth_video",
    "notifications",
  ],
  keywords: [
    "hospital",
    "clinic",
    "patient",
    "doctor",
    "practitioner",
    "medical",
    "symptom",
    "insurance",
    "consultation",
    "phi",
    "hipaa",
    "health",
  ],
  ruleIds: [
    "DR-HC-001",
    "DR-HC-002",
    "DR-HC-003",
    "DR-HC-004",
    "DR-HC-005",
    "DR-HC-006",
    "DR-HC-007",
  ],
};

export const HEALTHCARE_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-HC-001",
    version: "1.0.0",
    category: "domain",
    title: "Patient Health Information (PHI) Confidentiality & Access Scope",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["phi_handling", "role_based_access"],
    triggerConditions: {
      anyKeywords: [
        "patient",
        "symptom",
        "medical",
        "diagnosis",
        "consultation notes",
        "insurance",
        "phi",
      ],
      anyCapabilities: ["phi_handling"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to healthcare systems collecting, storing, or displaying patient symptoms, medical notes, or insurance details.",
    },
    expectedRequirementOrDecision:
      "Define who can view/edit patient symptoms, consultation notes, and insurance records, plus encryption, consent, and minimum-necessary access rules.",
    detectionMethodology:
      "Checks healthcare requirements for explicit PHI access boundaries, encryption expectations, and patient-vs-practitioner visibility rules.",
    findingClassification: "security_gap",
    suggestedSeverity: "critical",
    explanationTemplate:
      "Healthcare workflows collect sensitive patient medical/insurance details without explicit PHI access scope, confidentiality, and storage protection requirements.",
    clarificationQuestion:
      "Which roles can view or modify patient symptoms, insurance details, and consultation notes, and what regulatory privacy controls apply?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations:
      "Flags missing PHI privacy/access requirements; does not constitute HIPAA or regional healthcare compliance certification.",
  },
  {
    ruleId: "DR-HC-002",
    version: "1.0.0",
    category: "domain",
    title: "Appointment Slot Duration & Timezone Normalization",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking"],
    triggerConditions: {
      anyKeywords: ["appointment", "slot", "schedule", "time", "timezone", "booking"],
      anyCapabilities: ["appointment_booking"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["appointment_booking"],
      conditionDescription:
        "Applies when patients book clinical time slots with practitioners.",
    },
    expectedRequirementOrDecision:
      "Define standard slot durations, clinic vs patient timezone display rules, and cutoff times for same-day booking.",
    detectionMethodology:
      "Inspects scheduling requirements for slot granularity, timezone handling, and booking cutoff criteria.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Appointment booking requirements omit slot duration rules, timezone display conventions, and advance booking cutoffs.",
    clarificationQuestion:
      "What are the appointment slot durations, and how should timezones and minimum advance booking notice be handled?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Checks requirement completeness for scheduling parameters; does not verify calendar library precision.",
  },
  {
    ruleId: "DR-HC-003",
    version: "1.0.0",
    category: "domain",
    title: "Practitioner Availability & Double-Booking Prevention",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking"],
    triggerConditions: {
      anyKeywords: ["doctor", "practitioner", "availability", "double", "conflict", "slot"],
      anyCapabilities: ["appointment_booking"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["appointment_booking"],
      conditionDescription:
        "Applies when multiple patients can view and reserve practitioner time slots concurrently.",
    },
    expectedRequirementOrDecision:
      "Specify concurrency locking or reservation conflict handling so two patients cannot double-book the same practitioner slot.",
    detectionMethodology:
      "Checks appointment workflows for explicit double-booking prevention and schedule blockout rules.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Concurrent appointment booking requires explicit double-booking prevention, slot locking, and practitioner leave/blockout handling.",
    clarificationQuestion:
      "How should concurrent booking attempts for the same doctor slot be prevented, and can doctors block off unavailable hours?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Identifies missing concurrency behaviour in requirements; does not inspect database transaction isolation.",
  },
  {
    ruleId: "DR-HC-004",
    version: "1.0.0",
    category: "domain",
    title: "Appointment Cancellation, No-Show & Rescheduling Policy",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking"],
    triggerConditions: {
      anyKeywords: ["cancel", "cancellation", "reschedule", "no-show", "no show"],
      anyCapabilities: ["appointment_booking"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["appointment_booking"],
      conditionDescription:
        "Applies to clinical appointment systems where patients or clinics may cancel or reschedule visits.",
    },
    expectedRequirementOrDecision:
      "Define who can cancel/reschedule, required notice period, no-show handling, and automated notification rules.",
    detectionMethodology:
      "Checks appointment requirements for cancellation window, rescheduling rules, and patient/doctor notification expectations.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Appointment scheduling requirements lack cancellation windows, rescheduling workflows, and no-show policies.",
    clarificationQuestion:
      "How far in advance must patients cancel or reschedule an appointment, and how are clinic-initiated cancellations communicated?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Flags missing operational cancellation decisions; does not prescribe clinic fee policies.",
  },
  {
    ruleId: "DR-HC-005",
    version: "1.0.0",
    category: "domain",
    title: "Emergency Triage & Non-Urgent Care Disclaimer",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["appointment_booking", "phi_handling"],
    triggerConditions: {
      anyKeywords: ["emergency", "urgent", "triage", "disclaimer", "911", "symptoms"],
      anyCapabilities: ["appointment_booking", "phi_handling"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to patient-facing healthcare intake or scheduling portals collecting medical symptoms.",
    },
    expectedRequirementOrDecision:
      "State an explicit emergency disclaimer directing urgent/life-threatening symptoms to emergency services rather than online portal queues.",
    detectionMethodology:
      "Checks healthcare patient-intake requirements for emergency/triage disclaimers and red-flag symptom routing.",
    findingClassification: "domain_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Patient symptom intake and online booking lack an explicit emergency disclaimer clarifying the portal is not for urgent medical emergencies.",
    clarificationQuestion:
      "Should the portal display an emergency care disclaimer during symptom intake, and are any urgent symptoms flagged or blocked from routine booking?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Advisory engineering completeness check; not clinical safety or medical device validation.",
  },
  {
    ruleId: "DR-HC-006",
    version: "1.0.0",
    category: "domain",
    title: "Patient Consent & Clinical Audit Trail",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["phi_handling"],
    triggerConditions: {
      anyKeywords: ["consent", "audit", "log", "consultation notes", "record"],
      anyCapabilities: ["phi_handling"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["phi_handling"],
      conditionDescription:
        "Applies when patient records, symptoms, or clinical notes are viewed or updated.",
    },
    expectedRequirementOrDecision:
      "Require explicit patient data/telehealth consent capture and immutable audit logging of clinical record views and edits.",
    detectionMethodology:
      "Checks PHI-handling requirements for consent capture and clinical access/modification audit trails.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "PHI workflows do not specify patient privacy consent capture or audit logging for viewing/updating consultation notes.",
    clarificationQuestion:
      "What consent must patients accept before submitting medical details, and which clinical record events must be audit-logged?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_API_LOGGING,
    limitations:
      "Flags missing audit/consent requirements; does not audit runtime logging infrastructure.",
  },
  {
    ruleId: "DR-HC-007",
    version: "1.0.0",
    category: "domain",
    title: "External EHR & Insurance Verification Boundary",
    applicableDomains: ["healthcare"],
    isGlobal: false,
    applicableCapabilities: ["external_integration", "ehr_integration", "insurance_verification"],
    triggerConditions: {
      anyKeywords: ["ehr", "hl7", "fhir", "insurance verification", "clearinghouse"],
      anyCapabilities: ["external_integration", "ehr_integration", "insurance_verification"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["external_integration"],
      conditionDescription:
        "Applies only when external EHR systems or live insurance verification APIs are integrated.",
    },
    expectedRequirementOrDecision:
      "Define external API protocol/format, timeout/fallback behaviour when insurer/EHR verification is unreachable, and data sync frequency.",
    detectionMethodology:
      "Checks whether external healthcare integrations specify interface protocols, failure fallbacks, and manual verification paths.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "External healthcare integration is indicated without interface contract or degraded-mode fallback requirements.",
    clarificationQuestion:
      "Does the portal integrate with an external EHR or live insurance API, or are insurance details stored only for manual clinic review?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Conditional on external_integration capability; returns not_applicable if standalone.",
  },
];
