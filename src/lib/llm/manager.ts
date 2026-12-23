import {
  AnalysisExecutionMeta,
  AnalysisMode,
  LLMExtractionResult,
  LLMProviderId,
  LLMResolutionProposalResult,
  TokenUsage,
} from "@/types";
import { getLLMConfig, LLMRuntimeConfig } from "./config";
import {
  LLMProvider,
  LLMProviderError,
  LLMProviderResult,
  ResolvePromptInput,
} from "./provider";
import { DeterministicProvider } from "./providers/deterministic";
import { GeminiProvider } from "./providers/gemini";
import { GroqProvider } from "./providers/groq";

export interface ManagerExecutionOptions {
  externalAiConsent?: boolean;
  redactedInput?: boolean;
  retryBaseDelayMs?: number;
}

export interface ManagedExtractionOutput {
  extraction: LLMExtractionResult;
  meta: AnalysisExecutionMeta;
}

export interface ManagedResolutionOutput {
  proposals: LLMResolutionProposalResult;
  meta: AnalysisExecutionMeta;
}

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logLlmDiagnostic(event: {
  provider: string;
  model: string;
  status: "success" | "fallback" | "error";
  analysisMode: AnalysisMode | "error";
  durationMs: number;
  apiRequestCount: number;
  tokenUsage: TokenUsage | null;
  fallbackReason?: string | null;
}) {
  // Never log API keys or confidential client requirement text.
  const sanitizedReason = event.fallbackReason
    ? event.fallbackReason
        .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
        .replace(/\b(gsk_|sk-|AIza)\S+/g, "[REDACTED_KEY]")
        .slice(0, 260)
    : null;
  console.info(
    JSON.stringify({
      scope: "llm.manager",
      provider: event.provider,
      model: event.model,
      status: event.status,
      analysisMode: event.analysisMode,
      durationMs: event.durationMs,
      apiRequestCount: event.apiRequestCount,
      tokenUsage: event.tokenUsage,
      fallbackReason: sanitizedReason,
    })
  );
}

export class LLMProviderManager {
  private readonly config: LLMRuntimeConfig;
  private readonly providers: Record<LLMProviderId, LLMProvider>;
  private readonly groqBackupProvider: LLMProvider | null;

  constructor(
    configOverrides?: Partial<LLMRuntimeConfig>,
    providerOverrides?: Partial<Record<LLMProviderId, LLMProvider>>
  ) {
    const base = getLLMConfig();
    this.config = { ...base, ...configOverrides };

    const groqOpts = {
      maxCompletionTokens: this.config.groqMaxCompletionTokens,
      reasoningEffort: this.config.groqReasoningEffort,
    };

    this.providers = {
      groq:
        providerOverrides?.groq ??
        new GroqProvider(this.config.groqApiKey, this.config.groqModel, groqOpts),
      gemini:
        providerOverrides?.gemini ??
        new GeminiProvider(this.config.geminiApiKey, this.config.geminiModel),
      deterministic:
        providerOverrides?.deterministic ?? new DeterministicProvider(),
    };

    const backupKey = (this.config.groqApiKey2 ?? "").trim();
    this.groqBackupProvider =
      !providerOverrides?.groq &&
      backupKey.length > 0 &&
      backupKey !== (this.config.groqApiKey ?? "").trim()
        ? new GroqProvider(backupKey, this.config.groqModel, groqOpts)
        : null;
  }

  async extractRequirements(
    rawText: string,
    options: ManagerExecutionOptions = {}
  ): Promise<ManagedExtractionOutput> {
    const { result, meta } = await this.executeWithFallback(
      (provider) =>
        provider.extractRequirements(rawText, {
          timeoutMs: this.config.timeoutMs,
        }),
      options
    );
    return {
      extraction: result.data,
      meta,
    };
  }

  async proposeResolutions(
    input: ResolvePromptInput,
    options: ManagerExecutionOptions = {}
  ): Promise<ManagedResolutionOutput> {
    const { result, meta } = await this.executeWithFallback(
      (provider) =>
        provider.proposeResolutions(input, {
          timeoutMs: this.config.timeoutMs,
        }),
      options
    );
    return {
      proposals: result.data,
      meta,
    };
  }

