# BriefReady Algorithms & Verification Engine (`docs/ALGORITHMS.md`)

All core compiler, verification, risk, resolution, lifecycle, and brief-formatting algorithms live in `src/core/` and `src/knowledge/`. By architectural rule (`AGENTS.md`), they are **pure TypeScript modules** with zero React/DOM imports and zero Node-only built-ins (`fs`, `path`, `node:crypto`, `process.env`).

---

## 1. Requirement Compiler (`src/core/compiler/`)

1. **Sentence & Clause Segmentation (`segmenter.ts` — `segmentText`):**
   - Normalizes line endings (`\r\n` → `\n`) and splits sentences on `.`, `!`, `?` followed by whitespace or end-of-line while protecting common abbreviations (`e.g.`, `i.e.`, `etc.`, `vs.`, `dr.`, etc.), decimal numbers (`99.9`), and ordered list prefixes (`1.`).
   - Splits substantive semicolon-separated clauses (`>= 3` words per side), strips bullet markers, and deduplicates case-insensitively while preserving original order.
2. **UTF-16 Source Offset Alignment (`offsetMatcher.ts` — `locateSourceQuote`):**
   - Resolves `sourceQuote` to exact `[sourceStartOffset, sourceEndOffset]` UTF-16 code unit indices in `originalRequestText` using a 4-tier cascade:
     1. Exact substring match from `cursorHint` (then from `0`).
     2. Trimmed substring match.
     3. Whitespace-normalized exact-case regex alignment.
     4. Case-insensitive whitespace-normalized alignment for quotes `>= 12` characters.
   - Guarantees that whenever `start !== null && end !== null`, `originalRequestText.slice(start, end) === matchedQuote`.
3. **Deterministic Classification & Constraint Extraction (`classifier.ts`):**
   - `scanVagueTerms`: Detects canonical subjective terms (`fast`, `secure`, `user-friendly`, `scalable`, `modern`, `efficient`, `real-time`, `easy to use`, `high performance`, `reliable`, `intuitive`, `flexible`) and constructs `AmbiguityDetails` explaining why wording is insufficient and what measurable data is missing.
   - `extractConstraints`: Parses numeric/deadline bounds (`<=`, `>=`, `<`, `>`, `==`, `"at most"`, `"at least"`, `"under"`, `"within"`, etc.), authentication policies (`guest_checkout` allowed/prohibited, `checkout_auth` required, `system_auth`), execution mode (`synchronous` vs `asynchronous`), and data retention vs immediate deletion.
   - `extractRequirementLabelAndDependencies`: Resolves `"Requirement A/B/C"` labels and explicit `FR-###` / `NFR-###` / `MD-###` dependency references.
   - `inferDomainAndCapabilities`: Keyword-weighted classification across the 6 supported domains + `unsupported` hardware/non-software guard.
4. **RIR Compiler (`rirCompiler.ts` — `compileToRIR`):**
   - Normalizes either single-call `LLMExtractionResult` candidates or deterministic `segmentText` clauses into a Zod-validated `RIRDocument` (`rirVersion: "1.0.0"`).
   - Assigns sequential `FR-###`, `NFR-###`, and `MD-###` IDs, maps dependency tempIds/labels, derives deliverables/stakeholders, and constructs an initial `fsmCandidate` when checkout or appointment/booking workflows are detected.

---

## 2. Deterministic Verification Engine (`src/core/verification/`)

Orchestrated by `runFullVerification(rir, aiSemanticCandidates, extraAiSuggestions)` in `runVerification.ts`, which deduplicates findings and assigns sequential `FND-001`..`FND-NNN` IDs.

### A. Source Evidence Verification (`evidenceVerifier.ts` — `verifyEvidence`)
- Inspects every `RequirementItem` against `rir.originalRequestText`:
  - `exact_match`: `originalRequestText.slice(claimedStart, claimedEnd) === quote`.
  - `substring_realigned`: Quote exists in `originalRequestText`, but offsets were missing or misaligned.
  - `missing_evidence`: No quote attached; flags `FND-EV-*` (`unsupported_evidence`) **only** if `origin === "explicit_client_requirement"` and `status !== "missing"`.
  - `unsupported_quotation`: Quote does not appear in `originalRequestText` → flags `unsupported_evidence` (`verified_textual`).
- **Explicit Limitation:** `methodologyNote` clarifies that textual matching verifies provenance only and **does not establish semantic correctness**.

### B. Deterministic Contradiction Detection (`contradictionDetector.ts` — `detectDeterministicContradictions`)
Runs pairwise comparison over normalized `StructuredConstraint[]` across all requirements (`CP-001`..`CP-010`):
1. **Numeric & Deadline Interval Intersection (`toBaseNumeric`, `areNumericConstraintsIncompatible`):**
   - Normalizes subjects (e.g., `api_latency`, `response_time`, `api_reporting_response_time` → `api_response_time`) and converts compatible units to base units (`ms`/`s`/`min`/`hours`/`days` → `ms`; `kb`/`mb`/`gb` → `bytes`; `%`/`percent` → `%`).
   - Computes intersected intervals `[maxLower, minUpper]` with inclusive/exclusive boundary checks; flags `CP-001` / `CP-005` when `lower.val > upper.val` or strict inequality empties a point boundary (e.g., `<= 200ms` vs `>= 500ms` in Scenario C).
2. **Checkout Authentication Conflict (`CP-003`):** Flags `guest_checkout` (`allowed`/`required`) paired with `checkout_auth` (`required`) (Scenario A).
3. **Action Policy / Authorization / Retention Conflict (`CP-002`, `CP-003`, `CP-007`):** Flags same-subject `allowed`/`required` vs `prohibited`.
4. **Behavioural / Scope Value Conflict (`CP-008`, `CP-010`):** Flags `required` constraints on the same subject demanding distinct values (e.g., `synchronous` vs `asynchronous`).
5. **Separation from AI Candidates:** LLM `semanticContradictionCandidates` are kept in `contradictions.aiSemanticCandidates` (`verificationStatus: "ai_candidate_unverified"`), deduplicated against deterministic pairs.

