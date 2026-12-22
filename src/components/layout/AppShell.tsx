"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  FilePlus2,
  ListChecks,
  ShieldAlert,
  GitBranch,
  Workflow,
  Activity,
  MessageSquareQuote,
  History,
  FileText,
  Menu,
  X,
  RefreshCw,
  AlertTriangle,
  Cpu,
} from "lucide-react";
import { useBriefReady } from "@/hooks/useBriefReady";
import type { NavDestination } from "@/stores/projectStore";
import { BrandLogo } from "./BrandLogo";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ToastContainer } from "@/components/ui/Toast";

export const NAV_ITEMS: {
  id: NavDestination;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresProject?: boolean;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "new-analysis", label: "New Analysis", icon: FilePlus2 },
  { id: "requirements", label: "Requirements", icon: ListChecks, requiresProject: true },
  { id: "verification", label: "Verification", icon: ShieldAlert, requiresProject: true },
  { id: "dependency-graph", label: "Dependency Graph", icon: GitBranch, requiresProject: true },
  { id: "behavioural-models", label: "Behavioural Models", icon: Workflow, requiresProject: true },
  { id: "risk-center", label: "Risk Center", icon: Activity, requiresProject: true },
  { id: "clarification-center", label: "Clarification Center", icon: MessageSquareQuote, requiresProject: true },
  { id: "project-history", label: "Project History", icon: History },
  { id: "final-brief", label: "Final Brief", icon: FileText, requiresProject: true },
];

export function formatProviderLabel(
  provider?: "groq" | "gemini" | "deterministic"
): { label: string; tone: "blue" | "teal" | "amber" } {
  if (provider === "groq") return { label: "Groq", tone: "blue" };
  if (provider === "gemini") return { label: "Gemini", tone: "teal" };
  return { label: "Deterministic Server Mode", tone: "amber" };
}

export function formatReadinessLabel(
  status: "not_ready" | "needs_clarification" | "ready_for_build",
  score: number
): { label: string; tone: "red" | "amber" | "green" } {
  if (status === "ready_for_build") {
    return { label: `Ready (${score}/100)`, tone: "green" };
  }
  if (status === "needs_clarification") {
    return { label: `Needs Clarification (${score}/100)`, tone: "amber" };
  }
  return { label: `Not Ready (${score}/100)`, tone: "red" };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeDestination,
    setActiveDestination,
    activeProject,
    projects,
    isReverifying,
    reverifyActiveProject,
    toasts,
    dismissToast,
  } = useBriefReady();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectNav = (id: NavDestination) => {
    setActiveDestination(id);
    setMobileMenuOpen(false);
  };

  const providerInfo = activeProject
    ? formatProviderLabel(activeProject.lastAnalysisMeta.providerUsed)
    : null;

  const readinessInfo = activeProject
    ? formatReadinessLabel(
        activeProject.readiness.status,
        activeProject.readiness.totalScore
      )
    : null;

  const openClarificationsCount = activeProject
    ? activeProject.clarifications.filter((c) => c.status === "open").length
    : 0;

  const renderSidebarNav = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="border-b border-slate-800 px-4 py-4">
        <BrandLogo variant="dark" />
      </div>

      <nav
        aria-label="Primary Sidebar"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeDestination === item.id;
          const disabled = Boolean(item.requiresProject && !activeProject);

          let countBadge: number | null = null;
          if (activeProject) {
            if (item.id === "requirements") {
              countBadge = activeProject.rir.requirements.length;
            } else if (item.id === "risk-center") {
              countBadge = activeProject.risks.filter(
                (r) => r.resolutionStatus === "open"
              ).length;
            } else if (item.id === "clarification-center") {
              countBadge = openClarificationsCount;
            } else if (item.id === "project-history") {
              countBadge = projects.length;
            }
          } else if (item.id === "project-history" && projects.length > 0) {
            countBadge = projects.length;
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              disabled={disabled}
              aria-current={isActive ? "page" : undefined}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-600 text-white shadow-xs"
                  : disabled
                  ? "cursor-not-allowed text-slate-600"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {countBadge !== null && (
                <span
                  className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    isActive
                      ? "bg-blue-500 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {countBadge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400">
        <p className="font-medium text-slate-300">
          AI proposes. Algorithms verify. People approve.
        </p>
        <p className="mt-0.5 text-slate-500">
          Public Round 2 Workspace • Zero Auth Gate
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{renderSidebarNav()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-3 z-20 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarNav()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Status Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900 sm:text-base">
                    {activeProject
                      ? activeProject.name
                      : "BriefReady — New Requirement Analysis"}
                  </span>
                  {activeProject && (
                    <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                      {activeProject.rir.domain.replace("_", " ")}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {activeProject
                    ? `${activeProject.rir.requirements.length} requirements • ${activeProject.risks.length} risks • v${
                        activeProject.revisions[
                          activeProject.revisions.length - 1
                        ]?.version ?? 1
                      }`
                    : "Paste a client request or load Demo Scenarios A–F without signing in"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {providerInfo && (
                <Badge tone={providerInfo.tone} title="Analysis provider and mode">
                  <Cpu className="h-3 w-3" />
                  <span>{providerInfo.label}</span>
                </Badge>
              )}
              {readinessInfo && (
                <Badge tone={readinessInfo.tone}>{readinessInfo.label}</Badge>
              )}
              {activeProject && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void reverifyActiveProject()}
                  loading={isReverifying}
                  title="Run deterministic verification, risk, and readiness refresh"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reverify Now</span>
                </Button>
              )}
            </div>
          </div>

          {/* Stale Verification Warning Banner */}
          {activeProject?.verification.isVerificationStale && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 sm:px-6">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  <strong>Verification is stale:</strong>{" "}
                  {activeProject.verification.staleReason ??
                    "Requirements changed after the last verification pass."}
                </span>
              </div>
              <Button
                variant="primary"
                size="xs"
                onClick={() => void reverifyActiveProject()}
                loading={isReverifying}
              >
                Reverify Now
              </Button>
            </div>
          )}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
