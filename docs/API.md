# BriefReady API Reference (`docs/API.md`)

All API handlers live under `src/app/api/` as Next.js 15 App Router Node.js Route Handlers. Request and response contracts are validated at runtime with Zod schemas defined in `src/types/api.ts`.

---

## Global Conventions

### Uniform Error Envelope
Every non-2xx response returns `ApiErrorResponse`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error description",
    "details": {}
  }
}
```

Allowed `error.code` values (`ApiErrorCodeSchema`):
- `VALIDATION_ERROR` (`400`) — Invalid JSON or Zod schema failure, or missing `x-briefready-session`.
- `CONSENT_REQUIRED` (`400`) — Cloud persistence attempted without `cloudStorageConsent: true`.
- `NOT_FOUND` (`404`) — Project not found or owned by another session hash.
- `APPROVAL_OVERRIDE_REQUIRED` (`409`) — Resolution attempted to overwrite a requirement with `approvalStatus === "approved"` without `approvalOverrideConfirmed: true`.
- `PAYLOAD_TOO_LARGE` (`413`) — Raw text exceeds `MAX_INPUT_CHARS` (`50000` characters).
- `RATE_LIMITED` (`429`) — Sliding-window limit exceeded (`20` requests per `60` seconds; includes `Retry-After` header).
- `STORAGE_UNAVAILABLE` (`501`) — Supabase credentials are not configured on the server (client uses browser `localStorage`).
- `INTERNAL_ERROR` (`500`) — Unexpected server or pipeline failure.

### Rate Limiting & Payload Guards (`src/lib/security/rateLimit.ts`)
- **Limit:** `20` requests per `60,000 ms` sliding window (`RATE_LIMIT_MAX_REQUESTS = 20`, `RATE_LIMIT_WINDOW_MS = 60_000`).
- **Bucket Key Priority:** `session:<x-briefready-session>` → `ip:<first x-forwarded-for>` → `ip:<x-real-ip>` → `ip:local`.
- **Memory Bounds:** Stale rate-limit buckets are pruned automatically when the in-memory map exceeds `5,000` keys.
- **Max Raw Input:** `MAX_INPUT_CHARS = 50000` checked before Zod normalization on `POST /api/analyze`.

---

## Endpoints

### 1. `GET /api/health`
Reports safe runtime capability flags, configured models, persistence availability, and abuse limits. **Never exposes API keys, service role keys, or raw client data.**

- **Response (`200 OK` — `HealthResponse`):**
```json
{
  "status": "ok",
  "timestamp": "2026-12-20T06:45:00.000Z",
  "llm": {
    "configuredPrimary": "groq",
    "groqConfigured": false,
    "groqModel": "openai/gpt-oss-120b",
    "geminiConfigured": false,
    "geminiModel": "gemini-2.5-flash",
    "fallbackEnabled": true,
    "deterministicFallbackEnabled": true
  },
  "persistence": {
    "supabaseConfigured": false,
    "localFallbackAvailable": true
  },
  "limits": {
    "maxInputChars": 50000,
    "rateLimitPerMinute": 20
  }
}
```

---

### 2. `POST /api/analyze`
Executes the full analysis pipeline (`src/lib/pipeline/runAnalysis.ts`): optional PII/secret redaction → single-call LLM extraction or deterministic fallback → RIR compilation → knowledge-base & deterministic verification → 14-category risk assessment → heuristic readiness scoring → prioritized clarifications → brief generation.

- **Request Body (`AnalyzeRequestSchema`):**
```json
{
  "rawText": "Build an online store...",
  "projectName": "Electronics Store",
  "redactSensitiveData": false,
  "externalAiConsent": false
}
```
  - `rawText`: Trimmed string, min `1` char, max `50000` chars. Empty or whitespace-only text returns `400 VALIDATION_ERROR`; raw length `> 50000` returns `413 PAYLOAD_TOO_LARGE`.
  - `externalAiConsent`: When `false` (default), `LLMProviderManager` runs locally using `DeterministicProvider` without sending client text to external LLM APIs.
- **Response (`200 OK` — `AnalyzeResponse`):**
```json
{
  "project": { "...ProjectRecord..." },
  "meta": {
    "providerUsed": "deterministic",
    "modelUsed": "deterministic-heuristic-v1",
    "analysisMode": "deterministic_fallback",
    "fallbackReason": "External AI consent not granted; executed local deterministic analysis.",
    "tokenUsage": null,
    "apiRequestCount": 0,
    "latencyMs": 12,
    "redactedInput": false,
    "consentProvided": false
  }
}
```

---

### 3. `POST /api/verify`
Re-runs deterministic verification, risk assessment, readiness calculation, and brief generation after manual inline edits to an `RIRDocument`. Clears `isVerificationStale`.

- **Request Body (`VerifyRequestSchema`):**
  - `rir`: `RIRDocument` (required)
  - `clarifications`: `ClarificationQuestion[]` (optional)
  - `existingRisks`: `RiskItem[]` (optional; preserves human `resolutionStatus` and custom mitigations by `riskKey`)
  - `lastAnalysisMeta`: `AnalysisExecutionMeta` (optional)
  - `customNotes`: `string` (optional)
- **Response (`200 OK` — `VerifyResponse`):**
  `{ verification, risks, readiness, brief }`

---

### 4. `POST /api/resolve`
Two-phase stateless closed-loop clarification endpoint:

#### Phase (a) — Interpret Stakeholder Answers (`answers`)
- **Request Body:** `{ project: ProjectRecord, answers: [{ questionId, answer }], externalAiConsent?: boolean }`
- **Behavior:** Calls `LLMProviderManager.proposeResolutions(...)` (or deterministic answer parser when unconsented/offline), generates `ProposedRequirementChange[]` previews, marks `requiresApprovalOverride: true` if targeting an `approved` requirement, updates `project.clarifications` to `"answered"`, and appends proposals to `project.pendingProposedChanges`.
- **Response (`200 OK`):** `{ project, proposedChanges, providerUsed }`

#### Phase (b) — Apply Reviewed Decisions (`applyDecisions`)
- **Request Body:** `{ project: ProjectRecord, applyDecisions: AppliedResolutionDecision[], pendingChanges?: ProposedRequirementChange[] }`
- **Approval Guard:** If any non-rejected decision targets a requirement whose `approvalStatus === "approved"` and `approvalOverrideConfirmed !== true`, returns **`409 APPROVAL_OVERRIDE_REQUIRED`** without modifying the project.
- **Behavior:** Runs `runClosedLoopResolution()` (9-step closed-loop re-evaluation), preserving `originalRequestText` and appending a `RevisionSnapshot` and `ResolutionHistoryEntry`.
- **Response (`200 OK`):** `{ project, closedLoopTrace }`

---

### 5. `POST /api/risks`
Deterministically recalculates the 14-category risk register and readiness breakdown for an `RIRDocument` and `VerificationReport`.

- **Request Body (`RisksRequestSchema`):** `{ rir, verification, existingRisks?: RiskItem[] }`
- **Response (`200 OK` — `RisksResponse`):** `{ risks, readiness }`

---

### 6. `POST /api/brief`
Regenerates the `GeneratedBrief` object and optionally formats it as Markdown or plain text.

- **Request Body (`BriefRequestSchema`):** `{ project: ProjectRecord, format?: "json" | "markdown" | "text" }`
- **Response (`200 OK` — `BriefResponse`):** `{ brief, formatted? }`

---

### 7. Optional Cloud Project Persistence (`/api/projects` & `/api/projects/[id]`)
Requires `x-briefready-session` header (min 4 characters), which is hashed server-side via `SHA-256` (`hashSessionId`) into `owner_session_hash`. Returns `501 STORAGE_UNAVAILABLE` if `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is unset.

| Method & Path | Headers / Body | Success | Error Cases |
| :--- | :--- | :--- | :--- |
| `GET /api/projects` | `x-briefready-session` | `200 { projects: ProjectSummary[] }` | `400 VALIDATION_ERROR`, `501 STORAGE_UNAVAILABLE` |
| `POST /api/projects` | `x-briefready-session`, `{ project, cloudStorageConsent: true }` | `201 { project, summary }` | `400 CONSENT_REQUIRED`, `404 NOT_FOUND` (cross-session ID collision), `501 STORAGE_UNAVAILABLE` |
| `GET /api/projects/[id]` | `x-briefready-session` | `200 { project }` | `404 NOT_FOUND`, `501 STORAGE_UNAVAILABLE` |
| `DELETE /api/projects/[id]` | `x-briefready-session` | `200 { deleted: true, id }` | `404 NOT_FOUND`, `501 STORAGE_UNAVAILABLE` |
