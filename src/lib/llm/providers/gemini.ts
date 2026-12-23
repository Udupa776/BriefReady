import { LLMExtractionResult, LLMResolutionProposalResult, TokenUsage } from "@/types";
import { ANALYZE_SYSTEM_PROMPT, buildAnalyzeUserPrompt } from "../prompts/analyzePrompt";
import { buildResolveUserPrompt, RESOLVE_SYSTEM_PROMPT } from "../prompts/resolvePrompt";
import {
  LLMProvider,
  LLMProviderCallOptions,
  LLMProviderError,
  LLMProviderResult,
  ResolvePromptInput,
} from "../provider";
import {
  GEMINI_EXTRACTION_RESPONSE_SCHEMA,
  GEMINI_RESOLUTION_RESPONSE_SCHEMA,
  parseAndValidateExtractionResult,
  parseAndValidateResolutionResult,
} from "../schemas";

interface GeminiApiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export class GeminiProvider implements LLMProvider {
  readonly id = "gemini" as const;
  readonly model: string;
  private readonly apiKey: string;

  constructor(apiKey: string, model: string = "gemini-3.5-flash-lite") {
    this.apiKey = apiKey.trim();
    this.model = model.trim() || "gemini-3.5-flash-lite";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async extractRequirements(
    rawText: string,
    options: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMExtractionResult>> {
    const { content, tokenUsage } = await this.invokeGenerateContent(
      ANALYZE_SYSTEM_PROMPT,
      buildAnalyzeUserPrompt(rawText),
      GEMINI_EXTRACTION_RESPONSE_SCHEMA,
      options
    );

    try {
      const data = parseAndValidateExtractionResult(content);
      return {
        data,
        providerUsed: this.id,
        modelUsed: this.model,
        tokenUsage,
      };
    } catch (err) {
      throw new LLMProviderError(
        `Gemini returned invalid extraction JSON/schema: ${err instanceof Error ? err.message : String(err)}`,
        {
          providerId: this.id,
          retryable: true,
          cause: err,
        }
      );
    }
  }

  async proposeResolutions(
    input: ResolvePromptInput,
    options: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMResolutionProposalResult>> {
    const { content, tokenUsage } = await this.invokeGenerateContent(
      RESOLVE_SYSTEM_PROMPT,
      buildResolveUserPrompt(input),
      GEMINI_RESOLUTION_RESPONSE_SCHEMA,
      options
    );

    try {
      const data = parseAndValidateResolutionResult(content);
      return {
        data,
        providerUsed: this.id,
        modelUsed: this.model,
        tokenUsage,
      };
    } catch (err) {
      throw new LLMProviderError(
        `Gemini returned invalid resolution JSON/schema: ${err instanceof Error ? err.message : String(err)}`,
        {
          providerId: this.id,
          retryable: true,
          cause: err,
        }
      );
    }
  }

  private async invokeGenerateContent(
    systemPrompt: string,
    userPrompt: string,
    responseSchema: unknown,
    options: LLMProviderCallOptions
  ): Promise<{ content: string; tokenUsage: TokenUsage | null }> {
    if (!this.isConfigured()) {
      throw new LLMProviderError("GEMINI_API_KEY is not configured.", {
        providerId: this.id,
        retryable: false,
      });
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        const retryable = response.status === 429 || response.status >= 500;
        throw new LLMProviderError(
          `Gemini API error (HTTP ${response.status}): ${text.slice(0, 300)}`,
          {
            providerId: this.id,
            statusCode: response.status,
            retryable,
          }
        );
      }

      let payload: GeminiApiResponse;
      try {
        payload = (await response.json()) as GeminiApiResponse;
      } catch (err) {
        throw new LLMProviderError("Gemini response body was not valid JSON.", {
          providerId: this.id,
          retryable: true,
          cause: err,
        });
      }

      const content = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new LLMProviderError("Gemini returned empty response text.", {
          providerId: this.id,
          retryable: true,
        });
      }

      const meta = payload.usageMetadata;
      const tokenUsage: TokenUsage | null =
        meta &&
        typeof meta.promptTokenCount === "number" &&
        typeof meta.candidatesTokenCount === "number" &&
        typeof meta.totalTokenCount === "number"
          ? {
              promptTokens: Math.max(0, Math.round(meta.promptTokenCount)),
              completionTokens: Math.max(
                0,
                Math.round(meta.candidatesTokenCount)
              ),
              totalTokens: Math.max(0, Math.round(meta.totalTokenCount)),
            }
          : null;

      return { content, tokenUsage };
    } catch (err) {
      if (err instanceof LLMProviderError) {
        throw err;
      }
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
      throw new LLMProviderError(
        isAbort
          ? `Gemini request timed out after ${options.timeoutMs}ms.`
          : `Gemini network request failed: ${err instanceof Error ? err.message : String(err)}`,
        {
          providerId: this.id,
          retryable: true,
          cause: err,
        }
      );
    } finally {
      clearTimeout(timeoutId);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }
}
