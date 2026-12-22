"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  HelpCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  XCircle,
  AlertCircle,
} from "lucide-react";
import {
  REQUIREMENT_ORIGIN_LABELS,
  type ApprovalStatus,
  type PriorityLevel,
  type RequirementItem,
  type RequirementOrigin,
  type RequirementStatus,
  type RequirementType,
} from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";

function statusTone(status: RequirementStatus): BadgeTone {
  if (status === "confirmed") return "green";
  if (status === "conflicting") return "red";
  return "amber";
}

function originTone(origin: RequirementOrigin): BadgeTone {
  if (origin === "explicit_client_requirement") return "blue";
  if (origin === "ai_inferred_assumption") return "indigo";
  if (origin === "clarification_derived_requirement") return "teal";
  return "neutral";
}

function approvalTone(approval: ApprovalStatus): BadgeTone {
  if (approval === "approved") return "green";
  if (approval === "rejected") return "red";
  if (approval === "needs_revision") return "amber";
  return "neutral";
}

function HighlightedSourceText({
  text,
  selectedReq,
}: {
  text: string;
  selectedReq: RequirementItem | null;
}) {
  if (!text) {
    return (
      <p className="text-xs italic text-slate-500">
        No original client request text recorded for this workspace.
      </p>
    );
  }

  const start = selectedReq?.sourceStartOffset ?? null;
  const end = selectedReq?.sourceEndOffset ?? null;
  const hasValidRange =
    start !== null &&
    end !== null &&
    start >= 0 &&
    end > start &&
    end <= text.length;

  if (!hasValidRange) {
    return (
      <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 font-sans">
        {text}
      </div>
    );
  }

  const before = text.slice(0, start);
  const highlighted = text.slice(start, end);
  const after = text.slice(end);

  return (
    <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 font-sans">
      <span>{before}</span>
      <mark className="rounded bg-blue-100 px-1 py-0.5 font-medium text-blue-950 ring-2 ring-blue-400">
        {highlighted}
      </mark>
      <span>{after}</span>
    </div>
  );
}

