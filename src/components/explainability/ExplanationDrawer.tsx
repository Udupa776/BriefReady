"use client";

import React from "react";
import {
  FINDING_ORIGIN_LABELS,
  RISK_CATEGORY_LABELS,
  type ExplainabilityPayload,
  type SeverityLevel,
} from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Drawer } from "@/components/ui/Drawer";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { BookOpen, FileSearch, GitCommitHorizontal, HelpCircle, Scale, ShieldAlert } from "lucide-react";

function severityTone(sev: SeverityLevel): BadgeTone {
  if (sev === "critical" || sev === "high") return "red";
  if (sev === "medium") return "amber";
  return "blue";
}

function originTone(origin: ExplainabilityPayload["origin"]): BadgeTone {
  switch (origin) {
    case "ai_semantic_analysis":
      return "indigo";
    case "engineering_knowledge_base":
      return "teal";
    case "deterministic_rule_execution":
    case "constraint_verification":
    case "graph_analysis":
    case "behavioural_verification":
      return "blue";
    case "human_clarification":
      return "green";
  }
}

function verificationStatusLabel(
  status: ExplainabilityPayload["verificationStatus"]
): { label: string; tone: BadgeTone } {
  switch (status) {
    case "verified_deterministic":
      return { label: "Verified (Deterministic)", tone: "green" };
    case "verified_textual":
      return { label: "Verified (Textual Match)", tone: "teal" };
    case "ai_candidate_unverified":
      return { label: "AI Candidate (Unverified)", tone: "indigo" };
    case "inconclusive":
      return { label: "Inconclusive", tone: "amber" };
    case "resolved":
      return { label: "Resolved", tone: "green" };
    case "dismissed":
      return { label: "Dismissed", tone: "neutral" };
  }
}

