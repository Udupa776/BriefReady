# BriefReady Testing & Quality Assurance Guide (`docs/TESTING.md`)

BriefReady enforces multi-layer automated verification covering TypeScript strictness, ESLint, knowledge-base integrity, deterministic core algorithms, LLM provider fallback, API contracts & security guards, React Testing Library (RTL) UI components, R12 benchmarking, Playwright end-to-end flows, and production Next.js builds.

---

## 1. Canonical Verification Commands

| Check | Command | Tooling / Config |
| :--- | :--- | :--- |
| TypeScript Strict Check | `npm run typecheck` | `tsc --noEmit` (`strict: true`, `noUncheckedIndexedAccess: true` in `tsconfig.json`) |
| ESLint | `npm run lint` | `next lint` (`eslint.config.mjs`) |
| Unit, Rule, Risk, LLM, Integration, UI & Benchmark Vitest | `npm test` | `vitest run` (`vitest.config.ts`, `jsdom` environment) |
| Benchmark CLI | `npm run benchmark -- --mode=deterministic` | `tsx tests/benchmark/run-benchmark.ts` (supports `--mode=comparative` when LLM keys exist) |
| End-to-End Browser Tests | `npm run test:e2e` | `playwright test` (`playwright.config.ts`, Chromium) |
| Production Build | `npm run build` | `next build` (`typescript: { ignoreBuildErrors: false }`) |

---

## 2. Vitest Test Suite Inventory (`13` Files, `88` Tests — All Passing)

Executed via `npm test` (`vitest run`):

| Test File | Tests | Scope Verified |
| :--- | :---: | :--- |
| `tests/knowledge/knowledgeBase.test.ts` | 6 | `PUBLIC_REFERENCES` non-fabricated citation guard, 6 `DOMAIN_TEMPLATES`, 40 `DOMAIN_RULES`, 20 `QUALITY_RULES`, 15 `SECURITY_RULES` (requirement-level limitation guard), 15 `RISK_RULES` covering all 14 `RiskCategory` values, 10 `CONTRADICTION_PATTERNS`. |
| `tests/rules/qualityAndSecurityRules.test.ts` | 4 | Ambiguous terms & missing acceptance criteria (`QR-*`), conditional security rules (`SR-*`) for `file_upload` / `online_payment` / `phi_handling`, and false-positive avoidance on clean specs & `"unsupported"` domains. |
| `tests/rules/retrieverAndCoverage.test.ts` | 7 | Tri-state rule applicability (`applicable`, `not_applicable`, `unknown_applicability`), capability-slug alias normalization regressions (`src/knowledge/capabilities.ts`), digital-only shipping exclusion, `"unsupported"` domain zero-false-positive behavior, and `analyzeCoverage` bucket partitioning (separating `ai_suggestion` from verified findings). |
| `tests/unit/compiler.test.ts` | 10 | Clause segmentation (`segmentText`) preserving decimals/abbreviations, UTF-16 offset matching (`locateSourceQuote`), vague term scanning, numeric/auth constraint parsing, `compileToRIR` origin separation, and `approvalStatus === "unreviewed"` default invariant. |
| `tests/unit/verification.test.ts` | 14 | `verifyEvidence` exact vs realigned vs unsupported quotes, `detectDeterministicContradictions` (Scenarios A & C + cross-unit conversion), `analyzeDependencyGraph` (Scenario D 3-color DFS cycle detection, missing target, topo sort, reverse `impactMap`), `verifyFSMBehaviour` (reproducible counterexample, `verified_pass`, `inconclusive`, `unsupported`), capability-slug normalization regressions, and `simulateInterpretations` (`isHypothetical: true`). |
| `tests/unit/closedLoopLifecycleBrief.test.ts` | 5 | `ClosedLoopApprovalError` guard on human-approved requirements, 9-step `runClosedLoopResolution` preserving `originalRequestText`, `createRevisionSnapshot` & `diffRevisions`, `analyzeScopeImpact`, `runWhatIfSimulation`, and `formatBriefMarkdown` / `formatBriefPlainText`. |
| `tests/unit/challengerRegression.test.ts` | 12 | Boundary, stress, and differential regression probes: empty/whitespace/malformed JSON handling, `49,999`-char acceptance & `50,001`-char `413 PAYLOAD_TOO_LARGE` + non-ReDoS redactor stress, UTF-16 surrogate/emoji/CRLF offsets, contradiction/cycle/FSM invariance, and rate-limit/pipeline edge cases. |
| `tests/risk/riskReadiness.test.ts` | 4 | `assessRisks` (`likelihood × impact` math, `riskKey` human resolution preservation across reverification), `summarizeRisks`, and `calculateReadiness` weighted dimensions + hard caps (`<= 45` critical contradictions, `<= 60` dependency cycles). |
| `tests/llm/providers.test.ts` | 7 | Recursive `GROQ_*_JSON_SCHEMA` strictness (`additionalProperties: false`), delimiter injection neutralization (`buildAnalyzeUserPrompt`), mocked Groq/Gemini HTTP adapters, Groq → Gemini → Deterministic fallback on 429/5xx/timeout/invalid JSON, consent-declined deterministic routing, and `DeterministicProvider` Scenario A/C/D handling. |
| `tests/integration/apiRoutes.test.ts` | 6 | `/api/health` secret safety, `/api/analyze` validation (`""`, whitespace, `>50k` `413 PAYLOAD_TOO_LARGE`, malformed JSON, Scenarios A/C/D, capability-slug normalization regressions), `/api/verify`, `/api/risks`, `/api/brief`, `/api/resolve` (`409 APPROVAL_OVERRIDE_REQUIRED` + 9-step closed-loop Scenario E), and `/api/projects` consent & `501 STORAGE_UNAVAILABLE` checks. |
| `tests/integration/securityAndPersistence.test.ts` | 5 | `redactSensitiveText` (email, phone, API tokens, SSNs), sliding-window `checkRateLimit` (`20 req/min`), `ProjectRepository` `owner_session_hash` isolation with mocked Supabase client, `400 CONSENT_REQUIRED`, and `localStore` CRUD/session ID helpers. |
| `tests/ui/components.test.tsx` | 5 | RTL (`jsdom`) tests for `NewAnalysisView` (Scenarios A–F loader, consent/redaction toggles, empty/50k guards, XSS-safe prompt-injection rendering), `RequirementsView` (split `<mark>` highlight, explicit `Approve`, inline edit, `"Why was this flagged?"`), `AppShell` stale verification banner + `Reverify Now`, `ExplanationDrawer`, and `FinalBriefView` (deliverable toggle, clipboard copy, `.md`/`.txt` download, `window.print()`). |
| `tests/benchmark/benchmark.test.ts` | 3 | Validates all 20 benchmark cases (`BM-01`..`BM-20`) across 10 categories, verifies `runBenchmarkSuite("deterministic")` achieves 100% repeatability/recall/domain accuracy/evidence coverage/counterexample validity and 0% forbidden false positives without fabricating Approach A outputs. |

