import { NextResponse } from "next/server";
import { runClosedLoopResolution } from "@/core";
import { LLMProviderManager } from "@/lib/llm/manager";
import { apiErrorResponse, enforceRateLimit } from "@/lib/security/rateLimit";
import {
  AppliedResolutionDecision,
  ClarificationQuestion,
  ProjectRecord,
  ProposedRequirementChange,
  RequirementItem,
  ResolveRequestSchema,
  ResolveResponse,
} from "@/types";

function buildProposedChanges(
  project: ProjectRecord,
  answers: { questionId: string; answer: string }[],
  proposals: Array<{
    questionId: string;
    action: ProposedRequirementChange["action"];
    targetRequirementId: string | null;
    updatedFields: {
      title: string | null;
      description: string | null;
      status: RequirementItem["status"] | null;
      priority: RequirementItem["priority"] | null;
      constraints: RequirementItem["constraints"] | null;
      acceptanceCriteria: string[] | null;
    };
    rationale: string;
  }>
): ProposedRequirementChange[] {
  const answerMap = new Map(answers.map((a) => [a.questionId, a.answer]));

  return proposals.map((prop, idx) => {
    const targetReq = prop.targetRequirementId
      ? project.rir.requirements.find((r) => r.id === prop.targetRequirementId) ??
        null
      : null;

    const requiresApprovalOverride =
      targetReq !== null && targetReq.approvalStatus === "approved";

    const before: Partial<RequirementItem> | null = targetReq
      ? {
          id: targetReq.id,
          title: targetReq.title,
          description: targetReq.description,
          status: targetReq.status,
          priority: targetReq.priority,
          constraints: targetReq.constraints,
          acceptanceCriteria: targetReq.acceptanceCriteria,
        }
      : null;

    const after: Partial<RequirementItem> = {
      ...(prop.updatedFields.title !== null
        ? { title: prop.updatedFields.title }
        : {}),
      ...(prop.updatedFields.description !== null
        ? { description: prop.updatedFields.description }
        : {}),
      ...(prop.updatedFields.status !== null
        ? { status: prop.updatedFields.status }
        : {}),
      ...(prop.updatedFields.priority !== null
        ? { priority: prop.updatedFields.priority }
        : {}),
      ...(prop.updatedFields.constraints !== null
        ? { constraints: prop.updatedFields.constraints }
        : {}),
      ...(prop.updatedFields.acceptanceCriteria !== null
        ? { acceptanceCriteria: prop.updatedFields.acceptanceCriteria }
        : {}),
    };

    if (
      prop.action === "add_requirement" &&
      !after.description &&
      answerMap.has(prop.questionId)
    ) {
      after.description = answerMap.get(prop.questionId);
    }

    return {
      changeId: `CHG-${Date.now().toString(36)}-${idx + 1}`,
      questionId: prop.questionId,
      action: prop.action,
      targetRequirementId: targetReq ? targetReq.id : prop.targetRequirementId,
      requiresApprovalOverride,
      before,
      after,
      rationale: prop.rationale,
      decision: "pending",
    };
  });
}