export function RequirementsView() {
  const {
    activeProject,
    setActiveDestination,
    updateRequirement,
    addRequirement,
    deleteRequirement,
    setRequirementApproval,
    openRequirementExplanation,
    pushToast,
  } = useBriefReady();

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<RequirementStatus | "all">("all");
  const [originFilter, setOriginFilter] = useState<RequirementOrigin | "all">("all");
  const [approvalFilter, setApprovalFilter] = useState<ApprovalStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Edit modal / inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    type: RequirementType;
    priority: PriorityLevel;
    status: RequirementStatus;
    category: string;
    acceptanceCriteriaText: string;
    dependenciesText: string;
  } | null>(null);

  // Add requirement modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newForm, setNewForm] = useState<{
    title: string;
    description: string;
    type: RequirementType;
    priority: PriorityLevel;
    category: string;
    acceptanceCriteriaText: string;
  }>({
    title: "",
    description: "",
    type: "functional",
    priority: "medium",
    category: "General",
    acceptanceCriteriaText: "",
  });

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<RequirementItem | null>(null);

  const requirements = useMemo(
    () => activeProject?.rir.requirements ?? [],
    [activeProject]
  );

  const filteredRequirements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requirements.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (originFilter !== "all" && r.origin !== originFilter) return false;
      if (approvalFilter !== "all" && r.approvalStatus !== approvalFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.id} ${r.title} ${r.description} ${r.category} ${
          r.sourceQuote ?? ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requirements, statusFilter, originFilter, approvalFilter, searchQuery]);

  const selectedReq = useMemo(
    () =>
      requirements.find((r) => r.id === selectedReqId) ??
      filteredRequirements[0] ??
      null,
    [requirements, selectedReqId, filteredRequirements]
  );

  if (!activeProject) {
    return (
      <EmptyState
        title="No Project Loaded"
        description="Analyze a client request first to inspect and edit structured requirements."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Go to New Analysis
          </Button>
        }
      />
    );
  }

  const startEditing = (req: RequirementItem) => {
    setEditingId(req.id);
    setEditForm({
      title: req.title,
      description: req.description,
      type: req.type,
      priority: req.priority,
      status: req.status,
      category: req.category,
      acceptanceCriteriaText: req.acceptanceCriteria.join("\n"),
      dependenciesText: req.dependencies.join(", "),
    });
  };

  const saveEdit = (reqId: string) => {
    if (!editForm || editForm.title.trim().length < 3) {
      pushToast({
        tone: "error",
        title: "Invalid title",
        description: "Title must be at least 3 characters.",
      });
      return;
    }
    const criteria = editForm.acceptanceCriteriaText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const deps = editForm.dependenciesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    updateRequirement(reqId, {
      title: editForm.title.trim(),
      description: editForm.description.trim(),
      type: editForm.type,
      priority: editForm.priority,
      status: editForm.status,
      category: editForm.category.trim() || "General",
      acceptanceCriteria: criteria,
      dependencies: deps,
    });
    setEditingId(null);
    setEditForm(null);
    pushToast({
      tone: "info",
      title: `Updated ${reqId}`,
      description: "Verification marked stale until reverified.",
    });
  };

  const handleCreateRequirement = (e: React.FormEvent) => {
    e.preventDefault();
    if (newForm.title.trim().length < 3) {
      pushToast({
        tone: "error",
        title: "Title too short",
        description: "Please enter at least 3 characters for the title.",
      });
      return;
    }
    const created = addRequirement({
      title: newForm.title,
      description: newForm.description || newForm.title,
      type: newForm.type,
      priority: newForm.priority,
      category: newForm.category || "General",
      acceptanceCriteria: newForm.acceptanceCriteriaText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    });
    if (created) {
      setSelectedReqId(created.id);
    }
    setShowAddModal(false);
    setNewForm({
      title: "",
      description: "",
      type: "functional",
      priority: "medium",
      category: "General",
      acceptanceCriteriaText: "",
    });
  };

  const copyRequirement = async (req: RequirementItem) => {
    const formatted = [
      `[${req.id}] ${req.title}`,
      `Type: ${req.type} | Status: ${req.status} | Origin: ${REQUIREMENT_ORIGIN_LABELS[req.origin]} | Approval: ${req.approvalStatus} | Priority: ${req.priority}`,
      `Description: ${req.description}`,
      req.sourceQuote ? `Source Quote: "${req.sourceQuote}"` : null,
      req.acceptanceCriteria.length > 0
        ? `Acceptance Criteria:\n${req.acceptanceCriteria.map((c) => `- ${c}`).join("\n")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(formatted);
      pushToast({ tone: "success", title: `Copied ${req.id} to clipboard` });
    } catch {
      pushToast({
        tone: "error",
        title: "Clipboard copy unavailable",
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Requirements & Split Source Comparison
          </h1>
          <p className="text-xs text-slate-500">
            Select any requirement to highlight its exact UTF-16 source span on
            the left. Confirmed status never implies human approval.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
          <Plus className="h-4 w-4" />
          <span>Add Requirement</span>
        </Button>
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, title, quote..."
                aria-label="Search requirements"
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as RequirementStatus | "all")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Statuses ({requirements.length})</option>
              <option value="confirmed">Confirmed</option>
              <option value="ambiguous">Ambiguous</option>
              <option value="missing">Missing Decision</option>
              <option value="conflicting">Conflicting</option>
            </select>

            <select
              aria-label="Filter by origin"
              value={originFilter}
              onChange={(e) =>
                setOriginFilter(e.target.value as RequirementOrigin | "all")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Origins</option>
              <option value="explicit_client_requirement">
                Explicit Client Requirement
              </option>
              <option value="ai_inferred_assumption">
                AI-Inferred Assumption
              </option>
              <option value="human_added_requirement">
                Human-Added Requirement
              </option>
              <option value="clarification_derived_requirement">
                Clarification-Derived
              </option>
            </select>

            <select
              aria-label="Filter by approval status"
              value={approvalFilter}
              onChange={(e) =>
                setApprovalFilter(e.target.value as ApprovalStatus | "all")
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="all">All Approval States</option>
              <option value="approved">Approved</option>
              <option value="unreviewed">Unreviewed</option>
              <option value="needs_revision">Needs Revision</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Split Comparison Pane */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Pane: Original Source Request with Interactive Highlight */}
        <Card className="lg:col-span-5 lg:sticky lg:top-24 lg:self-start">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm">
                  Original Client Request
                </CardTitle>
                <CardDescription className="text-xs">
                  {selectedReq
                    ? selectedReq.sourceStartOffset !== null &&
                      selectedReq.sourceEndOffset !== null
                      ? `Highlighting ${selectedReq.id} (${selectedReq.sourceStartOffset}..${selectedReq.sourceEndOffset})`
                      : `${selectedReq.id} has no direct client source span (${REQUIREMENT_ORIGIN_LABELS[selectedReq.origin]})`
                    : "Select a requirement to highlight its source span"}
                </CardDescription>
              </div>
              {selectedReq && (
                <Badge tone="neutral" className="font-mono">
                  {selectedReq.id}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="max-h-[65vh] overflow-y-auto">
            <HighlightedSourceText
              text={activeProject.rir.originalRequestText}
              selectedReq={selectedReq}
            />
          </CardContent>
        </Card>

        {/* Right Pane: Structured RIR Items */}
        <div className="space-y-3 lg:col-span-7">
          {filteredRequirements.length === 0 ? (
            <EmptyState
              title="No matching requirements"
              description="Adjust your filters or add a new requirement manually."
            />
          ) : (
            filteredRequirements.map((req) => {
              const isSelected = selectedReq?.id === req.id;
              const isEditing = editingId === req.id && editForm !== null;

              return (
                <Card
                  key={req.id}
                  onClick={() => setSelectedReqId(req.id)}
                  className={`cursor-pointer transition-all ${
                    isSelected
                      ? "border-blue-500 ring-1 ring-blue-500/30"
                      : "hover:border-slate-300"
                  }`}
                >
                  <CardContent className="p-4 space-y-3">
                    {/* Top Metadata Badges */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                          {req.id}
                        </span>
                        <Badge tone={statusTone(req.status)}>
                          {req.status}
                        </Badge>
                        <Badge tone={originTone(req.origin)}>
                          {REQUIREMENT_ORIGIN_LABELS[req.origin]}
                        </Badge>
                        <Badge tone={approvalTone(req.approvalStatus)}>
                          Approval: {req.approvalStatus.replace("_", " ")}
                        </Badge>
                        <Badge tone="neutral">
                          {req.type === "non_functional" ? "NFR" : "FR"} •{" "}
                          {req.priority}
                        </Badge>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">
                        v{req.version}
                      </span>
                    </div>

                    {isEditing && editForm ? (
                      <div
                        className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/30 p-3.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Title
                            </label>
                            <input
                              type="text"
                              value={editForm.title}
                              onChange={(e) =>
                                setEditForm({ ...editForm, title: e.target.value })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Description
                            </label>
                            <textarea
                              rows={3}
                              value={editForm.description}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  description: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Type
                            </label>
                            <select
                              value={editForm.type}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  type: e.target.value as RequirementType,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="functional">Functional</option>
                              <option value="non_functional">
                                Non-Functional
                              </option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Priority
                            </label>
                            <select
                              value={editForm.priority}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  priority: e.target.value as PriorityLevel,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="critical">Critical</option>
                              <option value="high">High</option>
                              <option value="medium">Medium</option>
                              <option value="low">Low</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Classification Status
                            </label>
                            <select
                              value={editForm.status}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  status: e.target.value as RequirementStatus,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                            >
                              <option value="confirmed">Confirmed</option>
                              <option value="ambiguous">Ambiguous</option>
                              <option value="missing">Missing</option>
                              <option value="conflicting">Conflicting</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Category
                            </label>
                            <input
                              type="text"
                              value={editForm.category}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  category: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Dependencies (comma-separated IDs)
                            </label>
                            <input
                              type="text"
                              value={editForm.dependenciesText}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  dependenciesText: e.target.value,
                                })
                              }
                              placeholder="e.g., FR-001, FR-002"
                              className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-semibold text-slate-600">
                              Acceptance Criteria (one per line)
                            </label>
                            <textarea
                              rows={3}
                              value={editForm.acceptanceCriteriaText}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  acceptanceCriteriaText: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setEditingId(null);
                              setEditForm(null);
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="primary"
                            size="xs"
                            onClick={() => saveEdit(req.id)}
                          >
                            Save Changes
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {req.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            {req.description}
                          </p>
                        </div>

                        {req.sourceQuote && (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                            <span className="font-semibold text-slate-500">
                              Source Quote:{" "}
                            </span>
                            <span className="italic">&ldquo;{req.sourceQuote}&rdquo;</span>
                          </div>
                        )}

                        {req.acceptanceCriteria.length > 0 && (
                          <div className="text-xs">
                            <p className="font-semibold text-slate-700">
                              Acceptance Criteria:
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                              {req.acceptanceCriteria.map((ac, idx) => (
                                <li key={idx}>{ac}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {(req.dependencies.length > 0 ||
                          req.constraints.length > 0) && (
                          <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                            {req.dependencies.length > 0 && (
                              <span>
                                <strong>Depends on:</strong>{" "}
                                <span className="font-mono">
                                  {req.dependencies.join(", ")}
                                </span>
                              </span>
                            )}
                            {req.constraints.length > 0 && (
                              <span>
                                <strong>Constraints:</strong>{" "}
                                {req.constraints.map((c) => c.rawText).join("; ")}
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {/* Action Bar */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Human Approval Controls */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant={
                            req.approvalStatus === "approved"
                              ? "success"
                              : "outline"
                          }
                          size="xs"
                          onClick={() =>
                            setRequirementApproval(req.id, "approved")
                          }
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setRequirementApproval(req.id, "needs_revision")
                          }
                        >
                          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                          <span>Needs Revision</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() =>
                            setRequirementApproval(req.id, "rejected")
                          }
                        >
                          <XCircle className="h-3.5 w-3.5 text-red-600" />
                          <span>Reject</span>
                        </Button>
                      </div>

                      {/* Utility & Explainability Controls */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openRequirementExplanation(req)}
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-blue-600" />
                          <span>Why was this flagged?</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => void copyRequirement(req)}
                          title="Copy requirement"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => startEditing(req)}
                          title="Edit requirement"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => setDeleteTarget(req)}
                          title="Delete requirement"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {/* Add Requirement Modal */}
      <Dialog
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Human-Authored Requirement"
        description="New requirements are labeled as Human-Added and mark verification stale until reverified."
      >
        <form onSubmit={handleCreateRequirement} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-700">
              Requirement Title
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={newForm.title}
              onChange={(e) =>
                setNewForm({ ...newForm, title: e.target.value })
              }
              placeholder="e.g., Enforce 24-hour cancellation notice"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              rows={3}
              value={newForm.description}
              onChange={(e) =>
                setNewForm({ ...newForm, description: e.target.value })
              }
              placeholder="Detailed measurable requirement statement..."
              className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Type</label>
              <select
                value={newForm.type}
                onChange={(e) =>
                  setNewForm({
                    ...newForm,
                    type: e.target.value as RequirementType,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
              >
                <option value="functional">Functional</option>
                <option value="non_functional">Non-Functional</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Priority
              </label>
              <select
                value={newForm.priority}
                onChange={(e) =>
                  setNewForm({
                    ...newForm,
                    priority: e.target.value as PriorityLevel,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Category
              </label>
              <input
                type="text"
                value={newForm.category}
                onChange={(e) =>
                  setNewForm({ ...newForm, category: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">
              Acceptance Criteria (one per line)
            </label>
            <textarea
              rows={2}
              value={newForm.acceptanceCriteriaText}
              onChange={(e) =>
                setNewForm({
                  ...newForm,
                  acceptanceCriteriaText: e.target.value,
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 p-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              <Check className="h-4 w-4" />
              <span>Add Requirement</span>
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteRequirement(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        title={`Delete ${deleteTarget?.id ?? "requirement"}?`}
        description="This will remove the requirement and any dependency references to it, and mark verification results stale."
        confirmLabel="Delete Requirement"
      />
    </div>
  );
}
