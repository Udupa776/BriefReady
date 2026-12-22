import { getServerEnv } from "@/lib/env";

export interface LLMRuntimeConfig {
  primaryProvider: "groq" | "gemini";
  groqApiKey: string;
  groqModel: string;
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
    groqModel: env.groqModel,
    geminiApiKey: env.geminiApiKey,
    geminiModel: env.geminiModel,
    enableLlmFallback: env.enableLlmFallback,
    enableRuleBasedFallback: env.enableRuleBasedFallback,
    maxRetries: env.llmMaxRetries,
    timeoutMs: env.llmTimeoutMs,
  };
}
