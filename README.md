# BriefReady

> **"Detect project failures before development begins"**  
> *AI proposes. Algorithms verify. People approve.*  
> **Team CodeMantra** — CodeWarriors India 2026 (Round 2)

BriefReady is a Next.js / TypeScript requirements engineering workbench that compiles unstructured client requests into a Zod-validated **Requirement Intermediate Representation (RIR)**, verifies claims using deterministic algorithms and an engineering knowledge base, scores risks and readiness transparently, supports closed-loop stakeholder clarification, and produces an editable, exportable project brief—**publicly usable with zero authentication gate**.

---

## Key Capabilities (Round 2)

1. **Zero-Auth Public Workflow:** Open the app, paste a client request (or load built-in **Demo Scenarios A–F** from `src/types/samples.ts`), inspect requirements and findings, edit inline, approve items, resolve clarifications, and export Markdown (`.md`), Plain Text (`.txt`), or print-friendly PDF.
2. **Requirement Compiler & Centralized RIR (`src/core/compiler/`, `src/types/rir.ts`):**
   - Segments clauses while preserving abbreviations and decimals, extracts `FR-*` / `NFR-*` / `MD-*` items, assigns UTF-16 source quotation offsets, detects vague terms, extracts structured constraints (`numeric`, `authentication`, `authorization`, `deadline`, `action_policy`, `behavioural`, `data`), and strictly separates `explicit_client_requirement` from `ai_inferred_assumption`, `human_added_requirement`, and `clarification_derived_requirement`.
3. **Deterministic Verification Engine (`src/core/verification/`):**
   - **Source Evidence Verification:** Checks verbatim substring & UTF-16 offsets against `originalRequestText` (distinguishing textual provenance from semantic truth).
   - **Deterministic Contradiction Detection:** Interval intersection over unit-normalized numeric bounds (e.g., `<= 200ms` vs `>= 500ms`), conflicting authentication/action policies (e.g., guest checkout vs mandatory login), deadlines, retention, and execution modes (`CP-001`..`CP-010`).
   - **Dependency Graph Analysis:** Adjacency list, 3-color DFS cycle detection, topological ordering for DAGs, missing-target detection, and reverse transitive impact analysis—rendered interactively with `@xyflow/react`.
   - **Bounded FSM Verification & Counterexamples:** Bounded BFS (`maxStates = 200`, `maxDepth = 25`) producing reproducible counterexample traces when workflows block or fail, and honestly reporting `inconclusive` or `unsupported` when a workflow model is incomplete or absent.
   - **Hypothetical Interpretation Simulator:** Bounded alternative interpretations for ambiguous terms (`isHypothetical: true`).
4. **Engineering Knowledge Base (`src/knowledge/`):**
   - **100 deterministic rules & patterns** across **6 domain templates** (`ecommerce`, `healthcare`, `education`, `banking_finance`, `booking_reservation`, `general_web`) plus `unsupported` domain protection:
     - 20 Requirement Quality Rules (`QR-001`..`QR-020`)
     - 40 Conditional Domain Rules (`DR-EC-*`, `DR-HC-*`, `DR-ED-*`, `DR-BF-*`, `DR-BK-*`, `DR-GW-*`)
     - 15 Conditional Security Rules (`SR-001`..`SR-015`)
     - 15 Risk Assessment Rules (`RK-001`..`RK-015`)
     - 10 Contradiction Patterns (`CP-001`..`CP-010`)
   - Tri-state applicability (`applicable`, `not_applicable`, `unknown_applicability`) grounded in paraphrased public engineering principles (ISO/IEC/IEEE 29148, NASA SE/Requirements Validation, OWASP ASVS, ISO 31000) without fabricated clause numbers or compliance claims.
5. **Explainable Risk & Readiness Scoring (`src/core/risk/`):**
   - 14 risk categories scored via `likelihood × impact` (`1–25`), preserving human `resolutionStatus` across reverification via deterministic `riskKey`.
   - Weighted heuristic readiness score (`0–100`) with hard caps (`<= 45` for unresolved critical contradictions, `<= 60` for circular dependencies), visualized with Recharts.
