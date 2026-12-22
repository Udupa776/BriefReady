# BriefReady Explainability Architecture (`docs/EXPLAINABILITY.md`)

Every automated claim, defect, risk, and readiness score in BriefReady is designed to be inspectable back to its source evidence, rule logic, and known limitations. BriefReady **never fabricates AI chain-of-thought or synthetic confidence percentages**.

---

## 1. Seven Explicit Finding Origins (`src/types/findings.ts`)

Every `ExplainabilityPayload` declares one of seven `FindingOrigin` values:
1. `ai_semantic_analysis` — *"AI semantic analysis"* (unverified LLM semantic contradiction candidates and extra gap suggestions)
2. `engineering_knowledge_base` — *"Engineering knowledge base"* (domain gap rules `DR-*` and conditional security rules `SR-*`)
3. `deterministic_rule_execution` — *"Deterministic rule execution"* (quality rules `QR-*` and evidence provenance checks `EV-001`/`EV-002`)
4. `constraint_verification` — *"Constraint verification"* (pairwise interval/policy checks `CP-001`..`CP-010`)
5. `graph_analysis` — *"Graph analysis"* (3-color DFS cycles `DEP-CYCLE-001` and missing targets `DEP-MISSING-001`)
6. `behavioural_verification` — *"Behavioural verification"* (bounded FSM BFS counterexamples `FSM-*`)
7. `human_clarification` — *"Human clarification"* (human-resolved updates tracked in resolution history)

---

## 2. Verification Status & Provenance Separation

### Verification Status (`FindingVerificationStatus`)
- `verified_deterministic` — Proven by deterministic rule, constraint, graph, or bounded FSM algorithm.
- `verified_textual` — Proven by UTF-16 substring/offset check against `originalRequestText`.
- `ai_candidate_unverified` — Proposed by LLM without deterministic rule confirmation; explicitly labeled unverified.
- `inconclusive` — Model incomplete or bounded exploration truncated (`FSMVerificationResult.status === "inconclusive"`).
- `resolved` / `dismissed` — Updated through closed-loop resolution or human review.

### Requirement Origin & Approval Invariants (`src/types/rir.ts`)
- `explicit_client_requirement` (quoted from `originalRequestText` with UTF-16 `sourceStartOffset`/`sourceEndOffset`) is strictly separated from `ai_inferred_assumption`, `human_added_requirement`, and `clarification_derived_requirement`.
- `status === "confirmed"` **never** sets `approvalStatus = "approved"`. Approval is exclusively controlled by human actions.
- Manual edits to structured requirements immediately mark `isVerificationStale = true` until deterministic reverification runs (`/api/verify`).

---

## 3. Reusable `ExplanationDrawer` UI (`src/components/explainability/ExplanationDrawer.tsx`)

Available across Requirements, Verification, Dependency Graph, Behavioural Models, and Risk Center via **"Why was this flagged?"** / **"View Explanation"** actions (`openFindingExplanation`, `openRiskExplanation`, `openRequirementExplanation`, `openContradictionExplanation`):
- Displays `findingId`, `origin` badge, `severity`, `verificationStatus`, and `affectedRequirementIds`.
- Shows **Original Source Evidence** with exact quote, UTF-16 `[start, end]` offsets, and exact-match status.
- Displays **Detection Methodology**, **Triggered Rule IDs**, paraphrased **Engineering References**, and **Structured Machine Evidence** (constraint intervals, cycle paths, FSM `CounterexampleStep[]` traces, or rule evaluation details).
- Renders **Suggested Resolution**, **Clarification Question**, and explicit **Limitations** (e.g., textual match != semantic truth; security rule checks specification != code scan; bounded FSM != unbounded formal proof).
- For Risks, renders the exact **Likelihood Rationale**, **Impact Rationale**, integer **Formula** (`likelihood × impact = score`), and risk limitations.
