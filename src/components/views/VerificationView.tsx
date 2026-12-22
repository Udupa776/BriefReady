"use client";

import React, { useState } from "react";
import { HelpCircle, ShieldCheck, AlertTriangle, CheckCircle2, FileSearch } from "lucide-react";
import { FINDING_ORIGIN_LABELS } from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";

export function VerificationView() {
  const {
    activeProject,
    setActiveDestination,
    openFindingExplanation,
    openContradictionExplanation,
  } = useBriefReady();

  const [tab, setTab] = useState<
    "findings" | "contradictions" | "evidence" | "coverage"
  >("findings");

  if (!activeProject) {
    return (
      <EmptyState
        title="No Verification Report Yet"
        description="Run an analysis first to inspect evidence offsets, contradictions, quality/security rules, and domain coverage."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const { verification } = activeProject;
  const { evidence, contradictions, coverage, findings } = verification;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Independent Verification & Knowledge Coverage
          </h1>
          <p className="text-xs text-slate-500">
            Deterministic verification over the RIR: offset matching, constraint
            contradictions, quality/security rules, and tri-state domain coverage.
          </p>
        </div>
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: "findings", label: "All Findings", badge: findings.length },
            {
              id: "contradictions",
              label: "Contradictions",
              badge:
                contradictions.deterministic.length +
                contradictions.aiSemanticCandidates.length,
            },
            {
              id: "evidence",
              label: "Source Evidence Audit",
              badge: evidence.totalChecked,
            },
            {
              id: "coverage",
              label: "Domain Coverage",
              badge: `${Math.round(coverage.coveragePercentage)}%`,
            },
          ]}
        />
      </div>

      {tab === "findings" && (
        <Card>
          <CardHeader>
            <CardTitle>All Verification Findings ({findings.length})</CardTitle>
            <CardDescription>
              Grouped with explicit origin tags so AI proposals and deterministic
              rule checks are never conflated.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {findings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
                No findings reported in the current verification pass.
              </div>
            ) : (
              findings.map((f) => (
                <div
                  key={f.findingId}
                  className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {f.findingId}
                      </span>
                      <Badge
                        tone={
                          f.severity === "critical" || f.severity === "high"
                            ? "red"
                            : f.severity === "medium"
                            ? "amber"
                            : "blue"
                        }
                      >
                        {f.severity}
                      </Badge>
                      <Badge tone="teal">
                        {FINDING_ORIGIN_LABELS[f.origin]}
                      </Badge>
                      <Badge tone="neutral">
                        {f.classification.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {f.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {f.explanation}
                    </p>
                    {f.affectedRequirementIds.length > 0 && (
                      <p className="text-[11px] font-mono text-slate-500">
                        Affects: {f.affectedRequirementIds.join(", ")}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => openFindingExplanation(f)}
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
                    <span>Why was this flagged?</span>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "contradictions" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                <span>
                  Deterministic Constraint Contradictions (
                  {contradictions.deterministic.length})
                </span>
              </CardTitle>
              <CardDescription>
                Verified by numeric interval intersection, required-vs-prohibited
                action checks, and authentication/deadline constraint rules.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {contradictions.deterministic.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No deterministic constraint contradictions detected.
                </p>
              ) : (
                contradictions.deterministic.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-red-200 bg-red-50/40 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="red">{c.severity.toUpperCase()}</Badge>
                        <Badge tone="blue">Deterministic</Badge>
                        <span className="font-mono text-xs font-semibold text-slate-700">
                          {c.id} {c.patternId ? `• ${c.patternId}` : ""}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openContradictionExplanation(c)}
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>View Explanation</span>
                      </Button>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {c.title}
                    </h3>
                    <p className="text-xs text-slate-700">{c.explanation}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {c.evidence.map((ev, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-red-200/70 bg-white p-2.5 text-xs"
                        >
                          <p className="font-mono font-semibold text-slate-800">
                            {ev.requirementId}
                          </p>
                          {ev.constraintRaw && (
                            <p className="mt-1 font-mono text-[11px] text-red-700">
                              {ev.constraintRaw}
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
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                AI Semantic Contradiction Candidates (
                {contradictions.aiSemanticCandidates.length})
              </CardTitle>
              <CardDescription>
                Unverified semantic tension flagged by AI extraction for human
                review—kept strictly separate from deterministic contradictions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {contradictions.aiSemanticCandidates.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No additional AI semantic contradiction candidates reported.
                </p>
              ) : (
                contradictions.aiSemanticCandidates.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="indigo">AI Candidate (Unverified)</Badge>
                        <Badge tone="amber">{c.severity}</Badge>
                      </div>
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => openContradictionExplanation(c)}
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>View Explanation</span>
                      </Button>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {c.title}
                    </p>
                    <p className="text-xs text-slate-700">{c.explanation}</p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "evidence" && (
        <div className="space-y-4">
          <Alert tone="info" title="Evidence Verification Methodology">
            {evidence.methodologyNote}
          </Alert>
          <div className="grid gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Total Checked</p>
                <p className="text-xl font-bold text-slate-900">
                  {evidence.totalChecked}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Exact Offset Matches</p>
                <p className="text-xl font-bold text-emerald-700">
                  {evidence.validExactMatches}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Realigned Offsets</p>
                <p className="text-xl font-bold text-amber-700">
                  {evidence.offsetMismatches}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Unsupported Quotes</p>
                <p className="text-xl font-bold text-red-700">
                  {evidence.unsupportedClaims}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Req ID</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Offsets</th>
                    <th className="px-4 py-3 font-semibold">Source Quote</th>
                    <th className="px-4 py-3 font-semibold">Audit Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {evidence.items.map((item, idx) => (
                    <tr key={`${item.requirementId}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        {item.requirementId}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            item.status === "exact_match"
                              ? "green"
                              : item.status === "substring_realigned"
                              ? "amber"
                              : item.status === "unsupported_quotation"
                              ? "red"
                              : "neutral"
                          }
                        >
                          {item.status.replace(/_/g, " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {item.actualStart !== null && item.actualEnd !== null
                          ? `${item.actualStart}..${item.actualEnd}`
                          : "—"}
                      </td>
                      <td className="max-w-xs px-4 py-3 italic text-slate-700">
                        {item.quote ? `"${item.quote}"` : "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "coverage" && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Applicable Coverage</p>
                <p className="text-xl font-bold text-slate-900">
                  {Math.round(coverage.coveragePercentage)}%
                </p>
                <p className="text-[11px] text-slate-500">
                  {coverage.satisfiedCount} / {coverage.applicableCount} applicable
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Missing Decisions</p>
                <p className="text-xl font-bold text-amber-700">
                  {coverage.missingDecisionCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Not Applicable Rules</p>
                <p className="text-xl font-bold text-slate-700">
                  {coverage.notApplicableCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Unknown Applicability</p>
                <p className="text-xl font-bold text-indigo-700">
                  {coverage.unknownApplicabilityCount}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-amber-600" />
                  <span>
                    Missing Decisions Under Applicable Rules (
                    {coverage.buckets.missingDecisionsUnderApplicableRules.length})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {coverage.buckets.missingDecisionsUnderApplicableRules.length ===
                0 ? (
                  <p className="text-slate-500">
                    All applicable domain rules are satisfied.
                  </p>
                ) : (
                  coverage.buckets.missingDecisionsUnderApplicableRules.map(
                    (r) => (
                      <div
                        key={r.ruleId}
                        className="rounded-lg border border-amber-200 bg-amber-50/50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-amber-900">
                            {r.ruleId}
                          </span>
                          <Badge tone="amber">Missing Decision</Badge>
                        </div>
                        <p className="mt-1 font-medium text-slate-900">
                          {r.title}
                        </p>
                        <p className="mt-0.5 text-slate-600">
                          {r.applicabilityReason}
                        </p>
                      </div>
                    )
                  )
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileSearch className="h-4 w-4 text-slate-600" />
                  <span>
                    Not Applicable & Unknown Applicability Rules
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {[
                  ...coverage.buckets.notApplicableRules,
                  ...coverage.buckets.unknownApplicabilityRules,
                ].length === 0 ? (
                  <p className="text-slate-500">
                    No excluded or unknown-applicability rules recorded.
                  </p>
                ) : (
                  [
                    ...coverage.buckets.notApplicableRules,
                    ...coverage.buckets.unknownApplicabilityRules,
                  ].map((r) => (
                    <div
                      key={r.ruleId}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-800">
                          {r.ruleId}: {r.title}
                        </span>
                        <Badge
                          tone={
                            r.applicability === "not_applicable"
                              ? "neutral"
                              : "indigo"
                          }
                        >
                          {r.applicability.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="mt-1 text-slate-600">
                        {r.applicabilityReason}
                      </p>
                    </div>
                  ))
                )}

                {coverage.buckets.aiSuggestionsExtra.length > 0 && (
                  <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                    <p className="font-semibold text-indigo-900">
                      Unverified AI Extra Gap Suggestions (Informational Only)
                    </p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-indigo-800">
                      {coverage.buckets.aiSuggestionsExtra.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