6. **Closed-Loop Resolution & Lifecycle (`src/core/resolution/`, `src/core/lifecycle/`):**
   - Two-phase clarification workflow with change previews, human approval override protection (`409 APPROVAL_OVERRIDE_REQUIRED`), and a **9-step closed-loop re-evaluation** preserving `originalRequestText` and revision snapshots.
   - Version snapshots, field-level diffing, scope impact analysis, stakeholder/objective mapping, and deterministic What-If simulation.
7. **Resilient Multi-Provider AI Abstraction (`src/lib/llm/`):**
   - Single consolidated LLM extraction call per analysis: **Groq (`openai/gpt-oss-120b`) → Google Gemini (`gemini-2.5-flash`) → Limited Deterministic Fallback (`deterministic-heuristic-v1`)**.
8. **Security, Privacy & Zero-Credential Compatibility:**
   - Treats client text as untrusted data (prompt delimiters, anti-injection system instructions, pure React text rendering with zero `dangerouslySetInnerHTML`), optional PII/secret redaction (`src/lib/security/redactor.ts`), explicit consent controls (`externalAiConsent`, `cloudStorageConsent`), 50,000-char payload cap, and 20 req/min sliding-window rate limiting.
   - Works completely offline/without external keys via deterministic fallback and browser `localStorage`; optionally syncs to Supabase PostgreSQL with strict RLS (`owner_session_hash`).

---

## Architecture Overview

```text
Unstructured Client Request
          │
          ▼  (Single consolidated call if consented & configured; else deterministic)
  LLM Provider Manager (Groq -> Gemini -> Deterministic)
          │  Untrusted JSON validated by Zod
          ▼
  Requirement Compiler (src/core/compiler/) ──► Centralized RIR (src/types/rir.ts)
          │
          ▼
  Deterministic Verification & Knowledge Engine (src/knowledge/, src/core/verification/)
    ├── Source Evidence & UTF-16 Offset Verifier
    ├── Quality Rules (20) & Security Rules (15)
    ├── Tri-State Domain Coverage Analyzer (6 templates, 40 rules)
    ├── Pairwise Contradiction Detector (10 patterns)
    ├── Dependency Graph (3-color DFS cycles, topo sort, impact map)
    ├── Bounded FSM Explorer (maxStates=200, maxDepth=25, counterexamples)
    └── Hypothetical Interpretation Simulator (isHypothetical=true)
          │
          ▼
  Risk & Readiness Engine (14 categories, heuristic formula + hard caps)
          │
          ▼
  Human Review, Approval & 9-Step Closed-Loop Resolution ──► Final Brief (MD / TXT / PDF)
```

---

## Quickstart