function StructuredEvidenceView({
  evidence,
}: {
  evidence: Record<string, unknown>;
}) {
  const entries = Object.entries(evidence);
  if (entries.length === 0) {
    return (
      <p className="text-xs text-slate-500">
        No additional structured machine evidence attached.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {entries.map(([key, val]) => (
        <div
          key={key}
          className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            {key.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}
          </p>
          {Array.isArray(val) ? (
            <ul className="mt-1.5 space-y-1 pl-4 list-disc text-slate-800">
              {val.map((item, idx) => (
                <li key={idx} className="break-words">
                  {typeof item === "object" && item !== null
                    ? JSON.stringify(item)
                    : String(item)}
                </li>
              ))}
            </ul>
          ) : typeof val === "object" && val !== null ? (
            <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded bg-white p-2 font-mono text-[11px] text-slate-800 border border-slate-200">
              {JSON.stringify(val, null, 2)}
            </pre>
          ) : (
            <p className="mt-1 text-slate-800 break-words">{String(val)}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function FindingCardDetail({ finding }: { finding: ExplainabilityPayload }) {
  const { activeProject } = useBriefReady();
  const rawSource = activeProject?.rir.originalRequestText ?? "";
  const verInfo = verificationStatusLabel(finding.verificationStatus);

  return (
    <div className="space-y-5">
      {/* Header Badges */}
      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral" className="font-mono">
            {finding.findingId}
          </Badge>
          <Badge tone={originTone(finding.origin)}>
            Origin: {FINDING_ORIGIN_LABELS[finding.origin]}
          </Badge>
          <Badge tone={severityTone(finding.severity)}>
            {finding.severity.toUpperCase()}
          </Badge>
          <Badge tone={verInfo.tone}>{verInfo.label}</Badge>
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          {finding.title}
        </h3>
        {finding.affectedRequirementIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-medium text-slate-500">
              Affected Requirements:
            </span>
            {finding.affectedRequirementIds.map((id) => (
              <span
                key={id}
                className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 border border-slate-200"
              >
                {id}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Explanation & Impact */}
      <section className="space-y-2">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <FileSearch className="h-3.5 w-3.5 text-blue-600" />
          <span>Explanation & Development Impact</span>
        </h4>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-sm text-slate-800 leading-relaxed">
          <p>{finding.explanation}</p>
          <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">
              Potential Impact:{" "}
            </span>
            {finding.potentialImpact}
          </div>
        </div>
      </section>

      {/* Source Evidence */}
      <section className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Original Source Evidence
        </h4>
        {finding.sourceEvidence.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
            Project-level inference — no single requirement source quotation
            triggered this rule.
          </p>
        ) : (
          <div className="space-y-2">
            {finding.sourceEvidence.map((ev, i) => {
              const sliceVerified =
                Boolean(ev.quote) &&
                ev.startOffset !== null &&
                ev.endOffset !== null &&
                rawSource.length > 0 &&
                rawSource.slice(ev.startOffset, ev.endOffset) === ev.quote;
              const matchOk = rawSource.length > 0 ? sliceVerified : ev.isExactMatch;
              return (
                <div
                  key={`${ev.requirementId}-${i}`}
                  className="rounded-lg border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-800">
                      {ev.requirementId}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {ev.startOffset !== null && ev.endOffset !== null && (
                        <span className="font-mono text-[11px] text-slate-500">
                          Offsets {ev.startOffset}..{ev.endOffset}
                        </span>
                      )}
                      <Badge tone={matchOk ? "green" : "amber"}>
                        {matchOk
                          ? "Exact Offset Match"
                          : "Unverified / Offset Mismatch"}
                      </Badge>
                    </div>
                  </div>
                  {ev.quote ? (
                    <blockquote className="mt-2 border-l-2 border-blue-400 bg-slate-50 px-3 py-2 italic text-slate-700">
                      &ldquo;{ev.quote}&rdquo;
                    </blockquote>
                  ) : (
                    <p className="mt-1.5 text-slate-500 italic">
                      No source quote recorded.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Detection Methodology & Structured Evidence */}
      <section className="space-y-2">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <GitCommitHorizontal className="h-3.5 w-3.5 text-teal-600" />
          <span>Detection Methodology & Structured Evidence</span>
        </h4>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3">
          <p className="text-xs text-slate-700 leading-relaxed">
            {finding.detectionMethodology}
          </p>
          <StructuredEvidenceView evidence={finding.structuredEvidence} />
        </div>
      </section>

      {/* Rules & Engineering References */}
      <section className="space-y-2">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
          <span>Triggered Rules & Engineering References</span>
        </h4>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
          {finding.triggeredRuleIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-slate-600">Rule IDs:</span>
              {finding.triggeredRuleIds.map((rid) => (
                <Badge key={rid} tone="teal" className="font-mono">
                  {rid}
                </Badge>
              ))}
            </div>
          )}
          {finding.references.length === 0 ? (
            <p className="text-slate-500">No external reference attached.</p>
          ) : (
            <div className="space-y-2">
              {finding.references.map((ref, idx) => (
                <div
                  key={idx}
                  className="rounded border border-slate-100 bg-slate-50 p-2.5"
                >
                  <p className="font-semibold text-slate-800">
                    {ref.source} — {ref.topic}
                  </p>
                  <p className="mt-1 text-slate-600">{ref.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Resolution & Clarification */}
      <section className="space-y-2">
        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <HelpCircle className="h-3.5 w-3.5 text-emerald-600" />
          <span>Suggested Resolution & Clarification</span>
        </h4>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 text-xs text-slate-800 space-y-2">
          <p>
            <strong className="text-emerald-900">Suggested Resolution: </strong>
            {finding.suggestedResolution}
          </p>
          {finding.clarificationQuestion && (
            <p>
              <strong className="text-emerald-900">
                Clarification Question:{" "}
              </strong>
              {finding.clarificationQuestion}
            </p>
          )}
        </div>
      </section>

      {/* Explicit Limitations */}
      <Alert tone="warning" title="Known Limitations & Uncertainty">
        {finding.limitations}
      </Alert>
    </div>
  );
}

export function ExplanationDrawer() {
  const { explanationTarget, closeExplanation, openFindingExplanation } =
    useBriefReady();

  if (!explanationTarget) return null;

  let title = "Explainability & Evidence";
  let subtitle = "Deterministic audit trail and engineering rationale";

  if (explanationTarget.kind === "finding") {
    title = `Finding ${explanationTarget.finding.findingId}`;
    subtitle = explanationTarget.finding.title;
  } else if (explanationTarget.kind === "risk") {
    title = `Risk ${explanationTarget.risk.id} — Scoring & Evidence`;
    subtitle = explanationTarget.risk.title;
  } else if (explanationTarget.kind === "requirement") {
    title = `Requirement ${explanationTarget.requirement.id} — Audit & Flags`;
    subtitle = explanationTarget.requirement.title;
  } else if (explanationTarget.kind === "contradiction") {
    title = `Contradiction ${explanationTarget.contradiction.id}`;
    subtitle = explanationTarget.contradiction.title;
  }

  return (
    <Drawer
      open={Boolean(explanationTarget)}
      onClose={closeExplanation}
      title={title}
      subtitle={subtitle}
    >
      {explanationTarget.kind === "finding" && (
        <FindingCardDetail finding={explanationTarget.finding} />
      )}

      {explanationTarget.kind === "risk" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="font-mono">
                {explanationTarget.risk.id}
              </Badge>
              <Badge tone={severityTone(explanationTarget.risk.severity)}>
                Score {explanationTarget.risk.score}/25 (
                {explanationTarget.risk.severity.toUpperCase()})
              </Badge>
              <Badge tone="blue">
                {RISK_CATEGORY_LABELS[explanationTarget.risk.category]}
              </Badge>
            </div>
            <p className="text-sm text-slate-700">
              {explanationTarget.risk.description}
            </p>
          </div>

          <section className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Scale className="h-3.5 w-3.5 text-blue-600" />
              <span>Heuristic Risk Scoring Breakdown</span>
            </h4>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs space-y-2.5">
              <p>
                <strong>Formula:</strong>{" "}
                <span className="font-mono">
                  {explanationTarget.risk.scoringExplanation.formula}
                </span>
              </p>
              <p>
                <strong>
                  Likelihood ({explanationTarget.risk.likelihood}/5):
                </strong>{" "}
                {explanationTarget.risk.scoringExplanation.likelihoodRationale}
              </p>
              <p>
                <strong>Impact ({explanationTarget.risk.impact}/5):</strong>{" "}
                {explanationTarget.risk.scoringExplanation.impactRationale}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <strong>Triggered Rules:</strong>
                {explanationTarget.risk.scoringExplanation.triggeredRuleIds.map(
                  (rid) => (
                    <Badge key={rid} tone="teal" className="font-mono">
                      {rid}
                    </Badge>
                  )
                )}
              </div>
              <p className="text-slate-600">
                <strong>Mitigation Recommendation:</strong>{" "}
                {explanationTarget.risk.mitigationRecommendation}
              </p>
            </div>
          </section>

          <Alert tone="warning" title="Assessment Limitations">
            {explanationTarget.risk.scoringExplanation.limitations}
          </Alert>

          {explanationTarget.linkedFindings.length > 0 && (
            <section className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Linked Underlying Findings (
                {explanationTarget.linkedFindings.length})
              </h4>
              <div className="space-y-2">
                {explanationTarget.linkedFindings.map((f) => (
                  <div
                    key={f.findingId}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-xs"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-semibold text-slate-900 truncate">
                        {f.findingId}: {f.title}
                      </p>
                      <p className="text-slate-500 truncate">
                        {FINDING_ORIGIN_LABELS[f.origin]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openFindingExplanation(f)}
                      className="shrink-0 font-medium text-blue-600 hover:underline"
                    >
                      Inspect Finding
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {explanationTarget.kind === "requirement" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="font-mono">
                {explanationTarget.requirement.id}
              </Badge>
              <Badge
                tone={
                  explanationTarget.requirement.status === "confirmed"
                    ? "green"
                    : explanationTarget.requirement.status === "conflicting"
                    ? "red"
                    : "amber"
                }
              >
                Status: {explanationTarget.requirement.status}
              </Badge>
              <Badge
                tone={
                  explanationTarget.requirement.approvalStatus === "approved"
                    ? "green"
                    : "neutral"
                }
              >
                Approval: {explanationTarget.requirement.approvalStatus}
              </Badge>
            </div>
            <p className="text-sm font-medium text-slate-900">
              {explanationTarget.requirement.description}
            </p>
            {explanationTarget.requirement.sourceQuote && (
              <blockquote className="border-l-2 border-blue-400 bg-white px-3 py-2 italic text-slate-700">
                &ldquo;{explanationTarget.requirement.sourceQuote}&rdquo;
                {explanationTarget.requirement.sourceStartOffset !== null && (
                  <span className="ml-2 font-mono text-[11px] not-italic text-slate-500">
                    [{explanationTarget.requirement.sourceStartOffset}..
                    {explanationTarget.requirement.sourceEndOffset}]
                  </span>
                )}
              </blockquote>
            )}
          </div>

          {explanationTarget.requirement.ambiguityDetails && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-amber-900">
                Ambiguity Analysis
              </p>
              <p>
                <strong>Vague terms:</strong>{" "}
                {explanationTarget.requirement.ambiguityDetails.vagueTerms.join(
                  ", "
                ) || "None listed"}
              </p>
              <p>
                <strong>Why insufficient:</strong>{" "}
                {explanationTarget.requirement.ambiguityDetails.whyInsufficient}
              </p>
              <p>
                <strong>Missing measurable info:</strong>{" "}
                {explanationTarget.requirement.ambiguityDetails.missingMeasurableInfo.join(
                  "; "
                )}
              </p>
            </div>
          )}

          <section className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
              <span>
                Findings Flagging {explanationTarget.requirement.id} (
                {explanationTarget.linkedFindings.length})
              </span>
            </h4>
            {explanationTarget.linkedFindings.length === 0 ? (
              <Alert tone="success" title="No active flags on this requirement">
                No quality defects, contradictions, or verification issues
                currently reference {explanationTarget.requirement.id}.
              </Alert>
            ) : (
              explanationTarget.linkedFindings.map((f) => (
                <div
                  key={f.findingId}
                  className="rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <FindingCardDetail finding={f} />
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {explanationTarget.kind === "contradiction" && (
        <div className="space-y-5">
          {explanationTarget.linkedFinding ? (
            <FindingCardDetail finding={explanationTarget.linkedFinding} />
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <Badge tone="neutral" className="font-mono">
                  {explanationTarget.contradiction.id}
                </Badge>
                <Badge
                  tone={
                    explanationTarget.contradiction.source === "deterministic"
                      ? "blue"
                      : "indigo"
                  }
                >
                  {explanationTarget.contradiction.source === "deterministic"
                    ? "Deterministic Constraint Check"
                    : "AI Semantic Candidate"}
                </Badge>
                <Badge
                  tone={severityTone(explanationTarget.contradiction.severity)}
                >
                  {explanationTarget.contradiction.severity.toUpperCase()}
                </Badge>
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {explanationTarget.contradiction.title}
              </p>
              <p className="text-slate-700">
                {explanationTarget.contradiction.explanation}
              </p>
              <div className="space-y-2">
                {explanationTarget.contradiction.evidence.map((ev, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <p className="font-mono font-semibold text-slate-800">
                      {ev.requirementId}
                    </p>
                    {ev.constraintRaw && (
                      <p className="mt-1 font-mono text-[11px] text-red-700">
                        Constraint: {ev.constraintRaw}
                      </p>
                    )}
                    {ev.quote && (
                      <p className="mt-1 italic text-slate-600">
                        &ldquo;{ev.quote}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <Alert tone="info" title="Suggested Resolution">
                {explanationTarget.contradiction.suggestedResolution}
              </Alert>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}
