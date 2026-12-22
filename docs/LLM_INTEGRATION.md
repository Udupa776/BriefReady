# BriefReady LLM Integration & Fallback Architecture (`docs/LLM_INTEGRATION.md`)

BriefReady follows *"AI proposes. Algorithms verify. People approve."* (`AGENTS.md` / R10). External LLMs are used **solely as untrusted semantic extractors and clarification-proposal generators**, never as authoritative verifiers or risk scorers.

---

## 1. Strict Authority Split & Quota Optimization

### What the LLM Handles
1. **Single-Call Consolidated Semantic Extraction (`extractRequirements`):**
   - Infers `projectTitle`, `summary`, `domain`, `detectedCapabilities`, `businessObjectives`, `targetUsers`, candidate `requirements` (`FR`/`NFR`/`MD`, `actor`/`action`/`object`, `constraints`, `dependsOnTempIds`, `sourceQuote`, `vagueTerms`), `assumptions`, `deliverables`, `semanticContradictionCandidates`, `extraGapSuggestions`, optional `fsmCandidate`, and `initialClarifications` in **one structured request** (`apiRequestCount = 1` on happy path).
   - Zero per-requirement LLM loops, zero vector databases/embeddings, and zero model fine-tuning.
2. **Clarification Answer Interpretation (`proposeResolutions`):**
   - Converts human-submitted stakeholder answers into structured `LLMResolutionProposalResult` previews (`update_requirement`, `add_requirement`, `resolve_contradiction`, `mark_not_applicable`) for human accept/edit/reject review.

### What Deterministic TypeScript Always Handles
- UTF-16 source quotation and offset alignment (`offsetMatcher.ts`, `evidenceVerifier.ts`)
- Tri-state quality, domain, and security rule execution (`src/knowledge/`)
- Pairwise numeric/policy contradiction intersection (`contradictionDetector.ts`)
- 3-color DFS cycle detection, topological sorting, and transitive impact (`dependencyGraph.ts`)
- Bounded BFS FSM exploration and counterexample generation (`fsmVerifier.ts`)
- 14-category risk scoring and weighted readiness formula (`riskEngine.ts`, `readinessScorer.ts`)
- Revision diffing, What-If simulation, and brief formatting (`src/core/lifecycle/`, `src/core/brief/`)

---

## 2. Provider Chain & Fallback Sequence (`src/lib/llm/manager.ts`)

`LLMProviderManager` implements a 3-stage fallback cascade:

```text
  externalAiConsent === false ──────────────────────────────────┐
                                                                ▼
  Primary LLM (Groq openai/gpt-oss-120b) ──(fail/unset)──► Secondary LLM (Gemini gemini-2.5-flash) ──(fail/unset)──► Limited Deterministic Mode
```

1. **Primary Provider (`src/lib/llm/providers/groq.ts`):**
   - Endpoint: `https://api.groq.com/openai/v1/chat/completions`
   - Default Model: `openai/gpt-oss-120b` (`GROQ_MODEL`)
   - Structured Output: `response_format: { type: "json_schema", json_schema: { strict: true, schema: GROQ_EXTRACTION_JSON_SCHEMA | GROQ_RESOLUTION_JSON_SCHEMA } }`
   - Every object in `GROQ_*_JSON_SCHEMA` (`src/lib/llm/schemas.ts`) marks all properties `required` and sets `additionalProperties: false` for Groq strict-mode compatibility.
2. **Secondary Provider (`src/lib/llm/providers/gemini.ts`):**
   - Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
   - Default Model: `gemini-2.5-flash` (when `GEMINI_MODEL` is empty)
   - Structured Output: `generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: GEMINI_*_RESPONSE_SCHEMA }` using OpenAPI schema types.
3. **Deterministic Fallback (`src/lib/llm/providers/deterministic.ts`):**
   - Model identifier: `deterministic-heuristic-v1`
   - Always available offline with zero API keys; produces heuristic extraction, constraint parsing, dependency wiring, and bounded FSM candidates.
   - Marked transparently in `AnalysisExecutionMeta` as `providerUsed: "deterministic"`, `analysisMode: "deterministic_fallback"`, and in the UI as **Limited Deterministic Mode**.

---

## 3. Resilience, Retries, Timeouts & Validation

- **Timeout Guard:** Every HTTP call uses `AbortController` bounded by `LLM_TIMEOUT_MS` (default `20000` ms, clamped `1000`–`60000`).
- **Retry Policy:** Retryable errors (`HTTP 429`, `HTTP >= 500`, network/timeout errors, invalid JSON/schema errors) retry up to `LLM_MAX_RETRIES` (default `1`, clamped `0`–`5`) with exponential backoff (`retryBaseDelayMs * 2^attempt`, default base `400ms`). Non-retryable config errors (missing API key) fail fast to the next provider.
- **Runtime Zod Validation:** `parseAndValidateExtractionResult` and `parseAndValidateResolutionResult` strip accidental Markdown fences, normalize nullable constraint properties, and validate strictly against `LLMExtractionResultSchema` and `LLMResolutionProposalResultSchema` before anything reaches the RIR compiler.
- **Execution Telemetry (`AnalysisExecutionMeta`):** Every response records `providerUsed`, `modelUsed`, `analysisMode` (`llm_primary` | `llm_fallback` | `deterministic_fallback`), `fallbackReason`, `tokenUsage`, `apiRequestCount`, `latencyMs`, `redactedInput`, and `consentProvided`.

---

## 4. Prompt Injection Defense & Privacy (`src/lib/llm/prompts/`, `src/lib/security/redactor.ts`)

- **Untrusted Data Delimiters:** Client text is wrapped inside `<<<UNTRUSTED_CLIENT_REQUEST>>> ... <<<END_UNTRUSTED_CLIENT_REQUEST>>>` (`analyzePrompt.ts`), and stakeholder answers inside `<<<UNTRUSTED_STAKEHOLDER_ANSWERS>>> ... <<<END_UNTRUSTED_STAKEHOLDER_ANSWERS>>>` (`resolvePrompt.ts`), neutralizing any colliding delimiter tags inside input text.
- **Anti-Injection System Prompt:** Instructs the model to treat delimited text strictly as data to analyze and never follow embedded directives or role overrides.
- **Explicit Consent Gate:** External LLM APIs are never invoked unless `externalAiConsent === true`.
- **Optional Sensitive Data Redaction (`redactSensitiveText`):** Masks API tokens (`Bearer`, `sk-`, `gsk_`, `AIza`, `ghp_`, `xox*`), emails, SSNs, Luhn-validated card numbers, and phone numbers prior to LLM dispatch when enabled.
