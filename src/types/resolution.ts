import { z } from "zod";
import {
  ApprovalStatusSchema,
  PriorityLevelSchema,
  RequirementItemSchema,
} from "./rir";

export const ClarificationStatusSchema = z.enum([
  "open",
  "answered",
  "applied",
  "dismissed",
]);
export type ClarificationStatus = z.infer<typeof ClarificationStatusSchema>;

export const ClarificationQuestionSchema = z.object({
  id: z.string().min(1),
  group: z.string().min(1),
  priority: PriorityLevelSchema,
  question: z.string().min(1),
  whyAsked: z.string(),
  relatedRequirementIds: z.array(z.string()),
  relatedFindingIds: z.array(z.string()),
  relatedRuleIds: z.array(z.string()),
  status: ClarificationStatusSchema,
  clientAnswer: z.string().nullable(),
  answeredAt: z.string().nullable(),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const ProposedChangeActionSchema = z.enum([
  "update_requirement",
  "add_requirement",
  "resolve_contradiction",
  "mark_not_applicable",
]);
export type ProposedChangeAction = z.infer<typeof ProposedChangeActionSchema>;

export const ProposedRequirementChangeSchema = z.object({
  changeId: z.string().min(1),
  questionId: z.string().min(1),
  action: ProposedChangeActionSchema,
  targetRequirementId: z.string().nullable(),
  requiresApprovalOverride: z.boolean(),
  before: RequirementItemSchema.partial().nullable(),
  after: RequirementItemSchema.partial(),
  rationale: z.string(),
  decision: z.enum(["pending", "accepted", "rejected", "edited"]),
});
export type ProposedRequirementChange = z.infer<
  typeof ProposedRequirementChangeSchema
>;

export const AppliedResolutionDecisionSchema = z.object({
  changeId: z.string().min(1),
  decision: z.enum(["accepted", "rejected", "edited"]),
  action: ProposedChangeActionSchema,
  targetRequirementId: z.string().nullable(),
  requiresApprovalOverride: z.boolean(),
  approvalOverrideConfirmed: z.boolean().optional(),
  before: RequirementItemSchema.partial().nullable(),
  after: RequirementItemSchema.partial(),
  rationale: z.string(),
  editedRequirement: RequirementItemSchema.partial().optional(),
});
export type AppliedResolutionDecision = z.infer<
  typeof AppliedResolutionDecisionSchema
>;

export const ClosedLoopStepKeySchema = z.enum([
  "update_rir",
  "rerun_rules",
  "recalculate_domain_coverage",
  "rerun_constraint_and_dependency_checks",
  "rerun_supported_fsm_checks",
  "recalculate_risk_and_readiness",
  "update_explanations",
  "update_brief",
  "preserve_evidence_and_history",
]);
export type ClosedLoopStepKey = z.infer<typeof ClosedLoopStepKeySchema>;

export const ClosedLoopStepEntrySchema = z.object({
  stepNumber: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
    z.literal(7),
    z.literal(8),
    z.literal(9),
  ]),
  stepKey: ClosedLoopStepKeySchema,
  status: z.enum(["completed", "skipped"]),
  summary: z.string(),
});
export type ClosedLoopStepEntry = z.infer<typeof ClosedLoopStepEntrySchema>;

export const ClosedLoopStepTraceSchema = z.array(ClosedLoopStepEntrySchema);
export type ClosedLoopStepTrace = z.infer<typeof ClosedLoopStepTraceSchema>;

export const ResolutionHistoryEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string(),
  questionId: z.string(),
  question: z.string(),
  clientAnswer: z.string(),
  appliedChanges: z.array(AppliedResolutionDecisionSchema),
  trace: ClosedLoopStepTraceSchema,
});
export type ResolutionHistoryEntry = z.infer<
  typeof ResolutionHistoryEntrySchema
>;

export const ApprovalHistoryEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string(),
  requirementId: z.string(),
  previousStatus: ApprovalStatusSchema,
  newStatus: ApprovalStatusSchema,
  actorLabel: z.string(),
  note: z.string().nullable(),
});
export type ApprovalHistoryEntry = z.infer<typeof ApprovalHistoryEntrySchema>;
