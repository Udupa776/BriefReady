import {
  analyzeCoverage,
  evaluateQualityRules,
  evaluateSecurityRules,
} from "@/knowledge";
import type {
  AppliedResolutionDecision,
  ClosedLoopStepTrace,
  ProjectRecord,
  RequirementItem,
  ResolutionHistoryEntry,
  RIRDocument,
} from "@/types";
import { generateBriefFromParts } from "../brief/briefGenerator";
import { extractConstraints, scanVagueTerms } from "../compiler/classifier";
import { createRevisionSnapshot } from "../lifecycle/versioning";
import { calculateReadiness } from "../risk/readinessScorer";
import { assessRisks } from "../risk/riskEngine";
import { detectDeterministicContradictions } from "../verification/contradictionDetector";
import { analyzeDependencyGraph } from "../verification/dependencyGraph";
import { verifyFSMBehaviour } from "../verification/fsmVerifier";
import { runFullVerification } from "../verification/runVerification";

export class ClosedLoopApprovalError extends Error {
  readonly code = "APPROVAL_OVERRIDE_REQUIRED" as const;
  readonly affectedRequirementIds: string[];

  constructor(affectedRequirementIds: string[]) {
    super(
      `Human-approved requirement(s) [${affectedRequirementIds.join(", ")}] cannot be modified without explicit approvalOverrideConfirmed.`
    );
    this.name = "ClosedLoopApprovalError";
    this.affectedRequirementIds = affectedRequirementIds;
  }
}

function cloneRIR(rir: RIRDocument): RIRDocument {
  return JSON.parse(JSON.stringify(rir)) as RIRDocument;
}

