"use client";

import React from "react";
import { Sparkles, Play, FileText, Trash2, AlertCircle } from "lucide-react";
import { DEMO_SCENARIO_LIST, type DemoScenario } from "@/types";
import { useBriefReady } from "@/hooks/useBriefReady";
import { ConsentBanner } from "@/components/layout/ConsentBanner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { SkeletonPanel } from "@/components/ui/EmptyState";

const MAX_CHARS = 50000;

export function NewAnalysisView() {
  const {
    hydrated,
    activeProject,
    draftRawText,
    setDraftRawText,
    draftProjectName,
    setDraftProjectName,
    runAnalysis,
    isSubmitting,
    activeRunLabel,
    lastError,
    lastFailedRequestId,
    clearError,
    externalAiConsent,
    redactSensitiveData,
  } = useBriefReady();

  const trimmedLength = draftRawText.trim().length;
  const overLimit = trimmedLength > MAX_CHARS;

  const handleLoadScenario = (scenario: DemoScenario) => {
    clearError();
    setDraftProjectName(scenario.title);
    setDraftRawText(scenario.rawText);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">Public Round 2 Access • No Sign-In Required</Badge>
              <Badge tone="teal">Single-Pass Extraction + Deterministic Verification</Badge>
            </div>
            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Compile & Verify Client Requirements Before Coding Begins
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Paste a raw client brief, RFP, or feature request below—or load one of
              the 6 built-in Demo Scenarios (A–F). BriefReady compiles requirements
              into a structured Intermediate Representation (RIR), runs independent
              verification algorithms, and computes explainable risks and readiness.
            </p>
          </div>
        </div>
      </div>

      {/* Main Analysis Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Client Request Input</CardTitle>
                <CardDescription>
                  Raw text is treated as untrusted data, preserved verbatim for
                  evidence offset verification, and never executed.
                </CardDescription>
              </div>
              {draftRawText.length > 0 && (
                <Button
                  variant="ghost"
                  size="xs"
                  disabled={isSubmitting}
                  onClick={() => {
                    setDraftRawText("");
                    setDraftProjectName("");
                    clearError();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Input</span>
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div>
              <label
                htmlFor="project-name-input"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Project Name (Optional)
              </label>
              <input
                id="project-name-input"
                type="text"
                value={draftProjectName}
                onChange={(e) => setDraftProjectName(e.target.value)}
                disabled={isSubmitting}
                maxLength={200}
                placeholder="e.g., Electronics Store Checkout Portal"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="client-request-textarea"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  Paste Client Request / Specification
                </label>
                <span
                  className={`font-mono text-xs ${
                    overLimit ? "font-semibold text-red-600" : "text-slate-500"
                  }`}
                >
                  {draftRawText.length.toLocaleString()} /{" "}
                  {MAX_CHARS.toLocaleString()} chars
                </span>
              </div>
              <textarea
                id="client-request-textarea"
                rows={8}
                value={draftRawText}
                onChange={(e) => {
                  setDraftRawText(e.target.value);
                  if (lastError) clearError();
                }}
                disabled={isSubmitting}
                placeholder="Paste your client's raw requirements, emails, or project scope here..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 leading-relaxed"
              />
              {overLimit && (
                <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Input exceeds the 50,000-character limit. Please shorten it
                  before submitting.
                </p>
              )}
            </div>

            <ConsentBanner rawText={draftRawText} />

            {activeProject && (isSubmitting || lastError) && (
              <Alert tone="info" title="Currently Active Project Scores">
                Any visible sidebar/overview scores still belong to{" "}
                <strong>{activeProject.name}</strong> (Readiness:{" "}
                {activeProject.readiness.totalScore}/100) until the new analysis
                succeeds.
              </Alert>
            )}

            {lastError && (
              <Alert tone="error" title="Could not complete analysis">
                <div className="space-y-2">
                  <p>
                    {lastError} Your brief, project name, and privacy settings
                    have been preserved above.
                    {lastFailedRequestId && (
                      <span className="ml-1 font-mono text-[11px] opacity-80">
                        (Ref: {lastFailedRequestId})
                      </span>
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={isSubmitting || overLimit}
                    onClick={() => void runAnalysis()}
                  >
                    Retry Analysis
                  </Button>
                </div>
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                {externalAiConsent
                  ? "Sends your brief to /api/analyze on the BriefReady server (Groq -> Gemini -> Deterministic fallback)."
                  : "Sends your brief to /api/analyze on the BriefReady server for Limited Deterministic Mode (no Groq, Gemini, or Supabase calls)."}{" "}
                {redactSensitiveData
                  ? "Detected PII/secret patterns are masked in your browser before sending."
                  : ""}
              </p>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={isSubmitting}
                disabled={!hydrated || isSubmitting || overLimit}
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {!hydrated
                    ? "Restoring workspace..."
                    : isSubmitting
                      ? `Analyzing ${activeRunLabel ?? "brief"}...`
                      : "Analyze Requirements"}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Built-in Demo Scenarios A-F */}
      <section aria-labelledby="demo-scenarios-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="demo-scenarios-heading"
              className="text-sm font-semibold uppercase tracking-wider text-slate-600"
            >
              Built-in Demo Scenarios (A–F)
            </h2>
            <p className="text-xs text-slate-500">
              Clearly labeled test scenarios demonstrating contradictions, cycles,
              closed-loop resolution, and deterministic fallback.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {DEMO_SCENARIO_LIST.map((scenario) => {
            const isLoaded = draftRawText === scenario.rawText;
            return (
              <Card
                key={scenario.id}
                className={`flex flex-col justify-between transition-colors ${
                  isLoaded
                    ? "border-blue-500 ring-1 ring-blue-500/30 bg-blue-50/20"
                    : "hover:border-slate-300"
                }`}
              >
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Badge tone="blue">Scenario {scenario.code}</Badge>
                    <Badge tone="neutral" className="text-[10px]">
                      {scenario.expectedDomain.replace("_", " ")}
                    </Badge>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {scenario.shortLabel}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                      {scenario.description}
                    </p>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-500">
                    {scenario.highlights.slice(0, 2).map((hl, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-teal-500" />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
                <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 rounded-b-xl">
                  <Button
                    variant={isLoaded ? "primary" : "outline"}
                    size="xs"
                    className="flex-1"
                    disabled={isSubmitting}
                    onClick={() => handleLoadScenario(scenario)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{isLoaded ? "Loaded in Editor" : "Load Sample"}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={!hydrated || isSubmitting}
                    onClick={() => {
                      clearError();
                      setDraftProjectName(scenario.title);
                      setDraftRawText(scenario.rawText);
                      void runAnalysis(scenario.rawText, scenario.title);
                    }}
                  >
                    <Play className="h-3 w-3" />
                    <span>
                      {isSubmitting && activeRunLabel === scenario.title
                        ? "Running..."
                        : "Run"}
                    </span>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Loading Skeleton rendered BELOW demo cards to prevent click-target layout shift */}
      {isSubmitting && (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <Alert
            tone="info"
            title={`Analyzing: ${activeRunLabel ?? "Client Brief"}`}
          >
            BriefReady is compiling this brief on its server using deterministic
            rules (unless external AI consent is enabled), verifying source
            offsets, checking contradictions/cycles/FSMs, and computing risks &
            readiness...
          </Alert>
          <SkeletonPanel rows={5} />
        </div>
      )}
    </div>
  );
}
