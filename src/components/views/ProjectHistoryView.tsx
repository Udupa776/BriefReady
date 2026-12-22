"use client";

import React, { useMemo, useState } from "react";
import {
  Camera,
  Cloud,
  Edit2,
  FolderOpen,
  GitCompare,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { ProjectRecord, WhatIfScenarioResult } from "@/types";
import {
  analyzeScopeImpact,
  diffRevisions,
  runWhatIfSimulation,
  type WhatIfMutation,
} from "@/core";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Tabs } from "@/components/ui/Tabs";

export function ProjectHistoryView() {
  const {
    activeProject,
    projects,
    cloudSummaries,
    health,
    cloudStorageConsent,
    selectProject,
    deleteProject,
    renameProject,
    createManualProject,
    syncProjectToCloud,
    loadCloudProject,
    saveManualRevisionSnapshot,
    updateRirStakeholdersAndObjectives,
    setActiveDestination,
    pushToast,
  } = useBriefReady();

  const [tab, setTab] = useState<
    "projects" | "revisions" | "impact" | "stakeholders" | "whatif"
  >("projects");

  // Project CRUD dialogs
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [renameTarget, setRenameTarget] = useState<ProjectRecord | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);

  // Snapshot & Diff
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [fromVer, setFromVer] = useState<number>(1);
  const [toVer, setToVer] = useState<number>(2);

  // Scope Impact
  const [impactSelectedIds, setImpactSelectedIds] = useState<string[]>([]);

  // Stakeholder / Objective forms
  const [stakeholderName, setStakeholderName] = useState("");
  const [stakeholderRole, setStakeholderRole] = useState("");
  const [objectiveText, setObjectiveText] = useState("");

  // What-If Simulator
  const [whatIfType, setWhatIfType] =
    useState<WhatIfMutation["type"]>("approve_all");
  const [whatIfReqId, setWhatIfReqId] = useState<string>("");
  const [whatIfNewTitle, setWhatIfNewTitle] = useState("");
  const [whatIfResult, setWhatIfResult] = useState<WhatIfScenarioResult | null>(
    null
  );

  const revisions = useMemo(
    () => activeProject?.revisions ?? [],
    [activeProject]
  );

  const effectiveFromVer = revisions.some((r) => r.version === fromVer)
    ? fromVer
    : revisions[0]?.version ?? 1;
  const effectiveToVer = revisions.some((r) => r.version === toVer)
    ? toVer
    : revisions[revisions.length - 1]?.version ?? 1;

  const versionDiff = useMemo(() => {
    if (revisions.length < 2) return null;
    const fromSnap = revisions.find((r) => r.version === effectiveFromVer);
    const toSnap = revisions.find((r) => r.version === effectiveToVer);
    if (!fromSnap || !toSnap) return null;
    return diffRevisions(fromSnap, toSnap);
  }, [revisions, effectiveFromVer, effectiveToVer]);

  const scopeImpact = useMemo(() => {
    if (!activeProject || impactSelectedIds.length === 0) return null;
    return analyzeScopeImpact(
      activeProject.rir,
      impactSelectedIds,
      activeProject.verification
    );
  }, [activeProject, impactSelectedIds]);

  const handleRunWhatIf = () => {
    if (!activeProject) return;
    const fallbackReqId =
      whatIfReqId || activeProject.rir.requirements[0]?.id || "";

    let mutation: WhatIfMutation;
    if (whatIfType === "approve_all") {
      mutation = { type: "approve_all" };
    } else if (whatIfType === "approve_requirement") {
      if (!fallbackReqId) return;
      mutation = { type: "approve_requirement", requirementId: fallbackReqId };
    } else if (whatIfType === "resolve_ambiguity") {
      if (!fallbackReqId) return;
      mutation = {
        type: "resolve_ambiguity",
        requirementId: fallbackReqId,
        acceptanceCriteria: ["Measurable latency <= 300ms p95 verified in CI"],
      };
    } else if (whatIfType === "drop_requirement") {
      if (!fallbackReqId) return;
      mutation = { type: "drop_requirement", requirementId: fallbackReqId };
    } else {
      mutation = {
        type: "add_requirement",
        title: whatIfNewTitle.trim() || "Simulated Security Requirement",
        description:
          whatIfNewTitle.trim() ||
          "Enforce TLS 1.3 and role-based authorization checks.",
        requirementType: "non_functional",
        priority: "high",
        acceptanceCriteria: ["Automated RBAC test coverage >= 95%"],
      };
    }

    const res = runWhatIfSimulation(activeProject, mutation);
    setWhatIfResult(res);
  };

  const handleAddStakeholder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !stakeholderName.trim() || !stakeholderRole.trim()) {
      return;
    }
    const next = [
      ...activeProject.rir.stakeholders,
      {
        id: `STK-${activeProject.rir.stakeholders.length + 1}`,
        name: stakeholderName.trim(),
        role: stakeholderRole.trim(),
        ownedRequirementIds: [],
      },
    ];
    updateRirStakeholdersAndObjectives({ stakeholders: next });
    setStakeholderName("");
    setStakeholderRole("");
    pushToast({ tone: "success", title: "Stakeholder added" });
  };

  const handleAddObjective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !objectiveText.trim()) return;
    const next = [
      ...activeProject.rir.businessObjectives,
      {
        id: `OBJ-${activeProject.rir.businessObjectives.length + 1}`,
        statement: objectiveText.trim(),
        linkedRequirementIds: [],
      },
    ];
    updateRirStakeholdersAndObjectives({ businessObjectives: next });
    setObjectiveText("");
    pushToast({ tone: "success", title: "Business objective added" });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Project History, Versioning & Impact Lifecycle
          </h1>
          <p className="text-xs text-slate-500">
            Manage saved workspaces, compare revisions, analyze dependency scope
            impact, map stakeholders, and run deterministic What-If simulations.
          </p>
        </div>
        <Tabs
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: "projects", label: "Saved Projects", badge: projects.length },
            {
              id: "revisions",
              label: "Revisions & Diff",
              badge: revisions.length,
            },
            { id: "impact", label: "Scope Impact" },
            { id: "stakeholders", label: "Stakeholders & Approvals" },
            { id: "whatif", label: "What-If Simulator" },
          ]}
        />
      </div>

      {/* Saved Projects Tab */}
      {tab === "projects" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              All projects persist locally in your browser automatically.
            </p>
            <div className="flex flex-wrap gap-2">
              {activeProject &&
                health?.persistence.supabaseConfigured &&
                cloudStorageConsent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void syncProjectToCloud()}
                  >
                    <Cloud className="h-4 w-4 text-blue-600" />
                    <span>Sync Active to Supabase</span>
                  </Button>
                )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => setNewProjectOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>New Blank Workspace</span>
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {projects.length === 0 ? (
              <Card className="md:col-span-2">
                <CardContent className="p-8 text-center text-sm text-slate-500">
                  No saved projects in browser storage yet. Run an analysis or
                  create a blank workspace.
                </CardContent>
              </Card>
            ) : (
              projects.map((p) => {
                const isActive = activeProject?.id === p.id;
                return (
                  <Card
                    key={p.id}
                    className={
                      isActive
                        ? "border-blue-500 ring-1 ring-blue-500/20"
                        : undefined
                    }
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="truncate text-sm font-semibold text-slate-900">
                              {p.name}
                            </h3>
                            {isActive && <Badge tone="blue">Active</Badge>}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {p.rir.domain.replace("_", " ")} •{" "}
                            {p.rir.requirements.length} reqs • {p.risks.length}{" "}
                            risks • Updated{" "}
                            {new Date(p.updatedAt).toLocaleString()}
                          </p>
                        </div>
                        <Badge
                          tone={
                            p.readiness.status === "ready_for_build"
                              ? "green"
                              : p.readiness.status === "needs_clarification"
                              ? "amber"
                              : "red"
                          }
                        >
                          {p.readiness.totalScore}/100
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                        {!isActive && (
                          <Button
                            variant="primary"
                            size="xs"
                            onClick={() => selectProject(p.id)}
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>Open</span>
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setRenameTarget(p);
                            setRenameValue(p.name);
                          }}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>Rename</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => setDeleteTarget(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {health?.persistence.supabaseConfigured && cloudSummaries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Cloud className="h-4 w-4 text-blue-600" />
                  <span>Cloud Projects (Session-Isolated Supabase)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {cloudSummaries.map((cs) => (
                  <div
                    key={cs.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{cs.name}</p>
                      <p className="text-slate-500">
                        {cs.requirementCount} reqs • Readiness {cs.readinessScore}
                        /100
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => void loadCloudProject(cs.id)}
                    >
                      Load from Cloud
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* EmptyState guard for project-scoped sub-tabs */}
      {tab !== "projects" && !activeProject && (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6 text-blue-600" />}
          title="No Active Project Selected"
          description="Select or create a workspace in Saved Projects, or run a New Analysis first to inspect revisions, scope impact, stakeholders, or What-If simulations."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => setTab("projects")}>
                View Saved Projects
              </Button>
              <Button
                variant="primary"
                onClick={() => setActiveDestination("new-analysis")}
              >
                New Analysis
              </Button>
            </div>
          }
        />
      )}

      {/* Revisions & Diff Tab */}
      {tab === "revisions" && activeProject && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm">Revision Snapshots</CardTitle>
                <CardDescription>
                  Immutable requirement snapshots across initial compile,
                  clarifications, and manual edits.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={snapshotLabel}
                  onChange={(e) => setSnapshotLabel(e.target.value)}
                  placeholder="Snapshot label..."
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <Button
                  variant="primary"
                  size="xs"
                  onClick={() => {
                    saveManualRevisionSnapshot(snapshotLabel);
                    setSnapshotLabel("");
                  }}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Save Snapshot</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100 p-0 text-xs">
              {revisions.map((rev) => (
                <div
                  key={rev.version}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900">
                      v{rev.version}
                    </span>{" "}
                    <span className="font-medium text-slate-800">
                      {rev.label}
                    </span>
                    <p className="text-[11px] text-slate-500">
                      {rev.author} • {new Date(rev.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">
                      {rev.rirSnapshot.requirements.length} reqs
                    </Badge>
                    <Badge tone="blue">Readiness {rev.readinessScore}</Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <GitCompare className="h-4 w-4 text-blue-600" />
                <span>Split Version Comparison</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {revisions.length < 2 ? (
                <p className="text-slate-500">
                  Save at least 2 revision snapshots (or run a closed-loop
                  clarification) to compare versions.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2">
                      <span className="font-semibold text-slate-600">From:</span>
                      <select
                        value={effectiveFromVer}
                        onChange={(e) => setFromVer(Number(e.target.value))}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        {revisions.map((r) => (
                          <option key={r.version} value={r.version}>
                            v{r.version} — {r.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="font-semibold text-slate-600">To:</span>
                      <select
                        value={effectiveToVer}
                        onChange={(e) => setToVer(Number(e.target.value))}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        {revisions.map((r) => (
                          <option key={r.version} value={r.version}>
                            v{r.version} — {r.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {versionDiff && (
                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                        <p className="font-semibold text-emerald-900">
                          Added ({versionDiff.added.length})
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {versionDiff.added.map((r) => (
                            <li key={r.id} className="font-mono">
                              + {r.id}: {r.title}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-red-200 bg-red-50/40 p-3">
                        <p className="font-semibold text-red-900">
                          Removed ({versionDiff.removed.length})
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {versionDiff.removed.map((r) => (
                            <li key={r.id} className="font-mono">
                              - {r.id}: {r.title}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                        <p className="font-semibold text-amber-900">
                          Modified ({versionDiff.modified.length})
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {versionDiff.modified.map((m) => (
                            <li key={m.requirementId}>
                              <span className="font-mono font-semibold">
                                ~ {m.requirementId}
                              </span>{" "}
                              ({m.changedFields.join(", ")})
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Scope Impact Tab */}
      {tab === "impact" && activeProject && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-teal-600" />
              <span>Dependency-Based Scope Change Impact Analyzer</span>
            </CardTitle>
            <CardDescription>
              Select one or more requirements to compute direct and transitive
              downstream impact across deliverables and business objectives.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              {activeProject.rir.requirements.map((r) => {
                const selected = impactSelectedIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      setImpactSelectedIds((prev) =>
                        selected
                          ? prev.filter((id) => id !== r.id)
                          : [...prev, r.id]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1.5 font-mono transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50 font-semibold text-blue-900"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {r.id}
                  </button>
                );
              })}
            </div>

            {scopeImpact ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="font-medium text-slate-900">
                  {scopeImpact.summary}
                </p>
                <div className="grid gap-3 sm:grid-cols-2 pt-2">
                  <div>
                    <p className="font-semibold text-slate-700">
                      Directly Impacted ({scopeImpact.directlyImpactedIds.length})
                    </p>
                    <p className="mt-1 font-mono text-slate-600">
                      {scopeImpact.directlyImpactedIds.join(", ") || "None"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700">
                      Transitively Impacted (
                      {scopeImpact.transitivelyImpactedIds.length})
                    </p>
                    <p className="mt-1 font-mono text-slate-600">
                      {scopeImpact.transitivelyImpactedIds.join(", ") || "None"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700">
                      Impacted Deliverables (
                      {scopeImpact.impactedDeliverables.length})
                    </p>
                    <p className="mt-1 text-slate-600">
                      {scopeImpact.impactedDeliverables.join(", ") || "None"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700">
                      Impacted Business Objectives (
                      {scopeImpact.impactedObjectives.length})
                    </p>
                    <p className="mt-1 text-slate-600">
                      {scopeImpact.impactedObjectives.join(", ") || "None"}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-slate-500">
                Select at least one requirement above to compute scope impact.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Stakeholders & Approvals Tab */}
      {tab === "stakeholders" && activeProject && (
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-blue-600" />
                <span>Stakeholders & Business Objectives</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2">
                <p className="font-semibold text-slate-700">
                  Stakeholders ({activeProject.rir.stakeholders.length})
                </p>
                {activeProject.rir.stakeholders.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded border border-slate-200 p-2"
                  >
                    <span>
                      <strong>{s.name}</strong> — {s.role}
                    </span>
                    <Badge tone="neutral">{s.id}</Badge>
                  </div>
                ))}
                <form onSubmit={handleAddStakeholder} className="flex gap-2">
                  <input
                    type="text"
                    value={stakeholderName}
                    onChange={(e) => setStakeholderName(e.target.value)}
                    placeholder="Name"
                    className="flex-1 rounded border border-slate-300 px-2 py-1"
                  />
                  <input
                    type="text"
                    value={stakeholderRole}
                    onChange={(e) => setStakeholderRole(e.target.value)}
                    placeholder="Role"
                    className="flex-1 rounded border border-slate-300 px-2 py-1"
                  />
                  <Button type="submit" size="xs" variant="outline">
                    Add
                  </Button>
                </form>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <p className="font-semibold text-slate-700">
                  Business Objectives (
                  {activeProject.rir.businessObjectives.length})
                </p>
                {activeProject.rir.businessObjectives.map((obj) => (
                  <div
                    key={obj.id}
                    className="rounded border border-slate-200 bg-slate-50 p-2"
                  >
                    <span className="font-mono font-semibold text-slate-700">
                      {obj.id}:{" "}
                    </span>
                    {obj.statement}
                  </div>
                ))}
                <form onSubmit={handleAddObjective} className="flex gap-2">
                  <input
                    type="text"
                    value={objectiveText}
                    onChange={(e) => setObjectiveText(e.target.value)}
                    placeholder="New business objective..."
                    className="flex-1 rounded border border-slate-300 px-2 py-1"
                  />
                  <Button type="submit" size="xs" variant="outline">
                    Add
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">
                Human Approval Audit Log ({activeProject.approvalHistory.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {activeProject.approvalHistory.length === 0 ? (
                <p className="text-slate-500">
                  No explicit human approval actions recorded yet. Approve or
                  flag requirements in the Requirements view.
                </p>
              ) : (
                activeProject.approvalHistory.map((ap) => (
                  <div
                    key={ap.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-800">
                        {ap.requirementId}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(ap.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-700">
                      {ap.actorLabel}:{" "}
                      <span className="font-mono">{ap.previousStatus}</span> →{" "}
                      <span className="font-mono font-semibold">
                        {ap.newStatus}
                      </span>
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* What-If Simulator Tab */}
      {tab === "whatif" && activeProject && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <span>Deterministic What-If Simulator</span>
            </CardTitle>
            <CardDescription>
              Simulate requirement approvals, ambiguity resolution, additions, or
              drops without mutating your active project.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="font-semibold text-slate-700">
                  Simulation Scenario
                </label>
                <select
                  value={whatIfType}
                  onChange={(e) =>
                    setWhatIfType(e.target.value as WhatIfMutation["type"])
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  <option value="approve_all">Approve All Requirements</option>
                  <option value="approve_requirement">
                    Approve Selected Requirement
                  </option>
                  <option value="resolve_ambiguity">
                    Resolve Ambiguity on Selected Req
                  </option>
                  <option value="drop_requirement">
                    Drop Selected Requirement
                  </option>
                  <option value="add_requirement">
                    Add High-Priority NFR
                  </option>
                </select>
              </div>

              {(whatIfType === "approve_requirement" ||
                whatIfType === "resolve_ambiguity" ||
                whatIfType === "drop_requirement") && (
                <div>
                  <label className="font-semibold text-slate-700">
                    Target Requirement
                  </label>
                  <select
                    value={
                      whatIfReqId || activeProject.rir.requirements[0]?.id || ""
                    }
                    onChange={(e) => setWhatIfReqId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  >
                    {activeProject.rir.requirements.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.id}: {r.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {whatIfType === "add_requirement" && (
                <div>
                  <label className="font-semibold text-slate-700">
                    Simulated Title
                  </label>
                  <input
                    type="text"
                    value={whatIfNewTitle}
                    onChange={(e) => setWhatIfNewTitle(e.target.value)}
                    placeholder="Enforce TLS 1.3 + RBAC"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </div>
              )}

              <div className="flex items-end">
                <Button variant="primary" size="sm" onClick={handleRunWhatIf}>
                  Run Simulation
                </Button>
              </div>
            </div>

            {whatIfResult && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">
                    {whatIfResult.scenarioLabel}
                  </span>
                  <Badge
                    tone={
                      whatIfResult.readinessDelta >= 0 ? "green" : "red"
                    }
                  >
                    Readiness Delta:{" "}
                    {whatIfResult.readinessDelta >= 0
                      ? `+${whatIfResult.readinessDelta}`
                      : whatIfResult.readinessDelta}
                  </Badge>
                </div>
                <p className="text-slate-700">
                  {whatIfResult.mutationDescription}
                </p>
                <div className="grid gap-3 sm:grid-cols-4 pt-2">
                  <div className="rounded bg-white p-2.5 border border-slate-200">
                    <p className="text-slate-500">Baseline Readiness</p>
                    <p className="font-mono text-base font-bold">
                      {whatIfResult.baselineReadiness}/100
                    </p>
                  </div>
                  <div className="rounded bg-white p-2.5 border border-slate-200">
                    <p className="text-slate-500">Simulated Readiness</p>
                    <p className="font-mono text-base font-bold text-indigo-700">
                      {whatIfResult.simulatedReadiness}/100
                    </p>
                  </div>
                  <div className="rounded bg-white p-2.5 border border-slate-200">
                    <p className="text-slate-500">Baseline Risks</p>
                    <p className="font-mono text-base font-bold">
                      {whatIfResult.baselineRiskCount}
                    </p>
                  </div>
                  <div className="rounded bg-white p-2.5 border border-slate-200">
                    <p className="text-slate-500">Simulated Risks</p>
                    <p className="font-mono text-base font-bold">
                      {whatIfResult.simulatedRiskCount}
                    </p>
                  </div>
                </div>
                {whatIfResult.newlyResolvedFindings.length > 0 && (
                  <Alert tone="success" title="Newly Resolved Findings">
                    {whatIfResult.newlyResolvedFindings.join(", ")}
                  </Alert>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Blank Workspace Dialog */}
      <Dialog
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        title="Create New Blank Project Workspace"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newProjectName.trim()) return;
            createManualProject(newProjectName);
            setNewProjectName("");
            setNewProjectOpen(false);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={newProjectName}
            onChange={(e) => setNewProjectName(e.target.value)}
            placeholder="Project Name..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setNewProjectOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Create Workspace
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Rename Project Dialog */}
      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename Project"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (renameTarget && renameValue.trim()) {
              renameProject(renameTarget.id, renameValue);
              setRenameTarget(null);
            }
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Name
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Project Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void deleteProject(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        title={`Delete "${deleteTarget?.name ?? ""}"?`}
        description="This permanently removes the project from browser storage (and Supabase if synced)."
        confirmLabel="Delete Project"
      />
    </div>
  );
}