  private async executeWithFallback<T>(
    invoke: (provider: LLMProvider) => Promise<LLMProviderResult<T>>,
    options: ManagerExecutionOptions
  ): Promise<{ result: LLMProviderResult<T>; meta: AnalysisExecutionMeta }> {
    const startedAt = Date.now();
    const consentProvided = options.externalAiConsent === true;
    const redactedInput = options.redactedInput === true;
    const retryBaseDelayMs = options.retryBaseDelayMs ?? 400;

    let apiRequestCount = 0;

    const buildMeta = (
      result: LLMProviderResult<T>,
      analysisMode: AnalysisMode,
      fallbackReason: string | null,
      tokenUsage: TokenUsage | null
    ): AnalysisExecutionMeta => ({
      providerUsed: result.providerUsed,
      modelUsed: result.modelUsed,
      analysisMode,
      fallbackReason,
      tokenUsage,
      apiRequestCount,
      latencyMs: Math.max(0, Date.now() - startedAt),
      redactedInput,
      consentProvided,
    });

    if (!consentProvided) {
      if (!this.config.enableRuleBasedFallback) {
        throw new LLMProviderError(
          "External AI consent is required when rule-based fallback is disabled.",
          { providerId: "deterministic", retryable: false }
        );
      }
      const detResult = await invoke(this.providers.deterministic);
      return {
        result: detResult,
        meta: buildMeta(
          detResult,
          "deterministic_fallback",
          "BriefReady analyzed this brief on its server using deterministic rules. No external AI provider was called (external AI consent not granted).",
          null
        ),
      };
    }

    const primaryId = this.config.primaryProvider;
    const secondaryId: "groq" | "gemini" =
      primaryId === "groq" ? "gemini" : "groq";

    const candidateChain: Array<{
      id: "groq" | "gemini";
      label: string;
      provider: LLMProvider;
      isPrimary: boolean;
    }> = [];

    const pushProviderEntries = (id: "groq" | "gemini", isPrimary: boolean) => {
      candidateChain.push({
        id,
        label: id,
        provider: this.providers[id],
        isPrimary,
      });
      if (id === "groq" && this.groqBackupProvider) {
        candidateChain.push({
          id: "groq",
          label: "groq (backup key)",
          provider: this.groqBackupProvider,
          isPrimary: false,
        });
      }
    };

    pushProviderEntries(primaryId, true);
    if (this.config.enableLlmFallback) {
      pushProviderEntries(secondaryId, false);
    }

    const failureReasons: string[] = [];

    for (const candidate of candidateChain) {
      const provider = candidate.provider;
      if (!provider.isConfigured()) {
        failureReasons.push(`${candidate.label} API key not configured`);
        continue;
      }

      const maxAttempts = 1 + Math.max(0, this.config.maxRetries);
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        apiRequestCount += 1;
        try {
          const result = await invoke(provider);
          const mode: AnalysisMode = candidate.isPrimary
            ? "llm_primary"
            : "llm_fallback";
          const fallbackReason =
            !candidate.isPrimary && failureReasons.length > 0
              ? `Primary provider (${primaryId}) unavailable: ${failureReasons.join("; ")}`
              : null;

          const meta = buildMeta(result, mode, fallbackReason, result.tokenUsage);
          logLlmDiagnostic({
            provider: result.providerUsed,
            model: result.modelUsed,
            status: mode === "llm_primary" ? "success" : "fallback",
            analysisMode: mode,
            durationMs: meta.latencyMs,
            apiRequestCount,
            tokenUsage: result.tokenUsage,
            fallbackReason,
          });
          return { result, meta };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Unknown provider error";
          const retryable =
            err instanceof LLMProviderError ? err.retryable : false;

          if (retryable && attempt + 1 < maxAttempts) {
            const backoff = retryBaseDelayMs * Math.pow(2, attempt);
            await sleep(backoff);
            continue;
          }

          failureReasons.push(`${candidate.label}: ${message}`);
          break;
        }
      }
    }

    if (!this.config.enableRuleBasedFallback) {
      const reason = `All configured LLM providers failed and rule-based fallback is disabled: ${failureReasons.join("; ")}`;
      logLlmDiagnostic({
        provider: primaryId,
        model: this.providers[primaryId].model,
        status: "error",
        analysisMode: "error",
        durationMs: Math.max(0, Date.now() - startedAt),
        apiRequestCount,
        tokenUsage: null,
        fallbackReason: reason,
      });
      throw new LLMProviderError(reason, {
        providerId: primaryId,
        retryable: false,
      });
    }

    const detResult = await invoke(this.providers.deterministic);
    const reasonSummary =
      failureReasons.length > 0
        ? failureReasons.join("; ")
        : "External providers unavailable.";

    const meta = buildMeta(detResult, "deterministic_fallback", reasonSummary, null);
    logLlmDiagnostic({
      provider: detResult.providerUsed,
      model: detResult.modelUsed,
      status: "fallback",
      analysisMode: "deterministic_fallback",
      durationMs: meta.latencyMs,
      apiRequestCount,
      tokenUsage: null,
      fallbackReason: reasonSummary,
    });
    return { result: detResult, meta };
  }
}
