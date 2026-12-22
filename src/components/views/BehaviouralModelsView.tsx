"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Sparkles, Workflow } from "lucide-react";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

export function BehaviouralModelsView() {
  const { activeProject, setActiveDestination, openFindingExplanation } =
    useBriefReady();

  if (!activeProject) {
    return (
      <EmptyState
        title="No Behavioural Models Available"
        description="Analyze a client request first to run bounded FSM state-space exploration and hypothetical interpretation simulation."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const { fsm, interpretationSimulation, findings } =
    activeProject.verification;

  const fsmFindings = findings.filter(
    (f) => f.classification === "behavioural_failure"
  );

  const statusBadge =
    fsm.status === "verified_pass"
      ? { label: "Verified Pass", tone: "green" as const }
      : fsm.status === "verified_failure"
      ? { label: "Verified Failure (Counterexample Found)", tone: "red" as const }
      : fsm.status === "inconclusive"
      ? { label: "Inconclusive", tone: "amber" as const }
      : { label: "Unsupported / Incomplete Model", tone: "neutral" as const };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Behavioural Models (Bounded FSM) & Interpretation Simulator
          </h1>
          <p className="text-xs text-slate-500">
            Bounded BFS exploration (max {fsm.bounds.maxStates} states, depth{" "}
            {fsm.bounds.maxDepth}) generating reproducible counterexamples—never
            fabricated when a workflow model is unsupported.
          </p>
        </div>
        <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
      </div>

      {/* FSM Status & Bounds */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Workflow className="h-4 w-4 text-blue-600" />
                <span>Bounded FSM Verification Status</span>
              </CardTitle>
              <CardDescription>{fsm.reason}</CardDescription>
            </div>
            {fsmFindings[0] && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => openFindingExplanation(fsmFindings[0]!)}
              >
                <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
                <span>Why was this flagged?</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-slate-500">Explored States</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {fsm.bounds.exploredStates} / {fsm.bounds.maxStates}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-slate-500">Explored Transitions</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {fsm.bounds.exploredTransitions}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-slate-500">Max Depth Bound</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {fsm.bounds.maxDepth} steps
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-slate-500">Truncated</p>
            <p className="mt-1 font-mono text-base font-bold text-slate-900">
              {fsm.bounds.truncated ? "Yes (bound hit)" : "No"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Reproducible Counterexamples */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {fsm.failures.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            <span>Reproducible Counterexamples ({fsm.failures.length})</span>
          </CardTitle>
          <CardDescription>
            Exact state/transition traces leading to unreachable goals, dead-end
            states, or blocked workflows.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {fsm.failures.length === 0 ? (
            <p className="text-xs text-slate-500">
              {fsm.status === "verified_pass"
                ? "All goal states were reached within bounded exploration with no blocked transitions."
                : "No counterexample trace generated for the current state model."}
            </p>
          ) : (
            fsm.failures.map((fail, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-red-200 bg-red-50/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="red">{fail.type.replace(/_/g, " ")}</Badge>
                    {fail.affectedRequirementIds.map((id) => (
                      <span
                        key={id}
                        className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-800 border border-red-200"
                      >
                        {id}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="text-sm font-medium text-slate-900">
                  {fail.description}
                </p>

                {/* Step-by-step Counterexample Table */}
                <div className="overflow-x-auto rounded-lg border border-red-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Step</th>
                        <th className="px-3 py-2 font-semibold">State</th>
                        <th className="px-3 py-2 font-semibold">Event / Guard</th>
                        <th className="px-3 py-2 font-semibold">Next State</th>
                        <th className="px-3 py-2 font-semibold">Trace Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fail.counterexample.map((step) => (
                        <tr key={step.step}>
                          <td className="px-3 py-2 font-mono font-semibold">
                            #{step.step}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-800">
                            {step.state}
                          </td>
                          <td className="px-3 py-2 font-mono text-blue-700">
                            {step.event ?? "—"}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-800">
                            {step.nextState ?? "BLOCKED"}
                          </td>
                          <td className="px-3 py-2 text-slate-600">
                            {step.note}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Alert tone="info" title="Suggested Clarification">
                  {fail.suggestedClarification}
                </Alert>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* FSM State & Transition Table */}
      {fsm.model && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              FSM State & Transition Table
            </CardTitle>
            <CardDescription className="text-xs">
              Initial State:{" "}
              <span className="font-mono font-semibold text-slate-800">
                {fsm.model.initialState}
              </span>{" "}
              • Goal State(s):{" "}
              <span className="font-mono font-semibold text-slate-800">
                {fsm.model.goalStates.join(", ") || "None specified"}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">ID</th>
                  <th className="px-4 py-2.5 font-semibold">From</th>
                  <th className="px-4 py-2.5 font-semibold">Event</th>
                  <th className="px-4 py-2.5 font-semibold">To</th>
                  <th className="px-4 py-2.5 font-semibold">Guard / Block</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fsm.model.transitions.map((tr) => (
                  <tr key={tr.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-500">
                      {tr.id}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-800">
                      {tr.from}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-blue-700">
                      {tr.event}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-800">
                      {tr.to}
                    </td>
                    <td className="px-4 py-2.5">
                      {tr.blockedByRequirementId ? (
                        <Badge tone="red">
                          Blocked by {tr.blockedByRequirementId}
                        </Badge>
                      ) : tr.guard ? (
                        <span className="font-mono text-slate-700">
                          {tr.guard}
                        </span>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Hypothetical Interpretation Simulator */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <span>Interpretation Simulator</span>
              </CardTitle>
              <CardDescription>
                Bounded alternative interpretations for ambiguous requirements.
                Explicitly labeled hypothetical—never presented as client fact.
              </CardDescription>
            </div>
            <Badge tone="indigo">HYPOTHETICAL</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {interpretationSimulation.scenarios.length === 0 ? (
            <p className="text-xs text-slate-500">
              No ambiguous requirement terms requiring hypothetical
              interpretation branching.
            </p>
          ) : (
            interpretationSimulation.scenarios.map((scen, idx) => (
              <div
                key={`${scen.requirementId}-${idx}`}
                className="rounded-xl border border-indigo-200 bg-indigo-50/25 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="indigo">HYPOTHETICAL</Badge>
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {scen.requirementId}
                  </span>
                  <span className="text-xs text-slate-600">
                    Ambiguous term:{" "}
                    <strong className="text-indigo-900">
                      &ldquo;{scen.vagueTerm}&rdquo;
                    </strong>
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {scen.interpretations.map((opt, oIdx) => (
                    <div
                      key={oIdx}
                      className="rounded-lg border border-indigo-200/80 bg-white p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          {opt.label}
                        </span>
                        <Badge tone="neutral">{opt.estimatedRiskDelta}</Badge>
                      </div>
                      <p className="text-slate-700">
                        <strong>Assumed Spec:</strong> {opt.assumption}
                      </p>
                      <p className="text-slate-600">
                        <strong>Downstream Impact:</strong>{" "}
                        {opt.downstreamImpact}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
