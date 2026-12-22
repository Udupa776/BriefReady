"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, HelpCircle, ShieldAlert } from "lucide-react";
import {
  RISK_CATEGORY_LABELS,
  type RiskCategory,
  type RiskResolutionStatus,
} from "@/types";
import { summarizeRisks } from "@/core";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

const SEVERITY_COLORS: Record<string, string> = {
  critical: "#dc2626",
  high: "#ea580c",
  medium: "#d97706",
  low: "#2563eb",
};

export function RiskCenterView() {
  const {
    activeProject,
    setActiveDestination,
    openRiskExplanation,
    updateRiskResolution,
    pushToast,
  } = useBriefReady();

  const [statusFilter, setStatusFilter] = useState<RiskResolutionStatus | "all">(
    "all"
  );
  const [editingMitigationId, setEditingMitigationId] = useState<string | null>(
    null
  );
  const [mitigationDraft, setMitigationDraft] = useState("");

  const risks = useMemo(() => activeProject?.risks ?? [], [activeProject]);
  const summary = useMemo(() => summarizeRisks(risks), [risks]);

  const severityChartData = useMemo(
    () => [
      {
        name: "Critical",
        key: "critical",
        count: summary.bySeverity.critical ?? 0,
      },
      { name: "High", key: "high", count: summary.bySeverity.high ?? 0 },
      { name: "Medium", key: "medium", count: summary.bySeverity.medium ?? 0 },
      { name: "Low", key: "low", count: summary.bySeverity.low ?? 0 },
    ],
    [summary]
  );

  const categoryChartData = useMemo(() => {
    return (Object.keys(RISK_CATEGORY_LABELS) as RiskCategory[])
      .map((cat) => ({
        category: RISK_CATEGORY_LABELS[cat],
        count: summary.byCategory[cat] ?? 0,
      }))
      .filter((d) => d.count > 0);
  }, [summary]);

  const filteredRisks = useMemo(() => {
    if (statusFilter === "all") return risks;
    return risks.filter((r) => r.resolutionStatus === statusFilter);
  }, [risks, statusFilter]);

  if (!activeProject) {
    return (
      <EmptyState
        title="No Risk Assessment Available"
        description="Run an analysis first to inspect the 14-category risk register, likelihood × impact matrix, and readiness formula breakdown."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const { readiness } = activeProject;

  const readinessDimensions = [
    {
      label: "Completeness",
      weight: "25%",
      score: Math.round(readiness.completenessScore),
    },
    {
      label: "Ambiguity & Contradiction Resolution",
      weight: "25%",
      score: Math.round(readiness.ambiguityContradictionResolutionScore),
    },
    {
      label: "Critical Risk Resolution",
      weight: "15%",
      score: Math.round(readiness.criticalRiskResolutionScore),
    },
    {
      label: "Acceptance Criteria Coverage",
      weight: "15%",
      score: Math.round(readiness.acceptanceCriteriaCoverageScore),
    },
    {
      label: "Dependency Health",
      weight: "10%",
      score: Math.round(readiness.dependencyHealthScore),
    },
    {
      label: "Human Review",
      weight: "10%",
      score: Math.round(readiness.humanReviewScore),
    },
  ];

  // 5x5 matrix grid: likelihood 5 (top) down to 1, impact 1 (left) to 5 (right)
  const matrixCellColor = (l: number, i: number) => {
    const score = l * i;
    if (score >= 20) return "bg-red-100 border-red-300 text-red-900";
    if (score >= 12) return "bg-orange-100 border-orange-300 text-orange-900";
    if (score >= 6) return "bg-amber-50 border-amber-200 text-amber-900";
    return "bg-emerald-50 border-emerald-200 text-emerald-900";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Risk Center & Explainable Readiness Scoring
          </h1>
          <p className="text-xs text-slate-500">
            Heuristic engineering risk assessment across 14 categories (Score =
            Likelihood × Impact, 1–25). All metrics derive from real analysis
            outputs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="neutral">Total Risks: {summary.totalRisks}</Badge>
          <Badge tone={summary.openRisks > 0 ? "amber" : "green"}>
            Open: {summary.openRisks}
          </Badge>
          <Badge tone="green">
            Mitigated/Resolved: {summary.resolvedOrMitigatedRisks}
          </Badge>
        </div>
      </div>

      {/* Readiness Formula & Hard Cap Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-600" />
                <span>
                  Project Readiness Score: {readiness.totalScore} / 100
                </span>
              </CardTitle>
              <CardDescription>{readiness.disclaimer}</CardDescription>
            </div>
            <Badge
              tone={
                readiness.status === "ready_for_build"
                  ? "green"
                  : readiness.status === "needs_clarification"
                  ? "amber"
                  : "red"
              }
            >
              {readiness.status.replace(/_/g, " ").toUpperCase()}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {readiness.capApplied && (
            <Alert
              tone="error"
              title={`Hard Cap Applied: Capped at ${readiness.capApplied.cappedAt}/100 (Raw Weighted Score: ${Math.round(readiness.rawWeightedScore)})`}
            >
              {readiness.capApplied.reason}
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {readinessDimensions.map((dim) => (
              <div
                key={dim.label}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">
                    {dim.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    wt {dim.weight}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        dim.score >= 75
                          ? "bg-emerald-600"
                          : dim.score >= 50
                          ? "bg-amber-500"
                          : "bg-red-600"
                      }`}
                      style={{ width: `${dim.score}%` }}
                    />
                  </div>
                  <span className="font-mono font-bold text-slate-900">
                    {dim.score}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Charts + 5x5 Matrix */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Severity Chart */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-sm">Severity Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severityChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {severityChartData.map((entry) => (
                      <Cell
                        key={entry.key}
                        fill={SEVERITY_COLORS[entry.key] ?? "#64748b"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Category Chart */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-sm">Risks by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {categoryChartData.length === 0 ? (
              <div className="flex h-60 items-center justify-center text-xs text-slate-500">
                No risks recorded across categories.
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryChartData}
                    layout="vertical"
                    margin={{ left: 12, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fontSize: 10 }}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563eb" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 5x5 Likelihood x Impact Matrix */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-sm">
              5×5 Likelihood × Impact Matrix
            </CardTitle>
            <CardDescription className="text-xs">
              Rows: Likelihood (5→1), Cols: Impact (1→5)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-6 gap-1 text-center text-[11px]">
              <div />
              {[1, 2, 3, 4, 5].map((imp) => (
                <div key={imp} className="font-semibold text-slate-500">
                  I:{imp}
                </div>
              ))}
              {[5, 4, 3, 2, 1].map((lik) => (
                <React.Fragment key={lik}>
                  <div className="flex items-center justify-center font-semibold text-slate-500">
                    L:{lik}
                  </div>
                  {[1, 2, 3, 4, 5].map((imp) => {
                    const cellRisks = risks.filter(
                      (r) => r.likelihood === lik && r.impact === imp
                    );
                    return (
                      <div
                        key={`${lik}-${imp}`}
                        title={`Likelihood ${lik} × Impact ${imp} = ${lik * imp} (${cellRisks.length} risks)`}
                        className={`flex h-10 flex-col items-center justify-center rounded border ${matrixCellColor(
                          lik,
                          imp
                        )}`}
                      >
                        <span className="font-bold">
                          {cellRisks.length > 0 ? cellRisks.length : "·"}
                        </span>
                      </div>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Risk Register */}
      <Card>
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" />
              <span>Project Risk Register ({filteredRisks.length})</span>
            </CardTitle>
            <CardDescription>
              Update mitigation plans or resolution status, then click Reverify
              Now to recalculate readiness.
            </CardDescription>
          </div>
          <select
            aria-label="Filter risks by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as RiskResolutionStatus | "all")
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All Statuses ({risks.length})</option>
            <option value="open">Open</option>
            <option value="mitigated">Mitigated</option>
            <option value="accepted">Accepted</option>
            <option value="resolved">Resolved</option>
          </select>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 p-0">
          {filteredRisks.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No risks match the selected filter.
            </div>
          ) : (
            filteredRisks.map((risk) => (
              <div key={risk.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-slate-800">
                        {risk.id}
                      </span>
                      <Badge
                        tone={
                          risk.severity === "critical" ||
                          risk.severity === "high"
                            ? "red"
                            : risk.severity === "medium"
                            ? "amber"
                            : "blue"
                        }
                      >
                        Score {risk.score}/25 ({risk.likelihood}×{risk.impact})
                      </Badge>
                      <Badge tone="teal">
                        {RISK_CATEGORY_LABELS[risk.category]}
                      </Badge>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {risk.title}
                    </h3>
                    <p className="text-xs text-slate-600">{risk.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Resolution status for ${risk.id}`}
                      value={risk.resolutionStatus}
                      onChange={(e) => {
                        updateRiskResolution(
                          risk.id,
                          e.target.value as RiskResolutionStatus
                        );
                        pushToast({
                          tone: "info",
                          title: `${risk.id} status updated`,
                          description: "Click Reverify Now to refresh readiness.",
                        });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                    >
                      <option value="open">Open</option>
                      <option value="mitigated">Mitigated</option>
                      <option value="accepted">Accepted</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => openRiskExplanation(risk)}
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
                      <span>Why was this flagged?</span>
                    </Button>
                  </div>
                </div>

                {/* Mitigation */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  {editingMitigationId === risk.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={mitigationDraft}
                        onChange={(e) => setMitigationDraft(e.target.value)}
                        className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setEditingMitigationId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="xs"
                          onClick={() => {
                            updateRiskResolution(
                              risk.id,
                              risk.resolutionStatus,
                              mitigationDraft
                            );
                            setEditingMitigationId(null);
                            pushToast({
                              tone: "success",
                              title: `Saved mitigation note for ${risk.id}`,
                            });
                          }}
                        >
                          Save Mitigation
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-slate-700">
                        <strong>Mitigation: </strong>
                        {risk.mitigationRecommendation}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMitigationId(risk.id);
                          setMitigationDraft(risk.mitigationRecommendation);
                        }}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        Edit Mitigation
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
