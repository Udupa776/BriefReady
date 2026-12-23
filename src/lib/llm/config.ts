import { getServerEnv } from "@/lib/env";

export interface LLMRuntimeConfig {
  primaryProvider: "groq" | "gemini";
  groqApiKey: string;
  groqApiKey2: string;
  groqModel: string;
  groqMaxCompletionTokens: number;
  groqReasoningEffort: "low" | "medium" | "high";
  geminiApiKey: string;
  geminiModel: string;
  enableLlmFallback: boolean;
  enableRuleBasedFallback: boolean;
  maxRetries: number;
  timeoutMs: number;
}

export function getLLMConfig(): LLMRuntimeConfig {
  const env = getServerEnv();
  return {
    primaryProvider: env.llmProvider,
    groqApiKey: env.groqApiKey,
    groqApiKey2: env.groqApiKey2,
    groqModel: env.groqModel,
    groqMaxCompletionTokens: env.groqMaxCompletionTokens,
    groqReasoningEffort: env.groqReasoningEffort,
    geminiApiKey: env.geminiApiKey,
    geminiModel: env.geminiModel,
    enableLlmFallback: env.enableLlmFallback,
    enableRuleBasedFallback: env.enableRuleBasedFallback,
    maxRetries: env.llmMaxRetries,
    timeoutMs: env.llmTimeoutMs,
  };
}
