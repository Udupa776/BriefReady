import { z } from "zod";
import {
  ContradictionDetailSchema,
  ExplainabilityPayloadSchema,
} from "./findings";
import { DomainCoverageReportSchema } from "./knowledge";
import {
  PriorityLevelSchema,
  RequirementOriginSchema,
  RequirementStatusSchema,
} from "./rir";

export const EvidenceVerificationStatusSchema = z.enum([
  "exact_match",
  "substring_realigned",
  "missing_evidence",
  "unsupported_quotation",
]);
export type EvidenceVerificationStatus = z.infer<
  typeof EvidenceVerificationStatusSchema
>;

export const EvidenceVerificationItemSchema = z.object({
  requirementId: z.string(),
  origin: RequirementOriginSchema,
  quote: z.string().nullable(),
  claimedStart: z.number().int().nonnegative().nullable(),
  claimedEnd: z.number().int().nonnegative().nullable(),
  actualStart: z.number().int().nonnegative().nullable(),
  actualEnd: z.number().int().nonnegative().nullable(),
  status: EvidenceVerificationStatusSchema,
  note: z.string(),
});
export type EvidenceVerificationItem = z.infer<
  typeof EvidenceVerificationItemSchema
>;

export const EvidenceVerificationResultSchema = z.object({
  totalChecked: z.number().int().nonnegative(),
  validExactMatches: z.number().int().nonnegative(),
  offsetMismatches: z.number().int().nonnegative(),
  unsupportedClaims: z.number().int().nonnegative(),
  items: z.array(EvidenceVerificationItemSchema),
  methodologyNote: z.string(),
});
export type EvidenceVerificationResult = z.infer<
  typeof EvidenceVerificationResultSchema
>;

export const DependencyNodeSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: RequirementStatusSchema,
  priority: PriorityLevelSchema,
  inCycle: z.boolean(),
  isMissingTarget: z.boolean(),
  isHighRisk: z.boolean(),
  impactCount: z.number().int().nonnegative(),
});
export type DependencyNode = z.infer<typeof DependencyNodeSchema>;

export const DependencyEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  isCyclic: z.boolean(),
  isMissingTarget: z.boolean(),
});
export type DependencyEdge = z.infer<typeof DependencyEdgeSchema>;

export const MissingDependencySchema = z.object({
  sourceId: z.string(),
  missingTargetId: z.string(),
});
export type MissingDependency = z.infer<typeof MissingDependencySchema>;

export const DependencyGraphResultSchema = z.object({
  nodes: z.array(DependencyNodeSchema),
  edges: z.array(DependencyEdgeSchema),
  cycles: z.array(z.array(z.string())),
  topologicalOrder: z.array(z.string()).nullable(),
  missingDependencies: z.array(MissingDependencySchema),
  impactMap: z.record(z.string(), z.array(z.string())),
});
export type DependencyGraphResult = z.infer<typeof DependencyGraphResultSchema>;

export const FSMVerificationStatusSchema = z.enum([
  "verified_pass",
  "verified_failure",
  "inconclusive",
  "unsupported",
]);
export type FSMVerificationStatus = z.infer<typeof FSMVerificationStatusSchema>;

export const FSMFailureTypeSchema = z.enum([
  "unreachable_goal",
  "dead_end_state",
  "blocked_workflow",
  "violated_constraint",
  "incompatible_precondition",
]);
export type FSMFailureType = z.infer<typeof FSMFailureTypeSchema>;

export const CounterexampleStepSchema = z.object({
  step: z.number().int().nonnegative(),
  state: z.string(),
  event: z.string().nullable(),
  nextState: z.string().nullable(),
  note: z.string(),
});
export type CounterexampleStep = z.infer<typeof CounterexampleStepSchema>;

export const FSMFailureSchema = z.object({
  type: FSMFailureTypeSchema,
  description: z.string(),
  affectedRequirementIds: z.array(z.string()),
  counterexample: z.array(CounterexampleStepSchema),
  suggestedClarification: z.string(),
});
export type FSMFailure = z.infer<typeof FSMFailureSchema>;

export const FSMVerifiedTransitionSchema = z.object({
  id: z.string(),
  from: z.string(),
  event: z.string(),
  to: z.string(),
  guard: z.string().optional(),
  blockedByRequirementId: z.string().optional(),
});
export type FSMVerifiedTransition = z.infer<typeof FSMVerifiedTransitionSchema>;

export const FSMVerifiedModelSchema = z.object({
  states: z.array(z.string()),
  initialState: z.string(),
  goalStates: z.array(z.string()),
  transitions: z.array(FSMVerifiedTransitionSchema),
});
export type FSMVerifiedModel = z.infer<typeof FSMVerifiedModelSchema>;

export const FSMBoundsSchema = z.object({
  maxStates: z.number().int().positive(),
  maxDepth: z.number().int().positive(),
  exploredStates: z.number().int().nonnegative(),
  exploredTransitions: z.number().int().nonnegative(),
  truncated: z.boolean(),
});
export type FSMBounds = z.infer<typeof FSMBoundsSchema>;

export const FSMVerificationResultSchema = z.object({
  status: FSMVerificationStatusSchema,
  reason: z.string(),
  bounds: FSMBoundsSchema,
  model: FSMVerifiedModelSchema.nullable(),
  failures: z.array(FSMFailureSchema),
});
export type FSMVerificationResult = z.infer<typeof FSMVerificationResultSchema>;

export const InterpretationOptionSchema = z.object({
  label: z.string(),
  assumption: z.string(),
  downstreamImpact: z.string(),
  affectedRequirementIds: z.array(z.string()),
  estimatedRiskDelta: z.string(),
});
export type InterpretationOption = z.infer<typeof InterpretationOptionSchema>;

export const InterpretationScenarioSchema = z.object({
  requirementId: z.string(),
  vagueTerm: z.string(),
  interpretations: z.array(InterpretationOptionSchema),
});
export type InterpretationScenario = z.infer<
  typeof InterpretationScenarioSchema
>;

export const InterpretationSimulationResultSchema = z.object({
  isHypothetical: z.literal(true),
  scenarios: z.array(InterpretationScenarioSchema),
});
export type InterpretationSimulationResult = z.infer<
  typeof InterpretationSimulationResultSchema
>;

export const VerificationReportSchema = z.object({
  verifiedAt: z.string(),
  isVerificationStale: z.boolean(),
  staleReason: z.string().nullable(),
  evidence: EvidenceVerificationResultSchema,
  contradictions: z.object({
    deterministic: z.array(ContradictionDetailSchema),
    aiSemanticCandidates: z.array(ContradictionDetailSchema),
  }),
  dependencyGraph: DependencyGraphResultSchema,
  fsm: FSMVerificationResultSchema,
  interpretationSimulation: InterpretationSimulationResultSchema,
  coverage: DomainCoverageReportSchema,
  findings: z.array(ExplainabilityPayloadSchema),
});
export type VerificationReport = z.infer<typeof VerificationReportSchema>;
