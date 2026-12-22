import { z } from "zod";
import type { RIRDocument } from "./rir";
import type { ScopeImpactReport } from "./lifecycle";
import type { VerificationReport } from "./verification";

/**
 * Round 3 Extension Interfaces & Hooks (R8).
 * Documented architectural hooks only — NOT implemented or exposed as live UI buttons in Round 2.
 */

export const Round3CapabilityStatusSchema = z.enum([
  "planned_round_3",
  "hook_defined_only",
]);
export type Round3CapabilityStatus = z.infer<
  typeof Round3CapabilityStatusSchema
>;

export interface RequirementToCodeTraceEntry {
  requirementId: string;
  targetFilePaths: string[];
  symbolNames: string[];
  coverageStatus: "unverified" | "matched" | "drifted";
  notes: string;
}

export interface RequirementToCodeVerifierHook {
  readonly capabilityId: "round3_req_to_code";
  readonly status: Round3CapabilityStatus;
  verifyCodeAlignment(input: {
    rir: RIRDocument;
    repositoryFiles: string[];
  }): Promise<RequirementToCodeTraceEntry[]>;
}

export interface SMTFormulaCheckResult {
  status: "sat" | "unsat" | "unknown" | "not_implemented";
  checkedConstraintIds: string[];
  counterexampleModel: Record<string, string | number | boolean> | null;
  solverNotes: string;
}

export interface SMTVerificationHook {
  readonly capabilityId: "round3_smt_verification";
  readonly status: Round3CapabilityStatus;
  checkConstraints(input: {
    rir: RIRDocument;
    verification: VerificationReport;
  }): Promise<SMTFormulaCheckResult>;
}

export interface PredictiveScopeImpactHook {
  readonly capabilityId: "round3_predictive_scope_impact";
  readonly status: Round3CapabilityStatus;
  predictImpact(input: {
    rir: RIRDocument;
    proposedChangeSummary: string;
    historicalDiffsCount: number;
  }): Promise<ScopeImpactReport & { confidenceNote: string }>;
}
