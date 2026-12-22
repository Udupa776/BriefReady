"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FilePlus2,
  FileText,
  GitBranch,
  HelpCircle,
  ListChecks,
  ShieldAlert,
} from "lucide-react";
import { FINDING_ORIGIN_LABELS } from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { summarizeRisks } from "@/core";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatProviderLabel, formatReadinessLabel } from "@/components/layout/AppShell";

export function OverviewView() {
  const {
    activeProject,
    setActiveDestination,
    openFindingExplanation,
    openRiskExplanation,
  } = useBriefReady();

  if (!activeProject) {
    return (
      <EmptyState
        icon={<FilePlus2 className="h-6 w-6 text-blue-600" />}
        title="No Active Project Selected"
        description="Start a new requirement analysis by pasting a client brief or loading one of the 6 Demo Scenarios (A–F)—no account or sign-in required."
        action={
          <Button
            variant="primary"
            onClick={() => setActiveDestination("new-analysis")}
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Start New Analysis</span>
          </Button>
        }
      />
    );
  }

  const { rir, verification, risks, readiness, clarifications, lastAnalysisMeta } =
    activeProject;

  const riskSummary = summarizeRisks(risks);
  const providerInfo = formatProviderLabel(lastAnalysisMeta.providerUsed);
  const readinessInfo = formatReadinessLabel(readiness.status, readiness.totalScore);

  const confirmedCount = rir.requirements.filter(
    (r) => r.status === "confirmed"
  ).length;
  const approvedCount = rir.requirements.filter(
    (r) => r.approvalStatus === "approved"
  ).length;
  const openClarifications = clarifications.filter(
    (c) => c.status === "open"
  ).length;
  const criticalOrHighRisks = risks.filter(
    (r) =>
      (r.severity === "critical" || r.severity === "high") &&
      r.resolutionStatus === "open"
  );

  const topFindings = [...verification.findings]
    .sort((a, b) => {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.severity] - order[b.severity];
    })
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={readinessInfo.tone}>{readinessInfo.label}</Badge>
            <Badge tone={providerInfo.tone}>{providerInfo.label}</Badge>
            <Badge tone="neutral">
              Domain: {rir.domain.replace("_", " ")}
            </Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            {rir.projectTitle}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">{rir.summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setActiveDestination("requirements")}
          >
            <ListChecks className="h-4 w-4" />
            <span>Inspect Requirements</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveDestination("final-brief")}
          >
            <FileText className="h-4 w-4" />
            <span>View Final Brief</span>
          </Button>
        </div>
      </div>

      {/* Hard Cap / Deterministic Mode Notices */}
      {readiness.capApplied && (
        <Alert tone="error" title={`Readiness Capped at ${readiness.capApplied.cappedAt}/100`}>
          {readiness.capApplied.reason}
        </Alert>
      )}
      {lastAnalysisMeta.providerUsed === "deterministic" && (
        <Alert tone="warning" title="Deterministic Server Mode — No External AI Called">
          {lastAnalysisMeta.fallbackReason ??
            "BriefReady analyzed this brief on its server using deterministic rules. No external AI provider was called."}{" "}
          Saved projects persist in your browser&apos;s local storage unless you
          enable optional cloud sync.
        </Alert>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Readiness Score
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {readiness.totalScore}
              </span>
              <span className="text-xs text-slate-400">/ 100</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Heuristic engineering score
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Applicable KB Coverage
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {verification.coverage.applicableCount > 0
                  ? `${Math.round(verification.coverage.coveragePercentage)}%`
                  : "Not assessed"}
              </span>
              {verification.coverage.applicableCount > 0 && (
                <span className="text-xs text-slate-400">
                  ({verification.coverage.satisfiedCount}/
                  {verification.coverage.applicableCount})
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {verification.coverage.applicableCount > 0
                ? `${verification.coverage.missingDecisionCount} missing decision(s)`
                : "Limited domain-specific coverage"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Requirements & Review
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {rir.requirements.length}
              </span>
              <span className="text-xs text-emerald-600 font-medium">
                {confirmedCount} confirmed
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {approvedCount} human-approved (confirmed != approved)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Open / Critical Risks
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {riskSummary.openRisks}
              </span>
              <span className="text-xs text-red-600 font-medium">
                {criticalOrHighRisks.length} high/critical
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Highest risk score: {riskSummary.highestScore}/25
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">
              Open Clarifications
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {openClarifications}
              </span>
              <span className="text-xs text-slate-400">
                / {clarifications.length} total
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {activeProject.resolutionHistory.length} closed-loop cycle(s)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main 2-column grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 cols: Top Findings */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Priority Verification Findings</CardTitle>
              <CardDescription>
                Every finding declares its origin, exact evidence, and
                methodology.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => setActiveDestination("verification")}
            >
              <span>View All ({verification.findings.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {topFindings.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-600" />
                No verification findings detected.
              </div>
            ) : (
              topFindings.map((finding) => (
                <div
                  key={finding.findingId}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-slate-700">
                        {finding.findingId}
                      </span>
                      <Badge
                        tone={
                          finding.severity === "critical" ||
                          finding.severity === "high"
                            ? "red"
                            : finding.severity === "medium"
                            ? "amber"
                            : "blue"
                        }
                      >
                        {finding.severity}
                      </Badge>
                      <Badge tone="teal">
                        {FINDING_ORIGIN_LABELS[finding.origin]}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-slate-900">
                      {finding.title}
                    </p>
                    <p className="text-xs text-slate-500 line-clamp-1">
                      {finding.explanation}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => openFindingExplanation(finding)}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>Why was this flagged?</span>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Right col: Engine & Provenance Summary */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-blue-600" />
                <span>Execution Provenance</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Provider</span>
                <span className="font-semibold text-slate-900">
                  {providerInfo.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Model</span>
                <span className="font-mono text-slate-800">
                  {lastAnalysisMeta.modelUsed}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mode</span>
                <span className="font-mono text-slate-800">
                  {lastAnalysisMeta.analysisMode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">LLM API Requests</span>
                <span className="font-mono text-slate-800">
                  {lastAnalysisMeta.apiRequestCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Latency</span>
                <span className="font-mono text-slate-800">
                  {lastAnalysisMeta.latencyMs} ms
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">PII Redacted</span>
                <span className="font-semibold text-slate-800">
                  {lastAnalysisMeta.redactedInput ? "Yes" : "No"}
                </span>
              </div>
              {lastAnalysisMeta.tokenUsage && (
                <div className="flex justify-between border-t border-slate-100 pt-2">
                  <span className="text-slate-500">Tokens</span>
                  <span className="font-mono text-slate-800">
                    {lastAnalysisMeta.tokenUsage.totalTokens.toLocaleString()}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-teal-600" />
                <span>Verification Checks</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Contradictions</span>
                <Badge
                  tone={
                    verification.contradictions.deterministic.length > 0
                      ? "red"
                      : "green"
                  }
                >
                  {verification.contradictions.deterministic.length} deterministic
                  {verification.contradictions.aiSemanticCandidates.length > 0
                    ? ` + ${verification.contradictions.aiSemanticCandidates.length} AI`
                    : ""}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Dependency Cycles</span>
                <Badge
                  tone={
                    verification.dependencyGraph.cycles.length > 0
                      ? "red"
                      : "green"
                  }
                >
                  {verification.dependencyGraph.cycles.length} cycle(s)
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">FSM Behaviour</span>
                <Badge
                  tone={
                    verification.fsm.status === "verified_failure"
                      ? "red"
                      : verification.fsm.status === "verified_pass"
                      ? "green"
                      : "amber"
                  }
                >
                  {verification.fsm.status.replace("_", " ")}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Exact Source Quotes</span>
                <Badge tone="teal">
                  {verification.evidence.validExactMatches} /{" "}
                  {verification.evidence.totalChecked}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setActiveDestination("dependency-graph")}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Graph</span>
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setActiveDestination("risk-center")}
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>Risk Center</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {criticalOrHighRisks.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Top Open Risks</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {criticalOrHighRisks.slice(0, 3).map((risk) => (
                  <div
                    key={risk.id}
                    className="rounded-lg border border-red-100 bg-red-50/40 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {risk.id}: {risk.title}
                      </span>
                      <Badge tone="red">{risk.score}/25</Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => openRiskExplanation(risk)}
                      className="mt-1.5 text-[11px] font-medium text-blue-600 hover:underline"
                    >
                      Why was this flagged?
                    </button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
