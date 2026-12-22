import { z } from "zod";
import { SeverityLevelSchema } from "./findings";

export const RiskCategorySchema = z.enum([
  "requirement_ambiguity",
  "missing_requirement",
  "contradiction",
  "dependency",
  "technical_feasibility",
  "security",
  "privacy",
  "performance",
  "scope",
  "stakeholder_alignment",
  "behavioural_failure",
  "rework",
  "integration",
  "compliance_uncertainty",
]);
export type RiskCategory = z.infer<typeof RiskCategorySchema>;

export const RISK_CATEGORY_LABELS: Record<RiskCategory, string> = {
  requirement_ambiguity: "Requirement Ambiguity",
  missing_requirement: "Missing Requirement",
  contradiction: "Contradiction",
  dependency: "Dependency",
  technical_feasibility: "Technical Feasibility",
  security: "Security",
  privacy: "Privacy",
  performance: "Performance",
  scope: "Scope",
  stakeholder_alignment: "Stakeholder Alignment",
  behavioural_failure: "Behavioural Failure",
  rework: "Rework",
  integration: "Integration",
  compliance_uncertainty: "Compliance Uncertainty",
};

export const RiskResolutionStatusSchema = z.enum([
  "open",
  "mitigated",
  "accepted",
  "resolved",
]);
export type RiskResolutionStatus = z.infer<typeof RiskResolutionStatusSchema>;

export const RiskScoringExplanationSchema = z.object({
  likelihoodRationale: z.string(),
  impactRationale: z.string(),
  formula: z.string(),
  triggeredRuleIds: z.array(z.string()),
  limitations: z.string(),
});
export type RiskScoringExplanation = z.infer<
  typeof RiskScoringExplanationSchema
>;

export const RiskItemSchema = z.object({
  id: z.string().min(1),
  riskKey: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  category: RiskCategorySchema,
  affectedRequirements: z.array(z.string()),
  sourceEvidence: z.array(z.string()),
  likelihood: z.number().int().min(1).max(5),
  impact: z.number().int().min(1).max(5),
  score: z.number().int().min(1).max(25),
  severity: SeverityLevelSchema,
  mitigationRecommendation: z.string(),
  resolutionStatus: RiskResolutionStatusSchema,
  scoringExplanation: RiskScoringExplanationSchema,
});
export type RiskItem = z.infer<typeof RiskItemSchema>;

export const ReadinessCapSchema = z.object({
  cappedAt: z.number(),
  reason: z.string(),
});
export type ReadinessCap = z.infer<typeof ReadinessCapSchema>;

export const ReadinessStatusSchema = z.enum([
  "not_ready",
  "needs_clarification",
  "ready_for_build",
]);
export type ReadinessStatus = z.infer<typeof ReadinessStatusSchema>;

export const ReadinessWeightsSchema = z.object({
  completeness: z.number(),
  ambiguityContradictionResolution: z.number(),
  acceptanceCriteriaCoverage: z.number(),
  dependencyHealth: z.number(),
  criticalRiskResolution: z.number(),
  humanReview: z.number(),
});
export type ReadinessWeights = z.infer<typeof ReadinessWeightsSchema>;

export const ReadinessBreakdownSchema = z.object({
  completenessScore: z.number().min(0).max(100),
  ambiguityContradictionResolutionScore: z.number().min(0).max(100),
  acceptanceCriteriaCoverageScore: z.number().min(0).max(100),
  dependencyHealthScore: z.number().min(0).max(100),
  criticalRiskResolutionScore: z.number().min(0).max(100),
  humanReviewScore: z.number().min(0).max(100),
  weights: ReadinessWeightsSchema.optional(),
  rawWeightedScore: z.number().min(0).max(100),
  totalScore: z.number().min(0).max(100),
  capApplied: ReadinessCapSchema.nullable(),
  status: ReadinessStatusSchema,
  isHeuristicAssessment: z.literal(true),
  disclaimer: z.string(),
});
export type ReadinessBreakdown = z.infer<typeof ReadinessBreakdownSchema>;

export const RiskSummarySchema = z.object({
  totalRisks: z.number().int().nonnegative(),
  openRisks: z.number().int().nonnegative(),
  resolvedOrMitigatedRisks: z.number().int().nonnegative(),
  bySeverity: z.record(SeverityLevelSchema, z.number().int().nonnegative()),
  byCategory: z.record(z.string(), z.number().int().nonnegative()),
  highestScore: z.number().int().min(0).max(25),
});
export type RiskSummary = z.infer<typeof RiskSummarySchema>;
