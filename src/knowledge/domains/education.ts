import type { DomainTemplate, KnowledgeRule } from "../../types/knowledge";
import { PUBLIC_REFERENCES } from "../references";

export const EDUCATION_TEMPLATE: DomainTemplate = {
  domain: "education",
  displayName: "Education & Learning Management",
  description:
    "Online course portals, student enrollment, instructional content publishing, assignment submissions, grading, and guardian oversight.",
  coreCapabilities: [
    "role_based_access",
    "course_enrollment",
    "assignment_submission",
    "assessment_grading",
  ],
  optionalCapabilities: [
    "minor_users",
    "file_upload",
    "media_streaming",
    "notifications",
    "user_authentication",
  ],
  keywords: [
    "course",
    "student",
    "instructor",
    "teacher",
    "assignment",
    "grade",
    "grading",
    "enroll",
    "enrollment",
    "lesson",
    "parent",
    "guardian",
    "minor",
  ],
  ruleIds: [
    "DR-ED-001",
    "DR-ED-002",
    "DR-ED-003",
    "DR-ED-004",
    "DR-ED-005",
    "DR-ED-006",
  ],
};

export const EDUCATION_RULES: KnowledgeRule[] = [
  {
    ruleId: "DR-ED-001",
    version: "1.0.0",
    category: "domain",
    title: "Student, Instructor & Guardian Role Permissions",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["role_based_access", "course_enrollment"],
    triggerConditions: {
      anyKeywords: ["student", "instructor", "teacher", "guardian", "parent", "admin"],
      anyCapabilities: ["role_based_access", "course_enrollment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies to educational platforms with distinct learner, instructor, and administrative roles.",
    },
    expectedRequirementOrDecision:
      "Define strict role boundaries ensuring students cannot alter grades/courses, instructors manage only assigned courses, and guardians only view linked learners.",
    detectionMethodology:
      "Checks education requirements for explicit role permission matrices and cross-student privacy isolation.",
    findingClassification: "security_gap",
    suggestedSeverity: "high",
    explanationTemplate:
      "Educational roles (students, instructors, parents/guardians) require explicit authorization rules preventing cross-account grade or submission access.",
    clarificationQuestion:
      "Which exact actions are permitted for students, instructors, admins, and parents/guardians, and how are instructor course scopes isolated?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_ACCESS_CONTROL,
    limitations:
      "Evaluates specification of role boundaries in requirements; does not verify code-level access checks.",
  },
  {
    ruleId: "DR-ED-002",
    version: "1.0.0",
    category: "domain",
    title: "Course Enrollment Capacity, Waitlist & Withdrawal Rules",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["course_enrollment"],
    triggerConditions: {
      anyKeywords: ["enroll", "enrollment", "capacity", "prerequisite", "drop", "withdraw"],
      anyCapabilities: ["course_enrollment"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["course_enrollment"],
      conditionDescription:
        "Applies when students enroll in courses or cohorts.",
    },
    expectedRequirementOrDecision:
      "Specify enrollment limits/seats, self-enrollment vs approval, prerequisites, and drop/withdrawal behaviour on student data.",
    detectionMethodology:
      "Checks enrollment requirements for capacity limits, approval mode, and drop/withdrawal rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Course enrollment is specified without seat limits, enrollment approval/prerequisite rules, or drop/withdrawal policies.",
    clarificationQuestion:
      "Are courses self-enrolled or instructor-approved, and are there seat caps, prerequisites, or withdrawal rules?",
    reference: PUBLIC_REFERENCES.DOMAIN_ENGINEERING_PRACTICE,
    limitations:
      "Applies to course_enrollment workflows; does not handle tuition billing unless online_payment is also present.",
  },
  {
    ruleId: "DR-ED-003",
    version: "1.0.0",
    category: "domain",
    title: "Assessment & Grading Integrity Rules",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["assessment_grading"],
    triggerConditions: {
      anyKeywords: ["grade", "grading", "score", "rubric", "quiz", "exam", "assessment"],
      anyCapabilities: ["assessment_grading", "course_enrollment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when instructors grade student submissions or publish academic scores.",
    },
    expectedRequirementOrDecision:
      "Define grading scale, grade publication visibility (draft vs published), grade revision audit trail, and regrade request rules.",
    detectionMethodology:
      "Inspects grading requirements for scale definitions, draft/release controls, and grade-change auditability.",
    findingClassification: "missing_decision",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Grading requirements omit grading scales, grade visibility/release controls, and audit logging for post-release grade modifications.",
    clarificationQuestion:
      "What grading scale is used, can instructors save draft grades before publishing, and are grade edits audited?",
    reference: PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT,
    limitations:
      "Covers grading workflow completeness; does not verify anti-cheating proctoring.",
  },
  {
    ruleId: "DR-ED-004",
    version: "1.0.0",
    category: "domain",
    title: "Assignment Submission Deadlines, Timezones & Late Policy",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["assignment_submission"],
    triggerConditions: {
      anyKeywords: ["due date", "deadline", "submit", "submission", "late", "resubmit"],
      anyCapabilities: ["assignment_submission", "course_enrollment"],
    },
    applicabilityConditions: {
      conditionDescription:
        "Applies when students submit assignments against due dates.",
    },
    expectedRequirementOrDecision:
      "Specify submission cutoff timezone, late-submission acceptance/penalty rules, resubmission limits, and server timestamp authority.",
    detectionMethodology:
      "Checks assignment workflows for deadline timezone precision, late policies, and resubmission rules.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Assignment deadlines lack rules for timezone normalization, late submissions, grace periods, and multiple attempts/resubmissions.",
    clarificationQuestion:
      "Are late submissions rejected or accepted with penalties, which timezone governs due dates, and can students resubmit before the deadline?",
    reference: PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS,
    limitations:
      "Flags missing deadline policy decisions; does not enforce clock synchronization.",
  },
  {
    ruleId: "DR-ED-005",
    version: "1.0.0",
    category: "domain",
    title: "Guardian Consent & Minor Student Access Controls",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["minor_users"],
    triggerConditions: {
      anyKeywords: ["minor", "child", "parent", "guardian", "age", "underage"],
      anyCapabilities: ["minor_users"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["minor_users"],
      conditionDescription:
        "Applies only when minor/underage students or parent/guardian accounts are supported.",
    },
    expectedRequirementOrDecision:
      "Define age/minor verification criteria, verifiable guardian linking/consent, and restrictions on what guardians can view (e.g., summaries vs private messages).",
    detectionMethodology:
      "Checks minor-user requirements for guardian linking verification, consent rules, and visibility restrictions.",
    findingClassification: "missing_decision",
    suggestedSeverity: "high",
    explanationTemplate:
      "Minor student / guardian access is requested without specifying guardian verification, parental consent, or age-transition rules.",
    clarificationQuestion:
      "How are parents/guardians verified and linked to minor students, and what happens to guardian access when a student reaches adulthood?",
    reference: PUBLIC_REFERENCES.OWASP_ASVS_DATA_PRIVACY,
    limitations:
      "Conditional on minor_users capability; does not constitute COPPA/FERPA legal compliance review.",
  },
  {
    ruleId: "DR-ED-006",
    version: "1.0.0",
    category: "domain",
    title: "Instructional Media Hosting, File Limits & Accessibility",
    applicableDomains: ["education"],
    isGlobal: false,
    applicableCapabilities: ["media_streaming", "file_upload"],
    triggerConditions: {
      anyKeywords: ["video", "pdf", "lesson", "upload", "media", "captions", "accessibility"],
      anyCapabilities: ["media_streaming", "file_upload"],
    },
    applicabilityConditions: {
      requiredCapabilities: ["file_upload"],
      conditionDescription:
        "Applies when lessons or assignments involve uploaded documents or video media.",
    },
    expectedRequirementOrDecision:
      "Specify maximum file/video sizes, supported formats, storage/streaming bounds, and accessibility expectations (e.g., captions/transcripts).",
    detectionMethodology:
      "Checks media and document upload requirements for size/format limits and learner accessibility criteria.",
    findingClassification: "domain_gap",
    suggestedSeverity: "medium",
    explanationTemplate:
      "Video lessons and PDF assignment uploads lack explicit file size limits, format validation, and accessibility/captioning criteria.",
    clarificationQuestion:
      "What are the maximum sizes and formats for uploaded lessons/assignments, and are video captions or accessibility standards required?",
    reference: PUBLIC_REFERENCES.ISO_29148_VERIFIABLE,
    limitations:
      "Conditional on file_upload/media capabilities; does not audit WCAG runtime conformance.",
  },
];