export async function POST(request: Request) {
  const rateLimitErr = enforceRateLimit(request);
  if (rateLimitErr) return rateLimitErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      "Request body must be valid JSON."
    );
  }

  const parsed = ResolveRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiErrorResponse(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid resolution request payload.",
      parsed.error.flatten()
    );
  }

  const {
    project,
    answers,
    applyDecisions,
    pendingChanges,
    externalAiConsent,
  } = parsed.data;

  // Phase (b): Apply human-reviewed decisions and execute 9-step closed-loop re-evaluation
  if (applyDecisions && applyDecisions.length > 0) {
    const candidatePool = [
      ...(pendingChanges ?? []),
      ...project.pendingProposedChanges,
    ];
    const changeById = new Map(candidatePool.map((c) => [c.changeId, c]));

    const hydratedDecisions: AppliedResolutionDecision[] = applyDecisions.map(
      (dec) => {
        const matched = changeById.get(dec.changeId);
        if (!matched) return dec;
        return {
          ...dec,
          targetRequirementId:
            dec.targetRequirementId ?? matched.targetRequirementId,
          before: dec.before ?? matched.before,
          after:
            Object.keys(dec.after).length > 0 ? dec.after : matched.after,
          requiresApprovalOverride:
            dec.requiresApprovalOverride || matched.requiresApprovalOverride,
        };
      }
    );

    // Enforce human approval override guard
    for (const dec of hydratedDecisions) {
      if (dec.decision === "rejected" || !dec.targetRequirementId) continue;
      const targetReq = project.rir.requirements.find(
        (r) => r.id === dec.targetRequirementId
      );
      if (
        targetReq &&
        targetReq.approvalStatus === "approved" &&
        dec.approvalOverrideConfirmed !== true
      ) {
        return apiErrorResponse(
          409,
          "APPROVAL_OVERRIDE_REQUIRED",
          `Requirement ${targetReq.id} is human-approved and cannot be modified without explicit approvalOverrideConfirmed=true.`,
          {
            requirementId: targetReq.id,
            changeId: dec.changeId,
          }
        );
      }
    }

    try {
      const { project: updatedProject, trace } = runClosedLoopResolution(
        project,
        hydratedDecisions
      );

      const response: ResolveResponse = {
        project: updatedProject,
        closedLoopTrace: trace,
      };
      return NextResponse.json(response, { status: 200 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("APPROVAL_OVERRIDE_REQUIRED")) {
        return apiErrorResponse(409, "APPROVAL_OVERRIDE_REQUIRED", msg);
      }
      return apiErrorResponse(
        500,
        "INTERNAL_ERROR",
        `Closed-loop resolution failed: ${msg}`
      );
    }
  }

  // Phase (a): Interpret stakeholder answers into proposed requirement changes
  if (answers && answers.length > 0) {
    const questionById = new Map<string, ClarificationQuestion>(
      project.clarifications.map((q) => [q.id, q])
    );

    const answeredQuestions: {
      question: ClarificationQuestion;
      answer: string;
    }[] = [];

    for (const ans of answers) {
      const q = questionById.get(ans.questionId);
      if (!q) {
        return apiErrorResponse(
          400,
          "VALIDATION_ERROR",
          `Clarification question "${ans.questionId}" does not exist on this project.`
        );
      }
      answeredQuestions.push({ question: q, answer: ans.answer });
    }

    try {
      const manager = new LLMProviderManager();
      const { proposals, meta } = await manager.proposeResolutions(
        {
          rir: project.rir,
          answeredQuestions,
        },
        { externalAiConsent }
      );

      const proposedChanges = buildProposedChanges(
        project,
        answers,
        proposals.proposals
      );

      const nowIso = new Date().toISOString();
      const answerLookup = new Map(answers.map((a) => [a.questionId, a.answer]));

      const updatedClarifications: ClarificationQuestion[] =
        project.clarifications.map((q) => {
          const ans = answerLookup.get(q.id);
          if (!ans) return q;
          return {
            ...q,
            status: "answered",
            clientAnswer: ans,
            answeredAt: nowIso,
          };
        });

      const answeredIds = new Set(answers.map((a) => a.questionId));
      const remainingPending = project.pendingProposedChanges.filter(
        (c) => !answeredIds.has(c.questionId)
      );

      const updatedProject: ProjectRecord = {
        ...project,
        clarifications: updatedClarifications,
        pendingProposedChanges: [...remainingPending, ...proposedChanges],
        updatedAt: nowIso,
      };

      const response: ResolveResponse = {
        project: updatedProject,
        proposedChanges,
        providerUsed: meta.providerUsed,
      };

      return NextResponse.json(response, { status: 200 });
    } catch (err) {
      return apiErrorResponse(
        500,
        "INTERNAL_ERROR",
        err instanceof Error
          ? err.message
          : "Failed to propose clarification changes."
      );
    }
  }

  return apiErrorResponse(
    400,
    "VALIDATION_ERROR",
    "Provide either non-empty 'answers' or 'applyDecisions' to /api/resolve."
  );
}