### Prerequisites
- **Node.js** `22.x` (verified on `v22.22.3`)
- **npm** `10.x` (verified on `10.9.8`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
BriefReady runs out-of-the-box with **zero environment variables** using deterministic analysis and browser `localStorage`. To enable live LLM extraction or optional Supabase cloud sync:

```bash
cp .env.example .env.local
```

Edit `.env.local` with your credentials (see [Environment Variables](#environment-variables) and `docs/DEPLOYMENT.md`).

### 3. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000`.

### 4. Production Build & Start
```bash
npm run build
npm run start
```

---

## Environment Variables

Exact keys defined in `.env.example`:

| Variable | Default in Code | Description |
| :--- | :--- | :--- |
| `LLM_PROVIDER` | `groq` | Primary LLM provider (`groq` or `gemini`). |
| `GROQ_API_KEY` | `""` | Groq API key (server-only). |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Groq chat completions model with strict JSON schema output. |
| `GEMINI_API_KEY` | `""` | Google Gemini API key (server-only). |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model used when `GEMINI_MODEL` is empty. |
| `ENABLE_LLM_FALLBACK` | `true` | Automatically fall back from primary LLM to secondary LLM on error/missing key. |
| `ENABLE_RULE_BASED_FALLBACK` | `true` | Fall back to local `DeterministicProvider` when LLMs fail or external AI consent is declined. |
| `LLM_MAX_RETRIES` | `1` | Retry attempts on retryable errors (`429`, `5xx`, invalid JSON, timeout). |
| `LLM_TIMEOUT_MS` | `20000` | Per-provider HTTP timeout in milliseconds (`1000`–`60000`). |
| `NEXT_PUBLIC_SUPABASE_URL` | `""` | Optional Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `""` | Optional Supabase anon key (direct table access is denied by RLS). |
| `SUPABASE_SERVICE_ROLE_KEY` | `""` | Optional server-only Supabase service role key for session-isolated `/api/projects`. |

---

## Available Scripts

| Command | Script | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `next dev` | Start local development server. |
| `npm run build` | `next build` | Production Next.js build (`ignoreBuildErrors: false`). |
| `npm run start` | `next start` | Serve production build. |
| `npm run typecheck` | `tsc --noEmit` | Strict TypeScript type checking (`noUncheckedIndexedAccess: true`). |
| `npm run lint` | `next lint` | Run ESLint (`eslint-config-next` + TypeScript rules). |
| `npm test` | `vitest run` | Run unit, knowledge, rule, risk, LLM, and API integration tests. |
| `npm run test:watch` | `vitest` | Watch mode for Vitest suites. |
| `npm run test:e2e` | `playwright test` | Run Playwright end-to-end browser tests. |
| `npm run benchmark` | `tsx tests/benchmark/run-benchmark.ts` | Run comparative evaluation (`--mode=deterministic` or `--mode=comparative`). |

---

## Repository Structure

```text
├── PROJECT_PLAN.md                 # 33-section master architecture & specification
├── DEVELOPMENT_PROGRESS.md         # Weighted feature tracker & engineering log
├── AGENTS.md                       # Persistent conventions & module boundaries
├── README.md                       # Project overview & quickstart
├── CHANGELOG.md                    # Versioned change summary
├── .env.example                    # Placeholder environment keys
├── docs/                           # Deep-dive technical documentation
│   ├── API.md
│   ├── ALGORITHMS.md
│   ├── BENCHMARK.md
│   ├── DEPLOYMENT.md
│   ├── EXPLAINABILITY.md
│   ├── KNOWLEDGE_BASE.md
│   ├── LLM_INTEGRATION.md
│   ├── RISK_METHODOLOGY.md
│   └── TESTING.md
├── supabase/migrations/
│   └── 001_initial_schema.sql      # Projects table + deny_direct_anon RLS
├── src/
│   ├── types/                      # Frozen Zod schemas & TypeScript contracts (+ round3.ts hooks)
│   ├── knowledge/                  # Pure deterministic KB (6 domains, 100 rules/patterns)
│   ├── core/                       # Pure compiler, verification, risk, resolution, lifecycle, brief
│   ├── lib/                        # Server-only env, LLM adapters, security, persistence, pipeline
│   ├── stores/ & src/hooks/        # Client React context store & hooks
│   ├── components/                 # Accessible Tailwind UI, 10 views, ExplanationDrawer
│   └── app/                        # Next.js App Router pages & 7 API route groups
└── tests/                          # Knowledge, rules, unit, risk, LLM, integration, benchmark, E2E
```

---

## Round 3 Architectural Hooks (Not Implemented in Round 2)

`src/types/round3.ts` defines typed extension interfaces for future Round 3 capabilities (`RequirementToCodeVerifierHook`, `SMTVerificationHook`, `PredictiveScopeImpactHook`). These are **interfaces only**—no placeholder or non-functional Round 3 buttons are rendered in the Round 2 UI.

---

## Further Documentation

- [API Reference](docs/API.md)
- [Algorithms & Verification Engine](docs/ALGORITHMS.md)
- [Engineering Knowledge Base](docs/KNOWLEDGE_BASE.md)
- [LLM Integration & Fallback](docs/LLM_INTEGRATION.md)
- [Risk & Readiness Methodology](docs/RISK_METHODOLOGY.md)
- [Explainability Architecture](docs/EXPLAINABILITY.md)
- [Deployment & Persistence Guide](docs/DEPLOYMENT.md)
- [Testing Guide](docs/TESTING.md)
- [Benchmark Report](docs/BENCHMARK.md)
