// Compiler
export { segmentText } from "./compiler/segmenter";
export {
  locateSourceQuote,
  type SourceQuoteLocation,
} from "./compiler/offsetMatcher";
export {
  CANONICAL_VAGUE_TERMS,
  scanVagueTerms,
  buildAmbiguityDetails,
  classifyRequirementType,
  inferRequirementCategory,
  inferPriority,
  extractActorActionObject,
  extractConstraints,
  extractRequirementLabelAndDependencies,
  inferDomainAndCapabilities,
} from "./compiler/classifier";
export { compileToRIR } from "./compiler/rirCompiler";

// Verification
export { verifyEvidence } from "./verification/evidenceVerifier";
export { detectDeterministicContradictions } from "./verification/contradictionDetector";
export { analyzeDependencyGraph } from "./verification/dependencyGraph";
export { verifyFSMBehaviour } from "./verification/fsmVerifier";
export { simulateInterpretations } from "./verification/simulator";
export { runFullVerification } from "./verification/runVerification";

// Risk & Readiness
export { assessRisks, summarizeRisks } from "./risk/riskEngine";
export { calculateReadiness } from "./risk/readinessScorer";

// Closed-loop resolution
export {
  runClosedLoopResolution,
  ClosedLoopApprovalError,
} from "./resolution/closedLoop";

// Lifecycle
export {
  createRevisionSnapshot,
  diffRevisions,
} from "./lifecycle/versioning";
export { analyzeScopeImpact } from "./lifecycle/impactAnalysis";
export {
  runWhatIfSimulation,
  type WhatIfMutation,
} from "./lifecycle/whatIf";

// Brief generation
export {
  generateBriefFromParts,
  generateBrief,
  formatBriefMarkdown,
  formatBriefPlainText,
  type GenerateBriefPartsInput,
} from "./brief/briefGenerator";
