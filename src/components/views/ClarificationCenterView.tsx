"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Edit3,
  History,
  MessageSquareQuote,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  DEMO_SCENARIOS,
  type AppliedResolutionDecision,
  type ProposedRequirementChange,
} from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";

function describeBlockerConsequence(blocker: {
  group: string;
  relatedRuleIds: string[];
}): string {
  const rules = blocker.relatedRuleIds;
  if (blocker.group === "Contradictions & Conflicts") {
    return "Cannot implement or test both conflicting rules simultaneously until one policy or scope boundary is chosen.";
  }
  if (blocker.group === "Dependencies") {
    return "Build ordering is blocked until the circular dependency edge is broken or decoupled.";
  }
  if (blocker.group === "Workflow & Behaviour") {
    return "Core workflow cannot reach its goal state until the blocking transition guard is resolved.";
  }
  if (rules.includes("SR-009")) {
    return "Blocks payment checkout architecture and PCI card-handling boundary.";
  }
  if (rules.includes("SR-014")) {
    return "Blocks asynchronous payment webhook verification and duplicate-delivery protection.";
  }
  if (rules.includes("SR-001")) {
    return "Blocks sign-in flow design and protected route boundary.";
  }
  if (rules.includes("SR-004")) {
    return "Blocks password validation, account lockout, and reset flow implementation.";
  }
  if (rules.includes("SR-005")) {
    return "Blocks session expiration, idle timeout, and logout revocation behaviour.";
  }
  if (rules.includes("SR-002") || rules.includes("SR-013")) {
    return "Blocks role-based permission checks and admin access enforcement.";
  }
  if (rules.includes("SR-003")) {
    return "Blocks encryption-in-transit/at-rest design for sensitive data fields.";
  }
  if (rules.includes("SR-010") || rules.includes("SR-011")) {
    return "Blocks data consent capture, retention schedules, and deletion workflow design.";
  }
  if (rules.some((r) => r.startsWith("DR-"))) {
    return "Leaves a core domain business rule undefined before implementation begins.";
  }
  return "Prevents writing deterministic acceptance criteria and test cases.";
}

