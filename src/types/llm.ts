import { z } from "zod";
import { SeverityLevelSchema } from "./findings";
import {
  FSMModelInputSchema,
  PriorityLevelSchema,
  ProjectDomainSchema,
  RequirementStatusSchema,
  RequirementTypeSchema,
  StructuredConstraintSchema,
} from "./rir";

export const LLMProviderIdSchema = z.enum(["groq", "gemini", "deterministic"]);
export type LLMProviderId = z.infer<typeof LLMProviderIdSchema>;

export const AnalysisModeSchema = z.enum([
  "llm_primary",
  "llm_fallback",
  "deterministic_fallback",
]);
export type AnalysisMode = z.infer<typeof AnalysisModeSchema>;

export const TokenUsageSchema = z.object({
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});
export type TokenUsage = z.infer<typeof TokenUsageSchema>;

export const AnalysisExecutionMetaSchema = z.object({
  providerUsed: LLMProviderIdSchema,
  modelUsed: z.string(),
  analysisMode: AnalysisModeSchema,
  fallbackReason: z.string().nullable(),
  tokenUsage: TokenUsageSchema.nullable(),
  apiRequestCount: z.number().int().nonnegative(),
  latencyMs: z.number().nonnegative(),
  redactedInput: z.boolean(),
  consentProvided: z.boolean(),
});
export type AnalysisExecutionMeta = z.infer<typeof AnalysisExecutionMetaSchema>;

export const LLMExtractedRequirementSchema = z.object({
  tempId: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  category: z.string(),
  type: RequirementTypeSchema,
  status: RequirementStatusSchema,
  origin: z.enum([
    "explicit_client_requirement",
    "ai_inferred_assumption",
  ]),
  actor: z.string().nullable(),
  action: z.string().nullable(),
  object: z.string().nullable(),
  preconditions: z.array(z.string()),
  postconditions: z.array(z.string()),
  conditions: z.array(z.string()),
  constraints: z.array(StructuredConstraintSchema),
  dependsOnTempIds: z.array(z.string()),
  priority: PriorityLevelSchema,
  sourceQuote: z.string().nullable(),
  acceptanceCriteria: z.array(z.string()),
  vagueTerms: z.array(z.string()),
  whyAmbiguous: z.string().nullable(),
  missingMeasurableInfo: z.array(z.string()),
});
export type LLMExtractedRequirement = z.infer<
  typeof LLMExtractedRequirementSchema
>;

export const LLMExtractionResultSchema = z.object({
  projectTitle: z.string(),
  summary: z.string(),
  domain: ProjectDomainSchema,
  detectedCapabilities: z.array(z.string()),
  businessObjectives: z.array(z.string()),
  targetUsers: z.array(z.string()),
  requirements: z.array(LLMExtractedRequirementSchema),
  assumptions: z.array(
    z.object({
      statement: z.string(),
      rationale: z.string(),
    })
  ),
  deliverables: z.array(z.string()),
  semanticContradictionCandidates: z.array(
    z.object({
      tempIds: z.array(z.string()),
      explanation: z.string(),
      severity: SeverityLevelSchema,
    })
  ),
  extraGapSuggestions: z.array(z.string()),
  fsmCandidate: FSMModelInputSchema.nullable(),
  initialClarifications: z.array(
    z.object({
      group: z.string(),
      priority: PriorityLevelSchema,
      question: z.string(),
      whyAsked: z.string(),
      relatedTempIds: z.array(z.string()),
    })
  ),
});
export type LLMExtractionResult = z.infer<typeof LLMExtractionResultSchema>;

export const LLMResolutionProposalItemSchema = z.object({
  questionId: z.string().min(1),
  action: z.enum([
    "update_requirement",
    "add_requirement",
    "resolve_contradiction",
    "mark_not_applicable",
  ]),
  targetRequirementId: z.string().nullable(),
  updatedFields: z.object({
    title: z.string().nullable(),
    description: z.string().nullable(),
    status: RequirementStatusSchema.nullable(),
    priority: PriorityLevelSchema.nullable(),
    constraints: z.array(StructuredConstraintSchema).nullable(),
    acceptanceCriteria: z.array(z.string()).nullable(),
  }),
  rationale: z.string(),
});
export type LLMResolutionProposalItem = z.infer<
  typeof LLMResolutionProposalItemSchema
>;

export const LLMResolutionProposalResultSchema = z.object({
  proposals: z.array(LLMResolutionProposalItemSchema),
});
export type LLMResolutionProposalResult = z.infer<
  typeof LLMResolutionProposalResultSchema
>;