### C. Requirement Dependency Graph (`dependencyGraph.ts` — `analyzeDependencyGraph`)
- Builds directed adjacency lists (`A -> B` means `A` depends on `B`) and reverse adjacency lists.
- **3-Color DFS Cycle Detection (`0 = unvisited`, `1 = visiting`, `2 = visited`):** Detects back-edges, canonicalizes cycle rotations (starting from lexicographically smallest node ID), marks cyclic nodes/edges, and emits `FND-DEP-*` (`dependency_cycle`, e.g., `FR-001 -> FR-002 -> FR-003 -> FR-001` in Scenario D).
- **Missing Target Detection:** Flags declared dependencies pointing to non-existent requirement IDs (`missing_dependency`).
- **Topological Sort:** Produces a prerequisite-first `topologicalOrder` when `cycles.length === 0`, or `null` when cyclic.
- **Reverse Transitive Impact Map:** BFS over `reverseAdj` computes `impactMap[id]` (all requirements transitively affected if `id` changes).

### D. Bounded FSM Behavioural Verification (`fsmVerifier.ts` — `verifyFSMBehaviour`)
- Explores `rir.fsmCandidate` via bounded Breadth-First Search with defaults `DEFAULT_MAX_STATES = 200` and `DEFAULT_MAX_DEPTH = 25`.
- Tracks `(state, authenticated)` exploration nodes:
  - Returns **`unsupported`** immediately if no candidate model or transitions exist.
  - Returns **`inconclusive`** if `initialState` is invalid/missing or `goalStates` is empty, or if exploration hits `maxStates` / `maxDepth` (`truncated = true`) before exhausting reachable states.
  - Detects four failure modes with reproducible `CounterexampleStep[]` traces (`verified_failure`):
    1. `blocked_workflow` (state enters a forbidden constraint condition, e.g., `Order blocked` in Scenario A).
    2. `incompatible_precondition` (transition requires an auth guard while session is unauthenticated/guest).
    3. `dead_end_state` (non-goal state with zero enabled outgoing transitions).
    4. `unreachable_goal` (BFS exhausts finite state space without reaching any goal state).
  - Returns **`verified_pass`** only when all goal states are reachable within bounds with zero failures and no truncation.

### E. Hypothetical Interpretation Simulator (`simulator.ts` — `simulateInterpretations`)
- Scans up to `12` ambiguous requirements/terms and generates bounded alternative interpretation options (e.g., for `fast`, `secure`, `scalable`, `reliable`, plus generic conservative vs strict templates).
- Strictly flagged with literal `isHypothetical: true`.

---

## 3. 9-Step Closed-Loop Resolution (`src/core/resolution/closedLoop.ts`)

`runClosedLoopResolution(project, decisions)` enforces human sovereignty and executes 9 tracked steps (`ClosedLoopStepTrace`):
- **Pre-Condition Guard:** Rejects any non-rejected decision targeting a requirement with `approvalStatus === "approved"` unless `approvalOverrideConfirmed === true` (`ClosedLoopApprovalError` → HTTP `409 APPROVAL_OVERRIDE_REQUIRED`).
1. `update_rir`: Applies accepted/edited patches (`update_requirement`, `resolve_contradiction`, `add_requirement`, `mark_not_applicable`), increments requirement `version`, and preserves `originalRequestText` and source provenance.
2. `rerun_rules`: Re-evaluates all 20 quality rules and 15 security rules.
3. `recalculate_domain_coverage`: Recomputes tri-state domain coverage.
4. `rerun_constraint_and_dependency_checks`: Re-runs contradiction detection and 3-color DFS dependency checks.
5. `rerun_supported_fsm_checks`: Re-runs bounded FSM checks (marked `"skipped"` when `fsm.status === "unsupported"`).
6. `recalculate_risk_and_readiness`: Recomputes 14-category risks (preserving human `resolutionStatus` by `riskKey`) and heuristic readiness score.
7. `update_explanations`: Replaces findings with updated `ExplainabilityPayload[]` and clears `isVerificationStale`.
8. `update_brief`: Regenerates `GeneratedBrief` preserving `customNotes`.
9. `preserve_evidence_and_history`: Appends a new `RevisionSnapshot` and `ResolutionHistoryEntry` with the 9-step trace.

---

## 4. Project Lifecycle & Brief Formatting (`src/core/lifecycle/`, `src/core/brief/`)

- **Revision Snapshots & Diffing (`versioning.ts`):** `createRevisionSnapshot` captures deep-cloned RIR + readiness/risk metrics; `diffRevisions` computes `added`, `removed`, and field-level `modified` diffs across 21 comparable `RequirementItem` fields.
- **Scope Impact Analysis (`impactAnalysis.ts`):** `analyzeScopeImpact` computes direct dependents, transitive dependents (via `impactMap`), impacted deliverables, impacted business objectives, and estimated readiness delta.
- **What-If Simulator (`whatIf.ts`):** `runWhatIfSimulation` clones the RIR and runs full verification, risk, and readiness scoring side-effect-free for 6 mutation types (`resolve_ambiguity`, `resolve_contradiction`, `approve_requirement`, `approve_all`, `drop_requirement`, `add_requirement`).
- **Brief Generator (`briefGenerator.ts`):** Compiles `GeneratedBrief` (including rule-derived missing decisions `MD-DR-*`) and formats clean Markdown (`formatBriefMarkdown`) and plain text (`formatBriefPlainText`).
