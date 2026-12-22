import { z } from "zod";
import { AnalysisExecutionMetaSchema, AnalysisModeSchema, LLMProviderIdSchema } from "./llm";
import {
  AppliedResolutionDecisionSchema,
  ApprovalHistoryEntrySchema,
  ClarificationQuestionSchema,
  ProposedRequirementChangeSchema,
  ResolutionHistoryEntrySchema,
} from "./resolution";
import {
  AssumptionItemSchema,
  BusinessObjectiveSchema,
  DeliverableItemSchema,
  RequirementItemSchema,
  RIRDocumentSchema,
} from "./rir";
import { ReadinessBreakdownSchema, RiskItemSchema } from "./risk";
import { VerificationReportSchema } from "./verification";

export const RevisionSnapshotSchema = z.object({
  version: z.number().int().positive(),
  label: z.string(),
  createdAt: z.string(),
  author: z.string(),
  rirSnapshot: RIRDocumentSchema,
  readinessScore: z.number().min(0).max(100),
  riskCount: z.number().int().nonnegative(),
});
export type RevisionSnapshot = z.infer<typeof RevisionSnapshotSchema>;

export const ModifiedRequirementDiffSchema = z.object({
  requirementId: z.string(),
  changedFields: z.array(z.string()),
  before: RequirementItemSchema.partial(),
  after: RequirementItemSchema.partial(),
});
export type ModifiedRequirementDiff = z.infer<
  typeof ModifiedRequirementDiffSchema
>;

export const VersionDiffSchema = z.object({
  fromVersion: z.number().int().positive(),
  toVersion: z.number().int().positive(),
  added: z.array(RequirementItemSchema),
  removed: z.array(RequirementItemSchema),
  modified: z.array(ModifiedRequirementDiffSchema),
});
export type VersionDiff = z.infer<typeof VersionDiffSchema>;

export const ScopeImpactReportSchema = z.object({
  changedRequirementIds: z.array(z.string()),
  directlyImpactedIds: z.array(z.string()),
  transitivelyImpactedIds: z.array(z.string()),
  impactedDeliverables: z.array(z.string()),
  impactedObjectives: z.array(z.string()),
  readinessDeltaEstimate: z.number(),
  summary: z.string(),
});
export type ScopeImpactReport = z.infer<typeof ScopeImpactReportSchema>;

export const WhatIfScenarioResultSchema = z.object({
  scenarioLabel: z.string(),
  mutationDescription: z.string(),
  baselineReadiness: z.number().min(0).max(100),
  simulatedReadiness: z.number().min(0).max(100),
  readinessDelta: z.number(),
  baselineRiskCount: z.number().int().nonnegative(),
  simulatedRiskCount: z.number().int().nonnegative(),
  newlyResolvedFindings: z.array(z.string()),
  newlyIntroducedRisks: z.array(z.string()),
});
export type WhatIfScenarioResult = z.infer<typeof WhatIfScenarioResultSchema>;

export const GeneratedBriefAcceptanceCriteriaSchema = z.object({
  requirementId: z.string(),
  criteria: z.array(z.string()),
});
export type GeneratedBriefAcceptanceCriteria = z.infer<
  typeof GeneratedBriefAcceptanceCriteriaSchema
>;

export const GeneratedBriefMetadataSchema = z.object({
  generatedAt: z.string(),
  providerUsed: LLMProviderIdSchema,
  analysisMode: AnalysisModeSchema,
  isVerificationStale: z.boolean(),
  rirVersion: z.string(),
});
export type GeneratedBriefMetadata = z.infer<
  typeof GeneratedBriefMetadataSchema
>;

export const GeneratedBriefSchema = z.object({
  projectTitle: z.string(),
  summary: z.string(),
  businessObjectives: z.array(BusinessObjectiveSchema),
  targetUsers: z.array(z.string()),
  originalRequestText: z.string(),
  confirmedRequirements: z.array(RequirementItemSchema),
  functionalRequirements: z.array(RequirementItemSchema),
  nonFunctionalRequirements: z.array(RequirementItemSchema),
  ambiguousRequirements: z.array(RequirementItemSchema),
  conflictingRequirements: z.array(RequirementItemSchema),
  missingDecisions: z.array(RequirementItemSchema),
  assumptions: z.array(AssumptionItemSchema),
  deliverables: z.array(DeliverableItemSchema),
  acceptanceCriteria: z.array(GeneratedBriefAcceptanceCriteriaSchema),
  openClarifications: z.array(ClarificationQuestionSchema),
  risks: z.array(RiskItemSchema),
  readiness: ReadinessBreakdownSchema,
  customNotes: z.string(),
  metadata: GeneratedBriefMetadataSchema,
});
export type GeneratedBrief = z.infer<typeof GeneratedBriefSchema>;

export const ProjectRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  rir: RIRDocumentSchema,
  verification: VerificationReportSchema,
  risks: z.array(RiskItemSchema),
  readiness: ReadinessBreakdownSchema,
  clarifications: z.array(ClarificationQuestionSchema),
  pendingProposedChanges: z.array(ProposedRequirementChangeSchema),
  brief: GeneratedBriefSchema,
  revisions: z.array(RevisionSnapshotSchema),
  resolutionHistory: z.array(ResolutionHistoryEntrySchema),
  approvalHistory: z.array(ApprovalHistoryEntrySchema),
  lastAnalysisMeta: AnalysisExecutionMetaSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProjectRecord = z.infer<typeof ProjectRecordSchema>;

export type AppliedResolutionDecisionRef = z.infer<
  typeof AppliedResolutionDecisionSchema
>;
