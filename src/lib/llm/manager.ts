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

export class LLMProviderManager {
  private readonly config: LLMRuntimeConfig;
  private readonly providers: Record<LLMProviderId, LLMProvider>;

  constructor(
    configOverrides?: Partial<LLMRuntimeConfig>,
    providerOverrides?: Partial<Record<LLMProviderId, LLMProvider>>
  ) {
    const base = getLLMConfig();
    this.config = { ...base, ...configOverrides };

    this.providers = {
      groq:
        providerOverrides?.groq ??
        new GroqProvider(this.config.groqApiKey, this.config.groqModel),
      gemini:
        providerOverrides?.gemini ??
        new GeminiProvider(this.config.geminiApiKey, this.config.geminiModel),
      deterministic:
        providerOverrides?.deterministic ?? new DeterministicProvider(),
    };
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

    const candidateChain: Array<{ id: "groq" | "gemini"; isPrimary: boolean }> = [
      { id: primaryId, isPrimary: true },
    ];
    if (this.config.enableLlmFallback) {
      candidateChain.push({ id: secondaryId, isPrimary: false });
    }

    const failureReasons: string[] = [];

    for (const candidate of candidateChain) {
      const provider = this.providers[candidate.id];
      if (!provider.isConfigured()) {
        failureReasons.push(`${candidate.id} API key not configured`);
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

          return {
            result,
            meta: buildMeta(result, mode, fallbackReason, result.tokenUsage),
          };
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

          failureReasons.push(`${candidate.id}: ${message}`);
          break;
        }
      }
    }

    if (!this.config.enableRuleBasedFallback) {
      throw new LLMProviderError(
        `All configured LLM providers failed and rule-based fallback is disabled: ${failureReasons.join("; ")}`,
        { providerId: primaryId, retryable: false }
      );
    }

    const detResult = await invoke(this.providers.deterministic);
    const reasonSummary =
      failureReasons.length > 0
        ? failureReasons.join("; ")
        : "External providers unavailable.";

    return {
      result: detResult,
      meta: buildMeta(detResult, "deterministic_fallback", reasonSummary, null),
    };
  }
}
