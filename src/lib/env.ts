export interface ServerEnvConfig {
  llmProvider: "groq" | "gemini";
  groqApiKey: string;
  groqApiKey2: string;
  groqModel: string;
  groqMaxCompletionTokens: number;
  groqReasoningEffort: "low" | "medium" | "high";
  geminiApiKey: string;
  geminiModel: string;
  enableLlmFallback: boolean;
  enableRuleBasedFallback: boolean;
  llmMaxRetries: number;
  llmTimeoutMs: number;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
}

function parseBoolean(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value.trim() === "") return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") {
    return true;
  }
  if (normalized === "false" || normalized === "0" || normalized === "no") {
    return false;
  }
  return defaultValue;
}

function parsePositiveInt(
  value: string | undefined,
  defaultValue: number,
  minValue: number,
  maxValue: number
): number {
  if (value === undefined || value.trim() === "") return defaultValue;
  const parsed = Number.parseInt(value.trim(), 10);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) return defaultValue;
  return Math.min(maxValue, Math.max(minValue, parsed));
}

export function getServerEnv(): ServerEnvConfig {
  const rawProvider = (process.env.LLM_PROVIDER ?? "groq").trim().toLowerCase();
  const llmProvider: "groq" | "gemini" =
    rawProvider === "gemini" ? "gemini" : "groq";

  const rawGroqModel = (process.env.GROQ_MODEL ?? "").trim();
  const rawGeminiModel = (process.env.GEMINI_MODEL ?? "").trim();

  const rawEffort = (process.env.GROQ_REASONING_EFFORT ?? "low").trim().toLowerCase();
  const groqReasoningEffort: "low" | "medium" | "high" =
    rawEffort === "medium" || rawEffort === "high" ? rawEffort : "low";

  return {
    llmProvider,
    groqApiKey: (process.env.GROQ_API_KEY ?? "").trim(),
    groqApiKey2: (process.env.GROQ_API_KEY2 ?? "").trim(),
    groqModel: rawGroqModel || "openai/gpt-oss-120b",
    groqMaxCompletionTokens: parsePositiveInt(
      process.env.GROQ_MAX_COMPLETION_TOKENS,
      8192,
      1024,
      32768
    ),
    groqReasoningEffort,
    geminiApiKey: (process.env.GEMINI_API_KEY ?? "").trim(),
    geminiModel: rawGeminiModel || "gemini-3.5-flash-lite",
    enableLlmFallback: parseBoolean(process.env.ENABLE_LLM_FALLBACK, true),
    enableRuleBasedFallback: parseBoolean(
      process.env.ENABLE_RULE_BASED_FALLBACK,
      true
    ),
    llmMaxRetries: parsePositiveInt(process.env.LLM_MAX_RETRIES, 1, 0, 5),
    llmTimeoutMs: parsePositiveInt(
      process.env.LLM_TIMEOUT_MS,
      20000,
      1000,
      60000
    ),
    supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim(),
    supabaseAnonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
    supabaseServiceRoleKey: (
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""
    ).trim(),
  };
}

export function getSafeHealthStatus() {
  const env = getServerEnv();
  return {
    configuredPrimary: env.llmProvider,
    groqConfigured: env.groqApiKey.length > 0 || env.groqApiKey2.length > 0,
    groqModel: env.groqModel,
    geminiConfigured: env.geminiApiKey.length > 0,
    geminiModel: env.geminiModel,
    fallbackEnabled: env.enableLlmFallback,
    deterministicFallbackEnabled: env.enableRuleBasedFallback,
    supabaseConfigured:
      env.supabaseUrl.length > 0 && env.supabaseServiceRoleKey.length > 0,
  };
}