---

## 3. Playwright E2E Suite (`tests/e2e/briefready.spec.ts` — `8` Tests, Chromium)

Executed via `npm run test:e2e` against the Next.js server (`http://127.0.0.1:3000`, persisted status in `test-results/.last-run.json: "passed"`):

1. **Zero-Auth Public Entry & Edge Cases:**
   - Confirms `"Public Round 2 Access • No Sign-In Required"` renders immediately without login.
   - Verifies empty `""` and whitespace `"   \n\t   "` inputs are rejected gracefully with validation messaging.
   - Verifies `> 50,000` character input (`50,005` chars) disables submission and displays the limit error.
   - Submits a prompt-injection + `<script>` XSS payload and verifies zero `alert()` dialogs or script execution (`window.__e2eXss === undefined`).
   - Intercepts `/api/analyze` with a 400ms delay to verify duplicate-submission locking (`Compiling & Verifying` disabled button, `analyzeRequestCount === 1`).
2. **Scenario A (`scenario_a`):** E-commerce guest-checkout vs mandatory-login deterministic contradiction, Explanation Drawer inspection (`Origin:`, `Close drawer`), and Behavioural Models `OrderBlocked` FSM counterexample.
3. **Scenario B (`scenario_b`):** Healthcare domain & `phi_handling` detection plus missing `DR-HC-*` domain decisions in Coverage tab.
4. **Scenario C (`scenario_c`):** Numeric conflict (`<= 200ms` vs `>= 500ms`) and Explanation Drawer `CP-001` verification.
5. **Scenario D (`scenario_d`):** Circular dependency cycle (`1 Cycle(s)`), blocked topological sort alert, and interactive `@xyflow/react` `.react-flow__node` rendering.
6. **Scenario E (`scenario_e`):** Inline requirement edit → stale verification banner → `Reverify Now` → Clarification Center sample answer → `Draft Update` → `Apply & Run 9-Step Re-Evaluation` → preserved history & 9-step trace → Final Brief `.md` and `.txt` export downloads.
7. **Scenario F (`scenario_f`):** Loads Scenario F, mocks HTTP `503` on `/api/analyze` to verify error handling preserves the pasted raw text verbatim, then runs cleanly in `Limited Deterministic Mode` (`education` domain).
8. **Mobile Viewport (`375x812`):** Verifies responsive drawer navigation (`Open navigation menu` → `Mobile Navigation` dialog → `Project History`) with zero horizontal overflow (`scrollWidth <= 377`).

---

## 4. Latest Verified Gate Status

| Gate Step | Outcome | Notes |
| :--- | :---: | :--- |
| `npm run typecheck` | **PASSED** | 0 TypeScript errors |
| `npm run lint` | **PASSED** | 0 ESLint warnings or errors |
| `npm test` | **PASSED** | 13 files, 88/88 tests passing |
| `npm run benchmark -- --mode=deterministic` | **PASSED** | 20/20 cases executed (`Approach A: SKIPPED_NO_API_KEYS`) |
| `npm run test:e2e` | **PASSED** | 8/8 Playwright tests passing (`test-results/.last-run.json`) |
| `npm run build` | **PASSED** | Production `.next` bundle built with `ignoreBuildErrors: false` |