export function ClarificationCenterView() {
  const {
    activeProject,
    setActiveDestination,
    submitClarificationAnswers,
    applyClarificationDecisions,
    discardPendingChanges,
    isResolving,
    lastClosedLoopTrace,
    lastResolutionSummary,
    pushToast,
  } = useBriefReady();

  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [localDecisions, setLocalDecisions] = useState<
    Record<string, "accepted" | "rejected" | "edited">
  >({});
  const [editedTitles, setEditedTitles] = useState<Record<string, string>>({});
  const [editedDescriptions, setEditedDescriptions] = useState<
    Record<string, string>
  >({});
  const [editingChangeId, setEditingChangeId] = useState<string | null>(null);

  // Explicit human approval override confirmation dialog (for 409 APPROVAL_OVERRIDE_REQUIRED)
  const [overrideConfirmOpen, setOverrideConfirmOpen] = useState(false);
  const [overrideMessage, setOverrideMessage] = useState("");
  const [pendingDecisionsToApply, setPendingDecisionsToApply] = useState<
    AppliedResolutionDecision[]
  >([]);

  const clarifications = useMemo(
    () => activeProject?.clarifications ?? [],
    [activeProject]
  );

  const groupedQuestions = useMemo(() => {
    const groups = new Map<string, typeof clarifications>();
    for (const q of clarifications) {
      const list = groups.get(q.group) ?? [];
      list.push(q);
      groups.set(q.group, list);
    }
    return Array.from(groups.entries());
  }, [clarifications]);

  if (!activeProject) {
    return (
      <EmptyState
        title="No Clarification Queue Yet"
        description="Analyze a client request first to generate prioritized clarification questions and run closed-loop resolution."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const pendingChanges = activeProject.pendingProposedChanges;

  const handleSubmitAnswers = async (questionIds?: string[]) => {
    const targetIds =
      questionIds ??
      Object.entries(answerDrafts)
        .filter(([, text]) => text.trim().length > 0)
        .map(([id]) => id);

    const answers = targetIds
      .map((id) => ({
        questionId: id,
        answer: (answerDrafts[id] ?? "").trim(),
      }))
      .filter((a) => a.answer.length > 0);

    if (answers.length === 0) {
      pushToast({
        tone: "error",
        title: "Enter an answer first",
        description: "Provide at least one clarification answer before submitting.",
      });
      return;
    }

    const proposals = await submitClarificationAnswers(answers);
    if (proposals) {
      const initialDecisions: Record<string, "accepted" | "rejected" | "edited"> =
        {};
      for (const p of proposals) {
        initialDecisions[p.changeId] = "accepted";
      }
      setLocalDecisions(initialDecisions);
    }
  };

  const buildDecisionsPayload = (
    overrideConfirmed: boolean
  ): AppliedResolutionDecision[] => {
    return pendingChanges.map((ch: ProposedRequirementChange) => {
      const decision = localDecisions[ch.changeId] ?? "accepted";
      const customTitle = editedTitles[ch.changeId];
      const customDesc = editedDescriptions[ch.changeId];

      const editedReq =
        decision === "edited"
          ? {
              ...ch.after,
              title: customTitle ?? ch.after.title,
              description: customDesc ?? ch.after.description,
            }
          : undefined;

      return {
        changeId: ch.changeId,
        decision,
        action: ch.action,
        targetRequirementId: ch.targetRequirementId,
        requiresApprovalOverride: ch.requiresApprovalOverride,
        approvalOverrideConfirmed: overrideConfirmed ? true : undefined,
        before: ch.before,
        after: ch.after,
        rationale: ch.rationale,
        editedRequirement: editedReq,
      };
    });
  };

  const handleApplyChanges = async (overrideConfirmed = false) => {
    if (pendingChanges.length === 0) return;
    const decisions = buildDecisionsPayload(overrideConfirmed);
    const result = await applyClarificationDecisions(decisions, pendingChanges);
    if (!result.ok && result.approvalOverrideRequired) {
      setPendingDecisionsToApply(decisions);
      setOverrideMessage(
        result.message ??
          "One or more proposed changes modify a human-approved requirement. Explicit confirmation is required."
      );
      setOverrideConfirmOpen(true);
    }
  };

  const confirmOverrideAndApply = async () => {
    setOverrideConfirmOpen(false);
    const confirmedDecisions = pendingDecisionsToApply.map((d) => ({
      ...d,
      approvalOverrideConfirmed: true,
    }));
    await applyClarificationDecisions(confirmedDecisions, pendingChanges);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Clarification Center & Closed-Loop Resolution
          </h1>
          <p className="text-xs text-slate-500">
            Answer prioritized client questions, review AI-proposed RIR diffs
            (Accept / Edit / Reject), and execute the 9-step closed-loop
            verification refresh.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="amber">
            Open: {clarifications.filter((c) => c.status === "open").length}
          </Badge>
          <Badge tone="green">
            Applied:{" "}
            {clarifications.filter((c) => c.status === "applied").length}
          </Badge>
        </div>
      </div>

      {/* Pending Proposed Changes Preview */}
      {pendingChanges.length > 0 && (
        <Card className="border-blue-300 bg-blue-50/20">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-blue-950">
                  <ShieldAlert className="h-4 w-4 text-blue-600" />
                  <span>
                    Proposed RIR Changes Ready for Review (
                    {pendingChanges.length})
                  </span>
                </CardTitle>
                <CardDescription>
                  Human approval guard active: changes targeting approved
                  requirements require explicit confirmation.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isResolving}
                  onClick={() => discardPendingChanges()}
                >
                  <X className="h-4 w-4" />
                  <span>Discard Draft</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={isResolving}
                  onClick={() => void handleApplyChanges(false)}
                >
                  <Check className="h-4 w-4" />
                  <span>Apply & Run 9-Step Re-Evaluation</span>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingChanges.map((ch) => {
              const decision = localDecisions[ch.changeId] ?? "accepted";
              const isEditing = editingChangeId === ch.changeId;

              return (
                <div
                  key={ch.changeId}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="blue">{ch.action.replace(/_/g, " ")}</Badge>
                      {ch.targetRequirementId && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                          {ch.targetRequirementId}
                        </span>
                      )}
                      {ch.requiresApprovalOverride && (
                        <Badge tone="red">
                          Targets Human-Approved Requirement
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant={decision === "accepted" ? "success" : "outline"}
                        size="xs"
                        onClick={() =>
                          setLocalDecisions((prev) => ({
                            ...prev,
                            [ch.changeId]: "accepted",
                          }))
                        }
                      >
                        <Check className="h-3 w-3" />
                        <span>Accept</span>
                      </Button>
                      <Button
                        variant={decision === "edited" ? "primary" : "outline"}
                        size="xs"
                        onClick={() => {
                          setLocalDecisions((prev) => ({
                            ...prev,
                            [ch.changeId]: "edited",
                          }));
                          setEditingChangeId(isEditing ? null : ch.changeId);
                        }}
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        variant={decision === "rejected" ? "danger" : "outline"}
                        size="xs"
                        onClick={() =>
                          setLocalDecisions((prev) => ({
                            ...prev,
                            [ch.changeId]: "rejected",
                          }))
                        }
                      >
                        <X className="h-3 w-3" />
                        <span>Reject</span>
                      </Button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600">
                    <strong>Rationale:</strong> {ch.rationale}
                  </p>

                  {/* Before vs After Diff */}
                  <div className="grid gap-3 md:grid-cols-2 text-xs">
                    <div className="rounded-lg border border-red-200 bg-red-50/40 p-3">
                      <p className="font-semibold text-red-900">Before</p>
                      {ch.before ? (
                        <div className="mt-1 space-y-1 text-slate-700">
                          {ch.before.title && (
                            <p>
                              <strong>Title:</strong> {ch.before.title}
                            </p>
                          )}
                          {ch.before.description && (
                            <p>
                              <strong>Description:</strong>{" "}
                              {ch.before.description}
                            </p>
                          )}
                          {ch.before.status && (
                            <p>
                              <strong>Status:</strong> {ch.before.status}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 italic text-slate-500">
                          New requirement will be added.
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                      <p className="font-semibold text-emerald-900">
                        After ({decision})
                      </p>
                      {isEditing ? (
                        <div className="mt-1.5 space-y-2">
                          <input
                            type="text"
                            value={
                              editedTitles[ch.changeId] ?? ch.after.title ?? ""
                            }
                            onChange={(e) =>
                              setEditedTitles((prev) => ({
                                ...prev,
                                [ch.changeId]: e.target.value,
                              }))
                            }
                            placeholder="Edited title"
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <textarea
                            rows={2}
                            value={
                              editedDescriptions[ch.changeId] ??
                              ch.after.description ??
                              ""
                            }
                            onChange={(e) =>
                              setEditedDescriptions((prev) => ({
                                ...prev,
                                [ch.changeId]: e.target.value,
                              }))
                            }
                            placeholder="Edited description"
                            className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                          />
                        </div>
                      ) : (
                        <div className="mt-1 space-y-1 text-slate-700">
                          {(editedTitles[ch.changeId] ?? ch.after.title) && (
                            <p>
                              <strong>Title:</strong>{" "}
                              {editedTitles[ch.changeId] ?? ch.after.title}
                            </p>
                          )}
                          {(editedDescriptions[ch.changeId] ??
                            ch.after.description) && (
                            <p>
                              <strong>Description:</strong>{" "}
                              {editedDescriptions[ch.changeId] ??
                                ch.after.description}
                            </p>
                          )}
                          {ch.after.status && (
                            <p>
                              <strong>Status:</strong> {ch.after.status}
                            </p>
                          )}
                          {ch.after.acceptanceCriteria &&
                            ch.after.acceptanceCriteria.length > 0 && (
                              <p>
                                <strong>Acceptance Criteria:</strong>{" "}
                                {ch.after.acceptanceCriteria.join("; ")}
                              </p>
                            )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Before vs After Resolution Summary */}
      {lastResolutionSummary && (
        <Card className="border-blue-200 bg-blue-50/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-blue-950">
              Resolution Impact Summary (v{lastResolutionSummary.beforeVersion} → v
              {lastResolutionSummary.afterVersion})
            </CardTitle>
            <CardDescription>{lastResolutionSummary.rationaleSummary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-blue-200 bg-white p-2.5">
                <p className="text-[11px] font-medium text-slate-500">Readiness Score</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {lastResolutionSummary.beforeReadiness} → {lastResolutionSummary.afterReadiness}/100
                </p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-white p-2.5">
                <p className="text-[11px] font-medium text-slate-500">Open Risks</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {lastResolutionSummary.beforeOpenRiskCount} → {lastResolutionSummary.afterOpenRiskCount}
                </p>
              </div>
              <div className="rounded-lg border border-blue-200 bg-white p-2.5">
                <p className="text-[11px] font-medium text-slate-500">Open Questions</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {lastResolutionSummary.beforeOpenClarifications} → {lastResolutionSummary.afterOpenClarifications}
                </p>
              </div>
            </div>
            {lastResolutionSummary.resolvedRiskTitles.length > 0 && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
                <p className="font-semibold text-emerald-900">
                  Resolved / Cleared Risks ({lastResolutionSummary.resolvedRiskTitles.length}):
                </p>
                <p className="mt-0.5 text-emerald-800">
                  {lastResolutionSummary.resolvedRiskTitles.join(" • ")}
                </p>
              </div>
            )}
            {lastResolutionSummary.changedRisks.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5">
                <p className="font-semibold text-amber-900">
                  Changed Risks ({lastResolutionSummary.changedRisks.length}):
                </p>
                <ul className="mt-1 space-y-0.5 text-amber-950">
                  {lastResolutionSummary.changedRisks.map((cr, idx) => (
                    <li key={idx}>
                      {cr.title}: score {cr.beforeScore} → {cr.afterScore} ({cr.beforeStatus} → {cr.afterStatus})
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastResolutionSummary.newlyAddedRiskTitles.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50/60 p-2.5">
                <p className="font-semibold text-red-900">
                  Newly Introduced Risks ({lastResolutionSummary.newlyAddedRiskTitles.length}):
                </p>
                <p className="mt-0.5 text-red-800">
                  {lastResolutionSummary.newlyAddedRiskTitles.join(" • ")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 9-Step Closed-Loop Trace */}
      {lastClosedLoopTrace && (
        <Card className="border-emerald-200 bg-emerald-50/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>9-Step Closed-Loop Re-Evaluation Trace</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-3 text-xs">
            {lastClosedLoopTrace.map((step) => (
              <div
                key={step.stepNumber}
                className="rounded-lg border border-emerald-200 bg-white p-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-emerald-800">
                    Step {step.stepNumber}
                  </span>
                  <Badge
                    tone={step.status === "completed" ? "green" : "neutral"}
                  >
                    {step.status}
                  </Badge>
                </div>
                <p className="mt-1 font-medium text-slate-900">
                  {step.stepKey.replace(/_/g, " ")}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  {step.summary}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Top 3 Blockers Highlight */}
      {clarifications.filter((c) => c.status === "open").length > 0 && (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-amber-950">
              Top 3 Implementation Blockers
            </CardTitle>
            <CardDescription>
              Highest-impact unanswered decisions ranked ahead of secondary
              details. Remaining questions stay accessible below.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 md:grid-cols-3 text-xs">
            {clarifications
              .filter((c) => c.status === "open")
              .slice(0, 3)
              .map((blocker, idx) => (
                <div
                  key={blocker.id}
                  className="rounded-lg border border-amber-200 bg-white p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold text-slate-900">
                      #{idx + 1} · {blocker.id}
                    </span>
                    <Badge
                      tone={
                        blocker.priority === "critical" ||
                        blocker.priority === "high"
                          ? "red"
                          : "amber"
                      }
                    >
                      {blocker.priority}
                    </Badge>
                    {blocker.relatedRequirementIds.length === 0 && (
                      <Badge tone="neutral">Project-level gap</Badge>
                    )}
                  </div>
                  <p className="font-medium text-slate-900">
                    {blocker.question}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    <strong>Blocks:</strong>{" "}
                    {describeBlockerConsequence(blocker)}
                  </p>
                  {blocker.relatedRuleIds.length > 0 && (
                    <p className="font-mono text-[10px] text-slate-400">
                      Rule: {blocker.relatedRuleIds.join(", ")}
                    </p>
                  )}
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      {/* Clarification Questions Queue */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
            Grouped Clarification Questions ({clarifications.length})
          </h2>
          {clarifications.some((c) => c.status === "open") && (
            <Button
              variant="primary"
              size="xs"
              loading={isResolving}
              onClick={() => void handleSubmitAnswers()}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Submit All Drafted Answers</span>
            </Button>
          )}
        </div>

        {groupedQuestions.length === 0 ? (
          <Alert tone="success" title="No open clarification questions">
            All detected ambiguities and gaps have been resolved.
          </Alert>
        ) : (
          groupedQuestions.map(([groupName, questions]) => (
            <Card key={groupName}>
              <CardHeader className="py-3 bg-slate-50/70">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <MessageSquareQuote className="h-4 w-4 text-blue-600" />
                  <span>
                    {groupName} ({questions.length})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 p-0">
                {questions.map((q) => (
                  <div key={q.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-slate-800">
                          {q.id}
                        </span>
                        <Badge
                          tone={
                            q.priority === "critical" || q.priority === "high"
                              ? "red"
                              : "amber"
                          }
                        >
                          {q.priority}
                        </Badge>
                        <Badge
                          tone={
                            q.status === "applied"
                              ? "green"
                              : q.status === "answered"
                              ? "blue"
                              : "neutral"
                          }
                        >
                          {q.status}
                        </Badge>
                      </div>
                      {q.relatedRequirementIds.length > 0 ? (
                        <span className="font-mono text-[11px] text-slate-500">
                          Reqs: {q.relatedRequirementIds.join(", ")}
                        </span>
                      ) : (
                        <Badge tone="neutral" className="text-[10px]">
                          Project-level gap
                        </Badge>
                      )}
                    </div>

                    <p className="text-sm font-medium text-slate-900">
                      {q.question}
                    </p>
                    <p className="text-slate-500">
                      <strong>Why asked:</strong> {q.whyAsked}
                    </p>

                    {q.clientAnswer && q.status === "applied" ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 text-emerald-950">
                        <strong>Applied Answer:</strong> {q.clientAnswer}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                        <textarea
                          rows={2}
                          value={answerDrafts[q.id] ?? q.clientAnswer ?? ""}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          placeholder="Enter stakeholder or client decision..."
                          className="flex-1 rounded-lg border border-slate-300 bg-white p-2 text-xs focus:border-blue-500 focus:outline-none"
                        />
                        <div className="flex gap-1.5">
                          {DEMO_SCENARIOS.scenario_e.sampleClarificationAnswer && (
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() =>
                                setAnswerDrafts((prev) => ({
                                  ...prev,
                                  [q.id]:
                                    DEMO_SCENARIOS.scenario_e
                                      .sampleClarificationAnswer ?? "",
                                }))
                              }
                            >
                              Sample Answer
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="xs"
                            loading={isResolving}
                            onClick={() => void handleSubmitAnswers([q.id])}
                          >
                            Draft Update
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Resolution History Log */}
      {activeProject.resolutionHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <History className="h-4 w-4 text-slate-600" />
              <span>
                Preserved Clarification & Resolution History (
                {activeProject.resolutionHistory.length})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {activeProject.resolutionHistory.map((entry) => (
              <div
                key={entry.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-mono font-semibold text-slate-700">
                    {entry.questionId}
                  </span>
                  <span>{new Date(entry.timestamp).toLocaleString()}</span>
                </div>
                <p className="mt-1 font-medium text-slate-900">
                  Q: {entry.question}
                </p>
                <p className="mt-0.5 text-slate-700">A: {entry.clientAnswer}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Applied {entry.appliedChanges.length} decision(s) via 9-step
                  closed-loop pipeline.
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Human Approval Override Confirmation Dialog */}
      <ConfirmDialog
        open={overrideConfirmOpen}
        onClose={() => setOverrideConfirmOpen(false)}
        onConfirm={() => void confirmOverrideAndApply()}
        title="Confirm Override of Human-Approved Requirement"
        description={overrideMessage}
        confirmLabel="Confirm Override & Apply"
        tone="danger"
        loading={isResolving}
      >
        <Alert tone="warning" title="Human Sovereignty Guard">
          BriefReady never silently overwrites requirements marked{" "}
          <strong>Approved</strong>. Confirming will apply the proposed update
          and record the change in revision history.
        </Alert>
      </ConfirmDialog>
    </div>
  );
}
