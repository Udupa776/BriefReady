import { z } from "zod";

export const ProjectDomainSchema = z.enum([
  "ecommerce",
  "healthcare",
  "education",
  "banking_finance",
  "booking_reservation",
  "general_web",
  "unsupported",
]);
export type ProjectDomain = z.infer<typeof ProjectDomainSchema>;

export const RequirementTypeSchema = z.enum(["functional", "non_functional"]);
export type RequirementType = z.infer<typeof RequirementTypeSchema>;

export const RequirementStatusSchema = z.enum([
  "confirmed",
  "ambiguous",
  "missing",
  "conflicting",
]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const RequirementOriginSchema = z.enum([
  "explicit_client_requirement",
  "ai_inferred_assumption",
  "human_added_requirement",
  "clarification_derived_requirement",
]);
export type RequirementOrigin = z.infer<typeof RequirementOriginSchema>;

export const REQUIREMENT_ORIGIN_LABELS: Record<RequirementOrigin, string> = {
  explicit_client_requirement: "Explicit Client Requirement",
  ai_inferred_assumption: "AI-Inferred Assumption",
  human_added_requirement: "Human-Added Requirement",
  clarification_derived_requirement: "Clarification-Derived Requirement",
};

export const ApprovalStatusSchema = z.enum([
  "unreviewed",
  "approved",
  "rejected",
  "needs_revision",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const PriorityLevelSchema = z.enum([
  "critical",
  "high",
  "medium",
  "low",
]);
export type PriorityLevel = z.infer<typeof PriorityLevelSchema>;

export const StructuredConstraintCategorySchema = z.enum([
  "numeric",
  "authentication",
  "authorization",
  "deadline",
  "action_policy",
  "behavioural",
  "data",
]);
export type StructuredConstraintCategory = z.infer<
  typeof StructuredConstraintCategorySchema
>;

export const StructuredConstraintOperatorSchema = z.enum([
  "<=",
  ">=",
  "==",
  "<",
  ">",
  "required",
  "prohibited",
  "allowed",
]);
export type StructuredConstraintOperator = z.infer<
  typeof StructuredConstraintOperatorSchema
>;

export const StructuredConstraintSchema = z.object({
  id: z.string().min(1),
  subject: z.string().min(1),
  category: StructuredConstraintCategorySchema,
  operator: StructuredConstraintOperatorSchema.optional(),
  value: z.union([z.string(), z.number()]).optional(),
  unit: z.string().optional(),
  rawText: z.string(),
});
export type StructuredConstraint = z.infer<typeof StructuredConstraintSchema>;

export const AmbiguityDetailsSchema = z.object({
  vagueTerms: z.array(z.string()),
  whyInsufficient: z.string(),
  missingMeasurableInfo: z.array(z.string()),
});
export type AmbiguityDetails = z.infer<typeof AmbiguityDetailsSchema>;

export const RequirementItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(3),
  description: z.string(),
  category: z.string(),
  type: RequirementTypeSchema,
  status: RequirementStatusSchema,
  origin: RequirementOriginSchema,
  approvalStatus: ApprovalStatusSchema.default("unreviewed"),
  actor: z.string().nullable(),
  action: z.string().nullable(),
  object: z.string().nullable(),
  preconditions: z.array(z.string()),
  postconditions: z.array(z.string()),
  conditions: z.array(z.string()),
  constraints: z.array(StructuredConstraintSchema),
  dependencies: z.array(z.string()),
  priority: PriorityLevelSchema,
  sourceQuote: z.string().nullable(),
  sourceStartOffset: z.number().int().nonnegative().nullable(),
  sourceEndOffset: z.number().int().nonnegative().nullable(),
  acceptanceCriteria: z.array(z.string()),
  ambiguityDetails: AmbiguityDetailsSchema.nullable(),
  riskReferences: z.array(z.string()),
  clarificationReferences: z.array(z.string()),
  stakeholderOwner: z.string().nullable(),
  businessObjectiveIds: z.array(z.string()),
  version: z.number().int().positive(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RequirementItem = z.infer<typeof RequirementItemSchema>;

export const FSMTransitionInputSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  event: z.string().min(1),
  to: z.string().min(1),
  guard: z.string().nullable(),
  linkedRequirementId: z.string().nullable(),
});
export type FSMTransitionInput = z.infer<typeof FSMTransitionInputSchema>;

export const FSMConstraintInputSchema = z.object({
  state: z.string().min(1),
  forbiddenCondition: z.string().min(1),
  linkedRequirementId: z.string().nullable(),
});
export type FSMConstraintInput = z.infer<typeof FSMConstraintInputSchema>;

export const FSMModelInputSchema = z.object({
  states: z.array(z.string()),
  initialState: z.string(),
  goalStates: z.array(z.string()),
  transitions: z.array(FSMTransitionInputSchema),
  constraints: z.array(FSMConstraintInputSchema),
});
export type FSMModelInput = z.infer<typeof FSMModelInputSchema>;

export const BusinessObjectiveSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  linkedRequirementIds: z.array(z.string()),
});
export type BusinessObjective = z.infer<typeof BusinessObjectiveSchema>;

export const StakeholderSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  ownedRequirementIds: z.array(z.string()),
});
export type Stakeholder = z.infer<typeof StakeholderSchema>;

export const AssumptionItemSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  origin: z.enum(["ai_inferred_assumption", "human_added_requirement"]),
  rationales: z.string(),
  linkedRequirementIds: z.array(z.string()),
  acceptedByHuman: z.boolean(),
});
export type AssumptionItem = z.infer<typeof AssumptionItemSchema>;

export const DeliverableItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  completed: z.boolean(),
  linkedRequirementIds: z.array(z.string()),
});
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;

export const RIRDocumentSchema = z.object({
  rirVersion: z.literal("1.0.0"),
  projectId: z.string().min(1),
  projectTitle: z.string().min(1),
  summary: z.string(),
  domain: ProjectDomainSchema,
  detectedCapabilities: z.array(z.string()),
  businessObjectives: z.array(BusinessObjectiveSchema),
  targetUsers: z.array(z.string()),
  stakeholders: z.array(StakeholderSchema),
  originalRequestText: z.string(),
  requirements: z.array(RequirementItemSchema),
  assumptions: z.array(AssumptionItemSchema),
  deliverables: z.array(DeliverableItemSchema),
  fsmCandidate: FSMModelInputSchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RIRDocument = z.infer<typeof RIRDocumentSchema>;
