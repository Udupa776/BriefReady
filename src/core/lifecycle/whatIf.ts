import type {
  PriorityLevel,
  ProjectRecord,
  RequirementItem,
  RequirementStatus,
  RequirementType,
  RIRDocument,
  WhatIfScenarioResult,
} from "@/types";
import { calculateReadiness } from "../risk/readinessScorer";
import { assessRisks } from "../risk/riskEngine";
import { runFullVerification } from "../verification/runVerification";

export type WhatIfMutation =
  | {
      type: "resolve_ambiguity";
      requirementId: string;
      acceptanceCriteria?: string[];
      description?: string;
    }
  | {
      type: "resolve_contradiction";
      requirementId: string;
      removeConstraintIds?: string[];
      newStatus?: RequirementStatus;
    }
  | {
      type: "approve_requirement";
      requirementId: string;
    }
  | {
      type: "approve_all";
    }
  | {
      type: "drop_requirement";
      requirementId: string;
    }
  | {
      type: "add_requirement";
      title: string;
      description: string;
      requirementType?: RequirementType;
      priority?: PriorityLevel;
      acceptanceCriteria?: string[];
    };

function cloneRIR(rir: RIRDocument): RIRDocument {
  return JSON.parse(JSON.stringify(rir)) as RIRDocument;
}

/**
 * Runs a deterministic side-effect-free What-If simulation over a cloned RIR
 * and compares baseline vs simulated verification, risks, and readiness.
 */
export function runWhatIfSimulation(
  project: ProjectRecord,
  mutation: WhatIfMutation
): WhatIfScenarioResult {
  const simulatedRir = cloneRIR(project.rir);
  const now = new Date().toISOString();
  let scenarioLabel = "What-If Simulation";
  let mutationDescription = "";

  switch (mutation.type) {
    case "resolve_ambiguity": {
      scenarioLabel = `Resolve ambiguity on ${mutation.requirementId}`;
      mutationDescription = `Clarify ${mutation.requirementId} with measurable acceptance criteria and mark status confirmed.`;
      simulatedRir.requirements = simulatedRir.requirements.map((r) => {
        if (r.id !== mutation.requirementId) return r;
        const criteria =
          mutation.acceptanceCriteria && mutation.acceptanceCriteria.length > 0
            ? mutation.acceptanceCriteria
            : ["Simulated measurable SLA / acceptance threshold verified."];
        return {
          ...r,
          description: mutation.description ?? r.description,
          status: "confirmed",
          ambiguityDetails: null,
          acceptanceCriteria: criteria,
          version: r.version + 1,
          updatedAt: now,
        };
      });
      break;
    }

    case "resolve_contradiction": {
      scenarioLabel = `Resolve contradiction on ${mutation.requirementId}`;
      mutationDescription = `Update ${mutation.requirementId} constraints to remove conflicting policy/bound.`;
      simulatedRir.requirements = simulatedRir.requirements.map((r) => {
        if (r.id !== mutation.requirementId) return r;
        const removeSet = new Set(mutation.removeConstraintIds ?? []);
        return {
          ...r,
          status: mutation.newStatus ?? "confirmed",
          constraints:
            removeSet.size > 0
              ? r.constraints.filter((c) => !removeSet.has(c.id))
              : [],
          version: r.version + 1,
          updatedAt: now,
        };
      });
      break;
    }

    case "approve_requirement": {
      scenarioLabel = `Approve ${mutation.requirementId}`;
      mutationDescription = `Simulate human approval of ${mutation.requirementId}.`;
      simulatedRir.requirements = simulatedRir.requirements.map((r) =>
        r.id === mutation.requirementId
          ? { ...r, approvalStatus: "approved", updatedAt: now }
          : r
      );
      break;
    }

    case "approve_all": {
      scenarioLabel = "Approve all requirements";
      mutationDescription =
        "Simulate explicit human approval across all requirements.";
      simulatedRir.requirements = simulatedRir.requirements.map((r) => ({
        ...r,
        approvalStatus: "approved",
        updatedAt: now,
      }));
      break;
    }

    case "drop_requirement": {
      scenarioLabel = `Drop ${mutation.requirementId}`;
      mutationDescription = `Remove ${mutation.requirementId} and its dependency edges from scope.`;
      simulatedRir.requirements = simulatedRir.requirements
        .filter((r) => r.id !== mutation.requirementId)
        .map((r) => ({
          ...r,
          dependencies: r.dependencies.filter(
            (d) => d !== mutation.requirementId
          ),
        }));
      break;
    }

    case "add_requirement": {
      const reqType = mutation.requirementType ?? "functional";
      const prefix = reqType === "non_functional" ? "NFR" : "FR";
      const nextNum = simulatedRir.requirements.length + 1;
      const newId = `${prefix}-${String(nextNum).padStart(3, "0")}`;
      scenarioLabel = `Add ${newId}: ${mutation.title}`;
      mutationDescription = `Simulate adding "${mutation.title}" (${reqType}) to project scope.`;
      const newItem: RequirementItem = {
        id: newId,
        title: mutation.title,
        description: mutation.description,
        category: "Simulated Scope",
        type: reqType,
        status: "confirmed",
        origin: "human_added_requirement",
        approvalStatus: "unreviewed",
        actor: null,
        action: null,
        object: null,
        preconditions: [],
        postconditions: [],
        conditions: [],
        constraints: [],
        dependencies: [],
        priority: mutation.priority ?? "medium",
        sourceQuote: null,
        sourceStartOffset: null,
        sourceEndOffset: null,
        acceptanceCriteria: mutation.acceptanceCriteria ?? [],
        ambiguityDetails: null,
        riskReferences: [],
        clarificationReferences: [],
        stakeholderOwner: null,
        businessObjectiveIds: [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      simulatedRir.requirements.push(newItem);
      break;
    }
  }

  const simulatedVerification = runFullVerification(simulatedRir);
  const simulatedRisks = assessRisks(
    simulatedRir,
    simulatedVerification,
    project.risks
  );
  const simulatedReadinessObj = calculateReadiness(
    simulatedRir,
    simulatedVerification,
    simulatedRisks
  );

  const baselineFindingTitles = new Set(
    project.verification.findings.map((f) => `${f.classification}::${f.title}`)
  );
  const simulatedFindingTitles = new Set(
    simulatedVerification.findings.map((f) => `${f.classification}::${f.title}`)
  );

  const newlyResolvedFindings = project.verification.findings
    .filter(
      (f) => !simulatedFindingTitles.has(`${f.classification}::${f.title}`)
    )
    .map((f) => f.title);

  const baselineRiskKeys = new Set(project.risks.map((r) => r.riskKey));
  const newlyIntroducedRisks = simulatedRisks
    .filter((r) => !baselineRiskKeys.has(r.riskKey))
    .map((r) => r.title);

  const baselineReadiness = project.readiness.totalScore;
  const simulatedReadiness = simulatedReadinessObj.totalScore;
  // Also prevent unused var warning if baselineFindingTitles is kept for future diffing
  void baselineFindingTitles;

  return {
    scenarioLabel,
    mutationDescription,
    baselineReadiness,
    simulatedReadiness,
    readinessDelta: simulatedReadiness - baselineReadiness,
    baselineRiskCount: project.risks.length,
    simulatedRiskCount: simulatedRisks.length,
    newlyResolvedFindings,
    newlyIntroducedRisks,
  };
}
