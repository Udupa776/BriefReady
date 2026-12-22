"use client";

import React, { useMemo } from "react";
import { ShieldCheck, EyeOff, Cloud, Cpu } from "lucide-react";
import { redactSensitiveText } from "@/lib/security/redactor";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Badge } from "@/components/ui/Badge";

export function ConsentBanner({ rawText }: { rawText: string }) {
  const {
    health,
    externalAiConsent,
    setExternalAiConsent,
    redactSensitiveData,
    setRedactSensitiveData,
    cloudStorageConsent,
    setCloudStorageConsent,
  } = useBriefReady();

  const redactionPreview = useMemo(
    () => redactSensitiveText(rawText),
    [rawText]
  );

  const hasAnyLlmKey = Boolean(
    health?.llm.groqConfigured || health?.llm.geminiConfigured
  );
  const supabaseConfigured = Boolean(health?.persistence.supabaseConfigured);

  // Single detection state powering BOTH visible status copy and aria-describedby.
  const hasDetected = redactionPreview.redactionCount > 0;
  const detectionSummary = hasDetected
    ? `${redactionPreview.redactionCount} sensitive pattern${
        redactionPreview.redactionCount === 1 ? "" : "s"
      } detected (${redactionPreview.categories.join(", ")}).`
    : "No PII or secret patterns detected.";

  const redactionActionStatus = !hasDetected
    ? "Redaction is " + (redactSensitiveData ? "enabled." : "off.")
    : redactSensitiveData
      ? "Redaction enabled — will be masked in the request sent to the BriefReady server (/api/analyze) and saved analysis. Original editor input remains until you clear it."
      : "Redaction off — matching values will be sent unmasked to the BriefReady server (/api/analyze).";

  const fullRedactionStatus = `${detectionSummary} ${redactionActionStatus}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          <span className="text-sm font-semibold text-slate-900">
            Privacy, External AI & Storage Controls
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {hasAnyLlmKey ? (
            <Badge tone="blue">
              Primary LLM:{" "}
              {health?.llm.configuredPrimary === "gemini"
                ? "Gemini Flash"
                : `Groq (${health?.llm.groqModel ?? "openai/gpt-oss-120b"})`}
            </Badge>
          ) : (
            <Badge tone="amber">
              No Server LLM Keys — Deterministic Server Mode
            </Badge>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {/* External AI Consent */}
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 hover:border-blue-300">
          <input
            id="external-ai-consent-checkbox"
            type="checkbox"
            checked={externalAiConsent}
            onChange={(e) => setExternalAiConsent(e.target.checked)}
            aria-describedby="external-ai-consent-status"
            className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <div className="text-xs">
            <label
              htmlFor="external-ai-consent-checkbox"
              className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-900"
            >
              <Cpu className="h-3.5 w-3.5 text-blue-600" />
              <span>External AI Consent</span>
            </label>
            <p
              id="external-ai-consent-status"
              className="mt-1 text-slate-500 leading-relaxed"
            >
              Allow the BriefReady server to send your brief to Groq / Gemini.
              Unchecked runs deterministic rules on the BriefReady server
              (`/api/analyze`) — no external AI provider is called.
            </p>
          </div>
        </div>

        {/* Sensitive Info Redaction — stable checkbox label + live linked status */}
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 hover:border-teal-300">
          <input
            id="redact-pii-checkbox"
            type="checkbox"
            checked={redactSensitiveData}
            onChange={(e) => setRedactSensitiveData(e.target.checked)}
            aria-describedby="redact-pii-status"
            className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          <div className="text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <label
                htmlFor="redact-pii-checkbox"
                className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-900"
              >
                <EyeOff className="h-3.5 w-3.5 text-teal-600" />
                <span>Redact Sensitive Info</span>
              </label>
              {hasDetected ? (
                <Badge tone={redactSensitiveData ? "green" : "amber"} className="text-[10px] py-0 px-1.5">
                  {redactSensitiveData
                    ? `${redactionPreview.redactionCount} will be masked`
                    : `${redactionPreview.redactionCount} detected`}
                </Badge>
              ) : (
                <Badge tone="neutral" className="text-[10px] py-0 px-1.5">
                  None detected
                </Badge>
              )}
            </div>
            <p
              id="redact-pii-status"
              role="status"
              aria-live="polite"
              className="text-slate-500 leading-relaxed"
            >
              {fullRedactionStatus}
            </p>
          </div>
        </div>

        {/* Cloud Storage Consent */}
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 hover:border-indigo-300">
          <input
            id="cloud-storage-consent-checkbox"
            type="checkbox"
            checked={cloudStorageConsent}
            onChange={(e) => setCloudStorageConsent(e.target.checked)}
            aria-describedby="cloud-storage-consent-status"
            className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div className="text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <label
                htmlFor="cloud-storage-consent-checkbox"
                className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-900"
              >
                <Cloud className="h-3.5 w-3.5 text-indigo-600" />
                <span>Optional Cloud Sync</span>
              </label>
              <Badge tone="neutral" className="text-[10px] py-0 px-1.5">
                {supabaseConfigured ? "Supabase Ready" : "Local Only"}
              </Badge>
            </div>
            <p
              id="cloud-storage-consent-status"
              className="mt-1 text-slate-500 leading-relaxed"
            >
              Off by default. Projects always save locally in your browser.
              Enable to sync via session-isolated Supabase storage when configured.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
