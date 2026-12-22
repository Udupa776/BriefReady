import {
  ClarificationQuestion,
  LLMExtractionResult,
  LLMProviderId,
  LLMResolutionProposalResult,
  RIRDocument,
  TokenUsage,
} from "@/types";

export interface LLMProviderCallOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface LLMProviderResult<T> {
  data: T;
  providerUsed: LLMProviderId;
  modelUsed: string;
  tokenUsage: TokenUsage | null;
}

export interface ResolvePromptInput {
  rir: RIRDocument;
  answeredQuestions: {
    question: ClarificationQuestion;
    answer: string;
  }[];
}

export interface LLMProvider {
  readonly id: LLMProviderId;
  readonly model: string;
  isConfigured(): boolean;
  extractRequirements(
    rawText: string,
    options: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMExtractionResult>>;
  proposeResolutions(
    input: ResolvePromptInput,
    options: LLMProviderCallOptions
  ): Promise<LLMProviderResult<LLMResolutionProposalResult>>;
}

export class LLMProviderError extends Error {
  readonly statusCode: number | null;
  readonly retryable: boolean;
  readonly providerId: LLMProviderId;

  constructor(
    message: string,
    options: {
      providerId: LLMProviderId;
      statusCode?: number | null;
      retryable?: boolean;
      cause?: unknown;
    }
  ) {
    super(message, { cause: options.cause });
    this.name = "LLMProviderError";
    this.providerId = options.providerId;
    this.statusCode = options.statusCode ?? null;
    this.retryable = options.retryable ?? false;
  }
}
