"use client";

import React, { useState } from "react";
import {
  CheckSquare,
  Copy,
  Download,
  Edit3,
  FileText,
  Printer,
  Square,
} from "lucide-react";
import { REQUIREMENT_ORIGIN_LABELS } from "@/types";
import { formatBriefMarkdown, formatBriefPlainText } from "@/core";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function FinalBriefView() {
  const {
    activeProject,
    setActiveDestination,
    updateBriefMetadata,
    toggleDeliverable,
    pushToast,
  } = useBriefReady();

  const [editingMeta, setEditingMeta] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [summaryDraft, setSummaryDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState("");

  if (!activeProject) {
    return (
      <EmptyState
        title="No Final Brief Generated Yet"
        description="Run an analysis first to compile a structured, exportable project brief."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const { brief } = activeProject;
  const slug = brief.projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "briefready-project";

  const startEditMeta = () => {
    setTitleDraft(brief.projectTitle);
    setSummaryDraft(brief.summary);
    setNotesDraft(brief.customNotes);
    setEditingMeta(true);
  };

  const saveMeta = () => {
    updateBriefMetadata({
      projectTitle: titleDraft.trim() || brief.projectTitle,
      summary: summaryDraft.trim(),
      customNotes: notesDraft,
    });
    setEditingMeta(false);
    pushToast({ tone: "success", title: "Brief metadata updated" });
  };

  const copyText = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ tone: "success", title: `Copied ${label}` });
    } catch {
      pushToast({ tone: "error", title: "Clipboard copy unavailable" });
    }
  };

  const handleExportMarkdown = () => {
    const md = formatBriefMarkdown(brief);
    downloadTextFile(`${slug}-brief.md`, md, "text/markdown;charset=utf-8");
    pushToast({ tone: "success", title: "Exported Markdown (.md)" });
  };

  const handleExportPlainText = () => {
    const txt = formatBriefPlainText(brief);
    downloadTextFile(`${slug}-brief.txt`, txt, "text/plain;charset=utf-8");
    pushToast({ tone: "success", title: "Exported Plain Text (.txt)" });
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="print-container space-y-6">
      {/* Export & Edit Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Final Project Brief
          </h1>
          <p className="text-xs text-slate-500">
            Clearly separates verified client facts from unresolved ambiguities,
            conflicts, and AI-inferred assumptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={startEditMeta}>
            <Edit3 className="h-3.5 w-3.5" />
            <span>Edit Brief Details</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void copyText("entire brief", formatBriefMarkdown(brief))
            }
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Entire Brief</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportMarkdown}>
            <Download className="h-3.5 w-3.5" />
            <span>Export .MD</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPlainText}>
            <FileText className="h-3.5 w-3.5" />
            <span>Export .TXT</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrintPdf}>
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </Button>
        </div>
      </div>

      {brief.metadata.isVerificationStale && (
        <Alert tone="warning" title="Verification Stale Warning">
          Requirements were manually edited since the last verification pass.
          Click Reverify Now in the header before exporting a final sign-off.
        </Alert>
      )}

      {/* Brief Header & Editable Summary */}
      <Card className="print-break-inside-avoid">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={
                  brief.readiness.status === "ready_for_build"
                    ? "green"
                    : brief.readiness.status === "needs_clarification"
                    ? "amber"
                    : "red"
                }
              >
                Readiness: {brief.readiness.totalScore}/100 (
                {brief.readiness.status.replace(/_/g, " ")})
              </Badge>
              <Badge tone="neutral">
                Provider: {brief.metadata.providerUsed} ({brief.metadata.analysisMode})
              </Badge>
            </div>
            <span className="text-[11px] text-slate-400">
              Generated {new Date(brief.metadata.generatedAt).toLocaleString()}
            </span>
          </div>
          {!editingMeta && (
            <>
              <CardTitle className="mt-2 text-2xl">
                {brief.projectTitle}
              </CardTitle>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {brief.summary}
              </p>
            </>
          )}
        </CardHeader>

        {editingMeta && (
          <CardContent className="space-y-3 border-b border-slate-100 bg-slate-50/60">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Brief Title
              </label>
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Executive Summary
              </label>
              <textarea
                rows={3}
                value={summaryDraft}
                onChange={(e) => setSummaryDraft(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Custom Engineering / Review Notes
              </label>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Add implementation caveats, sprint milestones, or stakeholder notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="xs" onClick={() => setEditingMeta(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="xs" onClick={saveMeta}>
                Save Brief Details
              </Button>
            </div>
          </CardContent>
        )}

        <CardContent className="grid gap-4 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">
              Business Objectives ({brief.businessObjectives.length})
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
              {brief.businessObjectives.length === 0 ? (
                <li className="italic text-slate-400">None specified</li>
              ) : (
                brief.businessObjectives.map((o) => (
                  <li key={o.id}>{o.statement}</li>
                ))
              )}
            </ul>
          </div>
          <div>
            <p className="font-semibold uppercase tracking-wide text-slate-500">
              Target Users ({brief.targetUsers.length})
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
              {brief.targetUsers.length === 0 ? (
                <li className="italic text-slate-400">None specified</li>
              ) : (
                brief.targetUsers.map((u, idx) => <li key={idx}>{u}</li>)
              )}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Section 1: Verified / Confirmed Requirements */}
      <Card className="print-break-inside-avoid">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base text-emerald-900">
              Verified & Confirmed Requirements (
              {brief.confirmedRequirements.length})
            </CardTitle>
          </div>
          <Button
            variant="ghost"
            size="xs"
            className="no-print"
            onClick={() =>
              void copyText(
                "confirmed requirements",
                brief.confirmedRequirements
                  .map((r) => `- [${r.id}] ${r.title}: ${r.description}`)
                  .join("\n")
              )
            }
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Section</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {brief.confirmedRequirements.length === 0 ? (
            <p className="text-slate-500">No confirmed requirements yet.</p>
          ) : (
            brief.confirmedRequirements.map((r) => (
              <div
                key={r.id}
                className="rounded-lg border border-slate-200 p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900">
                    {r.id}
                  </span>
                  <Badge tone="green">Confirmed</Badge>
                  <Badge tone="neutral">
                    {REQUIREMENT_ORIGIN_LABELS[r.origin]}
                  </Badge>
                  <Badge
                    tone={r.approvalStatus === "approved" ? "green" : "neutral"}
                  >
                    Approval: {r.approvalStatus}
                  </Badge>
                </div>
                <p className="font-semibold text-slate-900">{r.title}</p>
                <p className="text-slate-600">{r.description}</p>
                {r.sourceQuote && (
                  <p className="italic text-slate-500">
                    Source: &ldquo;{r.sourceQuote}&rdquo;
                  </p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Section 2: Unresolved / Ambiguous / Conflicting / Missing */}
      <Card className="print-break-inside-avoid border-amber-200">
        <CardHeader className="flex flex-row items-center justify-between gap-2 bg-amber-50/40">
          <CardTitle className="text-base text-amber-950">
            Unresolved Items — Ambiguous ({brief.ambiguousRequirements.length}),
            Conflicting ({brief.conflictingRequirements.length}), Missing
            Decisions ({brief.missingDecisions.length})
          </CardTitle>
          <Button
            variant="ghost"
            size="xs"
            className="no-print"
            onClick={() =>
              void copyText(
                "unresolved items",
                [
                  ...brief.ambiguousRequirements,
                  ...brief.conflictingRequirements,
                  ...brief.missingDecisions,
                ]
                  .map(
                    (r) => `- [${r.id} | ${r.status}] ${r.title}: ${r.description}`
                  )
                  .join("\n")
              )
            }
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Section</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {[
            ...brief.conflictingRequirements,
            ...brief.ambiguousRequirements,
            ...brief.missingDecisions,
          ].length === 0 ? (
            <p className="text-emerald-700 font-medium">
              All items resolved—no unresolved conflicts, ambiguities, or
              missing decisions remain.
            </p>
          ) : (
            [
              ...brief.conflictingRequirements,
              ...brief.ambiguousRequirements,
              ...brief.missingDecisions,
            ].map((r) => (
              <div
                key={r.id}
                className="rounded-lg border border-amber-200 bg-amber-50/20 p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900">
                    {r.id}
                  </span>
                  <Badge tone={r.status === "conflicting" ? "red" : "amber"}>
                    {r.status}
                  </Badge>
                  <Badge tone="neutral">{r.priority}</Badge>
                </div>
                <p className="font-semibold text-slate-900">{r.title}</p>
                <p className="text-slate-600">{r.description}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Section 3: Interactive Deliverables Checklist & Assumptions */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="print-break-inside-avoid">
          <CardHeader>
            <CardTitle className="text-sm">
              Deliverables Checklist ({brief.deliverables.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {brief.deliverables.length === 0 ? (
              <p className="text-slate-500">No deliverables extracted yet.</p>
            ) : (
              brief.deliverables.map((del) => (
                <button
                  key={del.id}
                  type="button"
                  onClick={() => toggleDeliverable(del.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 p-2.5 text-left hover:bg-slate-50"
                >
                  {del.completed ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span
                    className={
                      del.completed
                        ? "line-through text-slate-400"
                        : "font-medium text-slate-800"
                    }
                  >
                    {del.title}
                  </span>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="print-break-inside-avoid">
          <CardHeader>
            <CardTitle className="text-sm">
              AI-Inferred & Human Assumptions ({brief.assumptions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {brief.assumptions.length === 0 ? (
              <p className="text-slate-500">No assumptions recorded.</p>
            ) : (
              brief.assumptions.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-indigo-200 bg-indigo-50/30 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="indigo">
                      {a.origin === "ai_inferred_assumption"
                        ? "AI-Inferred Assumption"
                        : "Human-Added"}
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-500">
                      {a.id}
                    </span>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">
                    {a.statement}
                  </p>
                  <p className="mt-0.5 text-slate-600">{a.rationales}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 4: Original Client Request & Custom Notes */}
      <Card className="print-break-inside-avoid">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm">
            Original Client Request (Verbatim Preserved)
          </CardTitle>
          <Button
            variant="ghost"
            size="xs"
            className="no-print"
            onClick={() =>
              void copyText("original request", brief.originalRequestText)
            }
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Quote</span>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <blockquote className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-slate-700 leading-relaxed">
            {brief.originalRequestText || "No original text recorded."}
          </blockquote>
          {brief.customNotes && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/30 p-3">
              <p className="font-semibold text-blue-950">Engineering Notes</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-700">
                {brief.customNotes}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
