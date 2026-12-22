import { z } from "zod";

export const FindingOriginSchema = z.enum([
  "ai_semantic_analysis",
  "engineering_knowledge_base",
  "deterministic_rule_execution",
  "constraint_verification",
  "graph_analysis",
  "behavioural_verification",
  "human_clarification",
]);
export type FindingOrigin = z.infer<typeof FindingOriginSchema>;

export const FINDING_ORIGIN_LABELS: Record<FindingOrigin, string> = {
  ai_semantic_analysis: "AI semantic analysis",
  engineering_knowledge_base: "Engineering knowledge base",
  deterministic_rule_execution: "Deterministic rule execution",
  constraint_verification: "Constraint verification",
  graph_analysis: "Graph analysis",
  behavioural_verification: "Behavioural verification",
  human_clarification: "Human clarification",
};

export const FindingClassificationSchema = z.enum([
  "ambiguity",
  "missing_decision",
  "contradiction",
  "security_gap",
  "quality_defect",
  "dependency_cycle",
  "missing_dependency",
  "behavioural_failure",
  "unsupported_evidence",
  "domain_gap",
  "ai_suggestion",
]);
export type FindingClassification = z.infer<typeof FindingClassificationSchema>;

export const SeverityLevelSchema = z.enum([
  "critical",
  "high",
  "medium",
  "low",
]);
export type SeverityLevel = z.infer<typeof SeverityLevelSchema>;

export const FindingVerificationStatusSchema = z.enum([
  "verified_deterministic",
  "verified_textual",
  "ai_candidate_unverified",
  "inconclusive",
  "resolved",
  "dismissed",
]);
export type FindingVerificationStatus = z.infer<
  typeof FindingVerificationStatusSchema
>;

export const EngineeringReferenceSchema = z.object({
  source: z.string().min(1),
  topic: z.string().min(1),
  summary: z.string().min(1),
  url: z.string().url().optional(),
});
export type EngineeringReference = z.infer<typeof EngineeringReferenceSchema>;

export const FindingSourceEvidenceSchema = z.object({
  requirementId: z.string(),
  quote: z.string().nullable(),
  startOffset: z.number().int().nonnegative().nullable(),
  endOffset: z.number().int().nonnegative().nullable(),
  isExactMatch: z.boolean(),
});
export type FindingSourceEvidence = z.infer<typeof FindingSourceEvidenceSchema>;

export const ExplainabilityPayloadSchema = z.object({
  findingId: z.string().min(1),
  origin: FindingOriginSchema,
  classification: FindingClassificationSchema,
  severity: SeverityLevelSchema,
  title: z.string().min(1),
  affectedRequirementIds: z.array(z.string()),
  sourceEvidence: z.array(FindingSourceEvidenceSchema),
  triggeredRuleIds: z.array(z.string()),
  references: z.array(EngineeringReferenceSchema),
  detectionMethodology: z.string().min(1),
  structuredEvidence: z.record(z.string(), z.unknown()),
  explanation: z.string().min(1),
  potentialImpact: z.string().min(1),
  verificationStatus: FindingVerificationStatusSchema,
  suggestedResolution: z.string().min(1),
  clarificationQuestion: z.string().nullable(),
  limitations: z.string().min(1),
});
export type ExplainabilityPayload = z.infer<typeof ExplainabilityPayloadSchema>;

export const ContradictionCategorySchema = z.enum([
  "numeric",
  "action_policy",
  "authentication",
  "authorization",
  "deadline",
  "behavioural",
  "retention",
  "scope",
  "semantic",
]);
export type ContradictionCategory = z.infer<typeof ContradictionCategorySchema>;

export const ContradictionEvidenceSchema = z.object({
  requirementId: z.string(),
  quote: z.string().nullable(),
  constraintRaw: z.string().nullable(),
});
export type ContradictionEvidence = z.infer<typeof ContradictionEvidenceSchema>;

export const ContradictionDetailSchema = z.object({
  id: z.string().min(1),
  findingId: z.string().min(1),
  source: z.enum(["deterministic", "ai_semantic_candidate"]),
  category: ContradictionCategorySchema,
  severity: SeverityLevelSchema,
  title: z.string().min(1),
  explanation: z.string().min(1),
  affectedRequirementIds: z.array(z.string()).min(2),
  evidence: z.array(ContradictionEvidenceSchema),
  patternId: z.string().nullable(),
  suggestedResolution: z.string().min(1),
});
export type ContradictionDetail = z.infer<typeof ContradictionDetailSchema>;
