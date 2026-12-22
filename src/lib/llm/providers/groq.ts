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
  GROQ_EXTRACTION_JSON_SCHEMA,
  GROQ_RESOLUTION_JSON_SCHEMA,
  parseAndValidateExtractionResult,
  parseAndValidateResolutionResult,
} from "../schemas";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";

interface GroqApiResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

export class GroqProvider implements LLMProvider {
  readonly id = "groq" as const;
  readonly model: string;
  private readonly apiKey: string;

  constructor(apiKey: string, model: string = "openai/gpt-oss-120b") {
    this.apiKey = apiKey.trim();
    this.model = model.trim() || "openai/gpt-oss-120b";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async extractRequirements(
    rawText: string,
    options: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMExtractionResult>> {
    const { content, tokenUsage } = await this.invokeChatCompletion(
      ANALYZE_SYSTEM_PROMPT,
      buildAnalyzeUserPrompt(rawText),
      "briefready_extraction",
      GROQ_EXTRACTION_JSON_SCHEMA,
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
        `Groq returned invalid extraction JSON/schema: ${err instanceof Error ? err.message : String(err)}`,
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
    const { content, tokenUsage } = await this.invokeChatCompletion(
      RESOLVE_SYSTEM_PROMPT,
      buildResolveUserPrompt(input),
      "briefready_resolution",
      GROQ_RESOLUTION_JSON_SCHEMA,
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
        `Groq returned invalid resolution JSON/schema: ${err instanceof Error ? err.message : String(err)}`,
        {
          providerId: this.id,
          retryable: true,
          cause: err,
        }
      );
    }
  }

  private async invokeChatCompletion(
    systemPrompt: string,
    userPrompt: string,
    schemaName: string,
    schema: unknown,
    options: LLMProviderCallOptions
  ): Promise<{ content: string; tokenUsage: TokenUsage | null }> {
    if (!this.isConfigured()) {
      throw new LLMProviderError("GROQ_API_KEY is not configured.", {
        providerId: this.id,
        retryable: false,
      });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.1,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: schemaName,
              strict: true,
              schema,
            },
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const text = await response.text().catch(() => "");
        const retryable = response.status === 429 || response.status >= 500;
        throw new LLMProviderError(
          `Groq API error (HTTP ${response.status}): ${text.slice(0, 300)}`,
          {
            providerId: this.id,
            statusCode: response.status,
            retryable,
          }
        );
      }

      let payload: GroqApiResponse;
      try {
        payload = (await response.json()) as GroqApiResponse;
      } catch (err) {
        throw new LLMProviderError("Groq response body was not valid JSON.", {
          providerId: this.id,
          retryable: true,
          cause: err,
        });
      }

      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new LLMProviderError("Groq returned empty completion content.", {
          providerId: this.id,
          retryable: true,
        });
      }

      const usage = payload.usage;
      const tokenUsage: TokenUsage | null =
        usage &&
        typeof usage.prompt_tokens === "number" &&
        typeof usage.completion_tokens === "number" &&
        typeof usage.total_tokens === "number"
          ? {
              promptTokens: Math.max(0, Math.round(usage.prompt_tokens)),
              completionTokens: Math.max(0, Math.round(usage.completion_tokens)),
              totalTokens: Math.max(0, Math.round(usage.total_tokens)),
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
          ? `Groq request timed out after ${options.timeoutMs}ms.`
          : `Groq network request failed: ${err instanceof Error ? err.message : String(err)}`,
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