function nextRequirementId(
  existing: RequirementItem[],
  type: RequirementItem["type"]
): string {
  const prefix = type === "non_functional" ? "NFR" : "FR";
  let maxNum = 0;
  for (const r of existing) {
    const m = r.id.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m?.[1]) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, "0")}`;
}

/**
 * Executes the 9-step closed-loop resolution workflow over a ProjectRecord,
 * enforcing the human approval override guard, updating RIR, re-running all
 * deterministic verification & KB rules, recalculating risks & readiness,
 * regenerating the brief, and preserving originalRequestText and revision history.
 */
export function runClosedLoopResolution(
  project: ProjectRecord,
  decisions: AppliedResolutionDecision[],
  extraContext?: {
    questionId?: string;
    question?: string;
    clientAnswer?: string;
  }
): { project: ProjectRecord; trace: ClosedLoopStepTrace } {
  const now = new Date().toISOString();
  const reqMap = new Map(project.rir.requirements.map((r) => [r.id, r]));

  // Approval Override Guard (never silently overwrite approved requirements)
  const blockedApprovedIds: string[] = [];
  for (const dec of decisions) {
    if (dec.decision === "rejected") continue;
    if (!dec.targetRequirementId) continue;
    const target = reqMap.get(dec.targetRequirementId);
    if (
      target &&
      target.approvalStatus === "approved" &&
      !dec.approvalOverrideConfirmed
    ) {
      blockedApprovedIds.push(target.id);
    }
  }

  if (blockedApprovedIds.length > 0) {
    throw new ClosedLoopApprovalError(Array.from(new Set(blockedApprovedIds)));
  }

  const trace: ClosedLoopStepTrace = [];
  const updatedRir = cloneRIR(project.rir);
  updatedRir.updatedAt = now;

  // Step 1: update_rir
  let appliedCount = 0;
  for (const dec of decisions) {
    if (dec.decision === "rejected") continue;
    const patch =
      dec.decision === "edited" && dec.editedRequirement
        ? { ...dec.after, ...dec.editedRequirement }
        : dec.after;

    if (
      (dec.action === "update_requirement" ||
        dec.action === "resolve_contradiction") &&
      dec.targetRequirementId
    ) {
      const idx = updatedRir.requirements.findIndex(
        (r) => r.id === dec.targetRequirementId
      );
      if (idx !== -1) {
        const existing = updatedRir.requirements[idx];
        if (existing) {
          const nextDescription = patch.description ?? existing.description;
          const nextConstraints =
            patch.constraints ??
            (patch.description
              ? extractConstraints(nextDescription, existing.id)
              : existing.constraints);
          const nextStatus = patch.status ?? "confirmed";
          const nextVague = scanVagueTerms(nextDescription);
          const nextAmbiguity =
            nextStatus === "confirmed" && nextVague.length === 0
              ? null
              : patch.ambiguityDetails !== undefined
                ? patch.ambiguityDetails
                : existing.ambiguityDetails;

          updatedRir.requirements[idx] = {
            ...existing,
            ...patch,
            id: existing.id,
            description: nextDescription,
            constraints: nextConstraints,
            status: nextStatus,
            ambiguityDetails: nextAmbiguity,
            approvalStatus:
              existing.approvalStatus === "approved"
                ? (patch.approvalStatus ?? "unreviewed")
                : (patch.approvalStatus ?? existing.approvalStatus),
            // Preserve original source provenance unless explicitly updated
            sourceQuote: existing.sourceQuote,
            sourceStartOffset: existing.sourceStartOffset,
            sourceEndOffset: existing.sourceEndOffset,
            version: existing.version + 1,
            updatedAt: now,
          };
          appliedCount++;
        }
      }
    } else if (dec.action === "add_requirement") {
      const reqType = patch.type ?? "functional";
      const newId = nextRequirementId(updatedRir.requirements, reqType);
      const description = patch.description ?? dec.rationale;
      const newReq: RequirementItem = {
        id: newId,
        title: patch.title && patch.title.length >= 3 ? patch.title : `Clarified Requirement ${newId}`,
        description,
        category: patch.category ?? "Clarification Derived",
        type: reqType,
        status: patch.status ?? "confirmed",
        origin: "clarification_derived_requirement",
        approvalStatus: "unreviewed",
        actor: patch.actor ?? null,
        action: patch.action ?? null,
        object: patch.object ?? null,
        preconditions: patch.preconditions ?? [],
        postconditions: patch.postconditions ?? [],
        conditions: patch.conditions ?? [],
        constraints:
          patch.constraints ?? extractConstraints(description, newId),
        dependencies: patch.dependencies ?? [],
        priority: patch.priority ?? "high",
        sourceQuote: null,
        sourceStartOffset: null,
        sourceEndOffset: null,
        acceptanceCriteria: patch.acceptanceCriteria ?? [],
        ambiguityDetails: null,
        riskReferences: [],
        clarificationReferences: extraContext?.questionId
          ? [extraContext.questionId]
          : [],
        stakeholderOwner: patch.stakeholderOwner ?? null,
        businessObjectiveIds: patch.businessObjectiveIds ?? [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      updatedRir.requirements.push(newReq);
      appliedCount++;
    } else if (dec.action === "mark_not_applicable" && dec.targetRequirementId) {
      const idx = updatedRir.requirements.findIndex(
        (r) => r.id === dec.targetRequirementId
      );
      if (idx !== -1) {
        const existing = updatedRir.requirements[idx];
        if (existing) {
          updatedRir.requirements[idx] = {
            ...existing,
            status: "confirmed",
            conditions: Array.from(
              new Set([...existing.conditions, "Marked not applicable by user"])
            ),
            version: existing.version + 1,
            updatedAt: now,
          };
          appliedCount++;
        }
      }
    }
  }

  // Update clarification statuses
  const pendingMap = new Map(
    project.pendingProposedChanges.map((p) => [p.changeId, p])
  );
  const appliedChangeIds = new Set(decisions.map((d) => d.changeId));
  const touchedQuestionIds = new Set<string>();
  if (extraContext?.questionId) touchedQuestionIds.add(extraContext.questionId);
  for (const dec of decisions) {
    const p = pendingMap.get(dec.changeId);
    if (p) touchedQuestionIds.add(p.questionId);
  }

  const updatedClarifications = project.clarifications.map((q) => {
    if (!touchedQuestionIds.has(q.id)) return q;
    const anyAccepted = decisions.some((d) => d.decision !== "rejected");
    return {
      ...q,
      status: anyAccepted ? ("applied" as const) : ("dismissed" as const),
      clientAnswer:
        extraContext?.questionId === q.id && extraContext.clientAnswer
          ? extraContext.clientAnswer
          : q.clientAnswer,
      answeredAt: q.answeredAt ?? now,
    };
  });

  trace.push({
    stepNumber: 1,
    stepKey: "update_rir",
    status: "completed",
    summary: `Applied ${appliedCount} requirement update(s) while preserving originalRequestText and source provenance.`,
  });

  // Step 2: rerun_rules
  const qualityRes = evaluateQualityRules(updatedRir);
  const securityRes = evaluateSecurityRules(updatedRir);
  trace.push({
    stepNumber: 2,
    stepKey: "rerun_rules",
    status: "completed",
    summary: `Re-evaluated ${qualityRes.ruleResults.length} quality rule(s) and ${securityRes.ruleResults.length} security rule(s).`,
  });

  // Step 3: recalculate_domain_coverage
  const coverageRes = analyzeCoverage(updatedRir);
  trace.push({
    stepNumber: 3,
    stepKey: "recalculate_domain_coverage",
    status: "completed",
    summary: `Recalculated ${updatedRir.domain} domain coverage (${coverageRes.coveragePercentage}% over ${coverageRes.applicableCount} applicable rule(s)).`,
  });

  // Step 4: rerun_constraint_and_dependency_checks
  const contradictionsRes = detectDeterministicContradictions(updatedRir);
  const depGraphRes = analyzeDependencyGraph(updatedRir);
  trace.push({
    stepNumber: 4,
    stepKey: "rerun_constraint_and_dependency_checks",
    status: "completed",
    summary: `Re-verified constraints (${contradictionsRes.deterministic.length} contradiction(s)) and dependencies (${depGraphRes.cycles.length} cycle(s)).`,
  });

  // Step 5: rerun_supported_fsm_checks
  const fsmRes = verifyFSMBehaviour(updatedRir);
  trace.push({
    stepNumber: 5,
    stepKey: "rerun_supported_fsm_checks",
    status: fsmRes.status === "unsupported" ? "skipped" : "completed",
    summary:
      fsmRes.status === "unsupported"
        ? "FSM verification skipped (no supported workflow model present)."
        : `Re-ran bounded FSM verification (status: ${fsmRes.status}).`,
  });

  // Step 7 & 6: Build full VerificationReport, assess risks & readiness
  const newVerification = runFullVerification(
    updatedRir,
    project.verification.contradictions.aiSemanticCandidates,
    project.verification.coverage.buckets.aiSuggestionsExtra
  );
  const newRisks = assessRisks(updatedRir, newVerification, project.risks);
  const newReadiness = calculateReadiness(
    updatedRir,
    newVerification,
    newRisks
  );

  trace.push({
    stepNumber: 6,
    stepKey: "recalculate_risk_and_readiness",
    status: "completed",
    summary: `Recalculated ${newRisks.length} risk item(s) and heuristic readiness score (${newReadiness.totalScore}/100, ${newReadiness.status}).`,
  });

  trace.push({
    stepNumber: 7,
    stepKey: "update_explanations",
    status: "completed",
    summary: `Updated ${newVerification.findings.length} explainability finding(s) and cleared verification staleness.`,
  });

  // Step 8: update_brief
  const newBrief = generateBriefFromParts({
    rir: updatedRir,
    verification: newVerification,
    risks: newRisks,
    readiness: newReadiness,
    clarifications: updatedClarifications,
    lastAnalysisMeta: project.lastAnalysisMeta,
    customNotes: project.brief.customNotes,
  });

  trace.push({
    stepNumber: 8,
    stepKey: "update_brief",
    status: "completed",
    summary: "Regenerated structured project brief from updated RIR, verification, risks, and readiness.",
  });

  // Step 9: preserve_evidence_and_history
  const nextSnapshotVersion =
    (project.revisions.at(-1)?.version ?? 0) + 1;
  const newSnapshot = createRevisionSnapshot(
    updatedRir,
    newReadiness.totalScore,
    newRisks.length,
    {
      version: nextSnapshotVersion,
      label: `Post-Resolution v${nextSnapshotVersion}`,
      author: "Closed-Loop Resolution",
    }
  );

  const historyEntry: ResolutionHistoryEntry = {
    id: `RES-${String(project.resolutionHistory.length + 1).padStart(3, "0")}`,
    timestamp: now,
    questionId:
      extraContext?.questionId ??
      Array.from(touchedQuestionIds)[0] ??
      "DIRECT-UPDATE",
    question:
      extraContext?.question ??
      updatedClarifications.find((q) => touchedQuestionIds.has(q.id))
        ?.question ??
      "Requirement resolution decision",
    clientAnswer:
      extraContext?.clientAnswer ??
      updatedClarifications.find((q) => touchedQuestionIds.has(q.id))
        ?.clientAnswer ??
      "Applied via review decision",
    appliedChanges: decisions,
    trace: [], // populated immediately below
  };

  trace.push({
    stepNumber: 9,
    stepKey: "preserve_evidence_and_history",
    status: "completed",
    summary: `Preserved originalRequestText, recorded RevisionSnapshot v${nextSnapshotVersion}, and logged ResolutionHistoryEntry ${historyEntry.id}.`,
  });

  historyEntry.trace = [...trace];

  const remainingPending = project.pendingProposedChanges.filter(
    (p) => !appliedChangeIds.has(p.changeId)
  );

  const updatedProject: ProjectRecord = {
    ...project,
    rir: updatedRir,
    verification: newVerification,
    risks: newRisks,
    readiness: newReadiness,
    clarifications: updatedClarifications,
    pendingProposedChanges: remainingPending,
    brief: newBrief,
    revisions: [...project.revisions, newSnapshot],
    resolutionHistory: [...project.resolutionHistory, historyEntry],
    updatedAt: now,
  };

  return {
    project: updatedProject,
    trace,
  };
}
