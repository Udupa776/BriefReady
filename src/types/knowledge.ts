import { z } from "zod";
import {
  ContradictionCategorySchema,
  EngineeringReferenceSchema,
  FindingClassificationSchema,
  SeverityLevelSchema,
} from "./findings";
import {
  ProjectDomainSchema,
  RequirementTypeSchema,
  StructuredConstraintCategorySchema,
} from "./rir";
import { RiskCategorySchema } from "./risk";

export const ApplicabilityOutcomeSchema = z.enum([
  "applicable",
  "not_applicable",
  "unknown_applicability",
]);
export type ApplicabilityOutcome = z.infer<typeof ApplicabilityOutcomeSchema>;

export const KnowledgeRuleCategorySchema = z.enum([
  "quality",
  "domain",
  "security",
  "risk",
  "contradiction",
]);
export type KnowledgeRuleCategory = z.infer<typeof KnowledgeRuleCategorySchema>;

export const RuleTriggerConditionsSchema = z.object({
  anyKeywords: z.array(z.string()).optional(),
  allCapabilities: z.array(z.string()).optional(),
  anyCapabilities: z.array(z.string()).optional(),
  requirementTypes: z.array(RequirementTypeSchema).optional(),
});
export type RuleTriggerConditions = z.infer<typeof RuleTriggerConditionsSchema>;

export const RuleApplicabilityConditionsSchema = z.object({
  requiredCapabilities: z.array(z.string()).optional(),
  excludedCapabilities: z.array(z.string()).optional(),
  conditionDescription: z.string(),
});
export type RuleApplicabilityConditions = z.infer<
  typeof RuleApplicabilityConditionsSchema
>;

export const KnowledgeRuleSchema = z.object({
  ruleId: z.string().min(1),
  version: z.string().min(1),
  category: KnowledgeRuleCategorySchema,
  title: z.string().min(1),
  applicableDomains: z.array(ProjectDomainSchema),
  isGlobal: z.boolean(),
  applicableCapabilities: z.array(z.string()),
  triggerConditions: RuleTriggerConditionsSchema,
  applicabilityConditions: RuleApplicabilityConditionsSchema,
  expectedRequirementOrDecision: z.string().min(1),
  detectionMethodology: z.string().min(1),
  findingClassification: FindingClassificationSchema,
  suggestedSeverity: SeverityLevelSchema,
  explanationTemplate: z.string().min(1),
  clarificationQuestion: z.string().min(1),
  reference: EngineeringReferenceSchema,
  limitations: z.string().min(1),
});
export type KnowledgeRule = z.infer<typeof KnowledgeRuleSchema>;

export const RuleEvaluationResultSchema = z.object({
  ruleId: z.string().min(1),
  ruleVersion: z.string().min(1),
  title: z.string().min(1),
  applicability: ApplicabilityOutcomeSchema,
  applicabilityReason: z.string(),
  passed: z.boolean(),
  matchedRequirementIds: z.array(z.string()),
  missingDecisionTitle: z.string().optional(),
  findingId: z.string().optional(),
});
export type RuleEvaluationResult = z.infer<typeof RuleEvaluationResultSchema>;

export const DomainTemplateSchema = z.object({
  domain: ProjectDomainSchema,
  displayName: z.string().min(1),
  description: z.string(),
  coreCapabilities: z.array(z.string()),
  optionalCapabilities: z.array(z.string()),
  keywords: z.array(z.string()),
  ruleIds: z.array(z.string()),
});
export type DomainTemplate = z.infer<typeof DomainTemplateSchema>;

export const RiskRuleTriggerSourceSchema = z.enum([
  "finding_classification",
  "coverage_gap",
  "dependency_cycle",
  "fsm_failure",
  "unreviewed_requirements",
]);
export type RiskRuleTriggerSource = z.infer<typeof RiskRuleTriggerSourceSchema>;

export const RiskRuleSchema = z.object({
  ruleId: z.string().min(1),
  version: z.string().min(1),
  category: RiskCategorySchema,
  title: z.string().min(1),
  triggerSource: RiskRuleTriggerSourceSchema,
  triggerValue: z.string().min(1),
  baseLikelihood: z.number().int().min(1).max(5),
  baseImpact: z.number().int().min(1).max(5),
  escalationRule: z.string().min(1),
  mitigationTemplate: z.string().min(1),
  reference: EngineeringReferenceSchema,
  limitations: z.string().min(1),
});
export type RiskRule = z.infer<typeof RiskRuleSchema>;

export const ContradictionPatternSchema = z.object({
  patternId: z.string().min(1),
  version: z.string().min(1),
  category: ContradictionCategorySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  constraintCategories: z.array(StructuredConstraintCategorySchema),
  detectionLogic: z.string().min(1),
  defaultSeverity: SeverityLevelSchema,
  resolutionHint: z.string().min(1),
  reference: EngineeringReferenceSchema,
});
export type ContradictionPattern = z.infer<typeof ContradictionPatternSchema>;

export const DomainCoverageBucketsSchema = z.object({
  confirmedClientRequirements: z.array(z.string()),
  missingDecisionsUnderApplicableRules: z.array(RuleEvaluationResultSchema),
  potentiallyMissingRequirements: z.array(RuleEvaluationResultSchema),
  optionalCapabilities: z.array(z.string()),
  aiInferredAssumptions: z.array(z.string()),
  notApplicableRules: z.array(RuleEvaluationResultSchema),
  unknownApplicabilityRules: z.array(RuleEvaluationResultSchema),
  aiSuggestionsExtra: z.array(z.string()),
});
export type DomainCoverageBuckets = z.infer<typeof DomainCoverageBucketsSchema>;

export const DomainCoverageReportSchema = z.object({
  domain: ProjectDomainSchema,
  detectedCapabilities: z.array(z.string()),
  totalCandidateRules: z.number().int().nonnegative(),
  applicableCount: z.number().int().nonnegative(),
  notApplicableCount: z.number().int().nonnegative(),
  unknownApplicabilityCount: z.number().int().nonnegative(),
  satisfiedCount: z.number().int().nonnegative(),
  missingDecisionCount: z.number().int().nonnegative(),
  coveragePercentage: z.number().min(0).max(100),
  buckets: DomainCoverageBucketsSchema,
});
export type DomainCoverageReport = z.infer<typeof DomainCoverageReportSchema>;
