import { z } from "zod";
import {
  GeneratedBriefSchema,
  ProjectRecordSchema,
} from "./lifecycle";
import {
  AnalysisExecutionMetaSchema,
  LLMProviderIdSchema,
} from "./llm";
import {
  AppliedResolutionDecisionSchema,
  ClarificationQuestionSchema,
  ClosedLoopStepTraceSchema,
  ProposedRequirementChangeSchema,
} from "./resolution";
import { RIRDocumentSchema } from "./rir";
import { ReadinessBreakdownSchema, RiskItemSchema } from "./risk";
import { VerificationReportSchema } from "./verification";

export const ApiErrorCodeSchema = z.enum([
  "VALIDATION_ERROR",
  "PAYLOAD_TOO_LARGE",
  "RATE_LIMITED",
  "APPROVAL_OVERRIDE_REQUIRED",
  "CONSENT_REQUIRED",
  "STORAGE_UNAVAILABLE",
  "NOT_FOUND",
  "INTERNAL_ERROR",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorResponseSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  timestamp: z.string(),
  llm: z.object({
    configuredPrimary: z.enum(["groq", "gemini"]),
    groqConfigured: z.boolean(),
    groqModel: z.string(),
    geminiConfigured: z.boolean(),
    geminiModel: z.string(),
    fallbackEnabled: z.boolean(),
    deterministicFallbackEnabled: z.boolean(),
  }),
  persistence: z.object({
    supabaseConfigured: z.boolean(),
    localFallbackAvailable: z.literal(true),
  }),
  limits: z.object({
    maxInputChars: z.number().int().positive(),
    rateLimitPerMinute: z.number().int().positive(),
  }),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const AnalyzeRequestSchema = z.object({
  rawText: z
    .string()
    .transform((v) => v.trim())
    .pipe(z.string().min(1, "Client requirement text cannot be empty.").max(50000)),
  projectName: z.string().trim().max(200).optional(),
  redactSensitiveData: z.boolean().optional().default(false),
  externalAiConsent: z.boolean().optional().default(false),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalyzeResponseSchema = z.object({
  project: ProjectRecordSchema,
  meta: AnalysisExecutionMetaSchema,
});
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const VerifyRequestSchema = z.object({
  rir: RIRDocumentSchema,
  clarifications: z.array(ClarificationQuestionSchema).optional(),
  existingRisks: z.array(RiskItemSchema).optional(),
  lastAnalysisMeta: AnalysisExecutionMetaSchema.optional(),
  customNotes: z.string().optional(),
});
export type VerifyRequest = z.infer<typeof VerifyRequestSchema>;

export const VerifyResponseSchema = z.object({
  verification: VerificationReportSchema,
  risks: z.array(RiskItemSchema),
  readiness: ReadinessBreakdownSchema,
  brief: GeneratedBriefSchema,
});
export type VerifyResponse = z.infer<typeof VerifyResponseSchema>;

export const ClarificationAnswerInputSchema = z.object({
  questionId: z.string().min(1),
  answer: z.string().trim().min(1),
});
export type ClarificationAnswerInput = z.infer<
  typeof ClarificationAnswerInputSchema
>;

export const ResolveRequestSchema = z.object({
  project: ProjectRecordSchema,
  answers: z.array(ClarificationAnswerInputSchema).optional(),
  applyDecisions: z.array(AppliedResolutionDecisionSchema).optional(),
  pendingChanges: z.array(ProposedRequirementChangeSchema).optional(),
  externalAiConsent: z.boolean().optional().default(false),
});
export type ResolveRequest = z.infer<typeof ResolveRequestSchema>;

export const ResolveResponseSchema = z.object({
  project: ProjectRecordSchema,
  proposedChanges: z.array(ProposedRequirementChangeSchema).optional(),
  closedLoopTrace: ClosedLoopStepTraceSchema.optional(),
  providerUsed: LLMProviderIdSchema.optional(),
});
export type ResolveResponse = z.infer<typeof ResolveResponseSchema>;

export const RisksRequestSchema = z.object({
  rir: RIRDocumentSchema,
  verification: VerificationReportSchema,
  existingRisks: z.array(RiskItemSchema).optional(),
});
export type RisksRequest = z.infer<typeof RisksRequestSchema>;

export const RisksResponseSchema = z.object({
  risks: z.array(RiskItemSchema),
  readiness: ReadinessBreakdownSchema,
});
export type RisksResponse = z.infer<typeof RisksResponseSchema>;

export const BriefRequestSchema = z.object({
  project: ProjectRecordSchema,
  format: z.enum(["json", "markdown", "text"]).optional().default("json"),
});
export type BriefRequest = z.infer<typeof BriefRequestSchema>;

export const BriefResponseSchema = z.object({
  brief: GeneratedBriefSchema,
  formatted: z.string().optional(),
});
export type BriefResponse = z.infer<typeof BriefResponseSchema>;

export const SaveProjectRequestSchema = z.object({
  project: ProjectRecordSchema,
  cloudStorageConsent: z.boolean().optional().default(false),
});
export type SaveProjectRequest = z.infer<typeof SaveProjectRequestSchema>;

export const ProjectSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  domain: RIRDocumentSchema.shape.domain,
  readinessScore: z.number(),
  riskCount: z.number().int().nonnegative(),
  requirementCount: z.number().int().nonnegative(),
  updatedAt: z.string(),
});
export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;
