# BriefReady R12 Benchmark & Comparative Evaluation (`docs/BENCHMARK.md`)

BriefReady includes a curated **20-case benchmark dataset** (`tests/benchmark/cases.ts`) and comparative evaluator (`tests/benchmark/evaluator.ts`, CLI `tests/benchmark/run-benchmark.ts`) designed to compare:
- **Approach A:** Selected LLM with a single comprehensive prompt only (no rule engine, no deterministic verification).
- **Approach B:** BriefReady hybrid architecture (extraction + centralized RIR + 100-rule knowledge base + deterministic contradiction/graph/FSM verification + heuristic risk/readiness scoring).

---

## 1. Benchmark Dataset (`tests/benchmark/cases.ts`)

20 manually reviewed cases (`BM-01`..`BM-20`) spanning **10 evaluation categories**:

| Category | Case IDs | What Is Tested |
| :--- | :--- | :--- |
| `ambiguous_requirements` | `BM-01`, `BM-02` | Vague qualifiers (`fast`, `scalable`, `real-time`, `user-friendly`, `intuitive`) & missing booking policies (Scenario E baseline) |
| `missing_decisions` | `BM-03`, `BM-04` | Healthcare scheduling/PHI gaps (Scenario B) and E-commerce physical shipping/refund gaps |
| `contradictions` | `BM-05`, `BM-06` | Guest checkout vs mandatory login (Scenario A) and immediate deletion vs 7-year retention |
| `security_gaps` | `BM-07`, `BM-08` | Education minor-guardian/file-upload portal (Scenario F) and banking transfers without MFA/RBAC |
| `numeric_conflicts` | `BM-09`, `BM-10` | `<= 200ms` vs `>= 500ms` (Scenario C) and cross-unit `< 1s` vs `>= 1500ms` |
| `circular_dependencies` | `BM-11`, `BM-12` | 3-node cycle `A -> B -> C -> A` (Scenario D) and 2-node mutual deadlock `A <-> B` |
| `behavioural_failures` | `BM-13`, `BM-14` | Blocked guest checkout paths yielding reproducible FSM counterexamples |
| `well_defined_requirements` | `BM-15`, `BM-16`, `BM-17` | Clean portals + digital-only e-commerce exclusion check (zero contradictions, cycles, or ambiguities) |
| `unsupported_domains` | `BM-18`, `BM-19` | Avionics flight controller & industrial PLC/PCB requests (`unsupported` domain, zero domain false positives) |
| `multi_defect_combined` | `BM-20` | Combined guest-checkout conflict + numeric conflict + 3-node cycle + FSM block + ambiguity + domain gaps |

---

## 2. Evaluation Methodology (`tests/benchmark/evaluator.ts`)

- **Ground Truth:** Manually authored expected findings, domains, cycle counts, contradiction counts, behavioural failure flags, and `forbiddenClassifications` per case (LLM outputs are **never** used as ground truth).
- **Recall:** Required expected findings matched by classification and minimum multiplicity (`matchedExpectedCount / totalRequiredExpectedCount`).
- **Precision:** Predicted findings matching a case's `expectedFindings` classifications (`precisionCountTP / precisionCountTotal`).
- **False-Positive Rate (Forbidden Checks):** Share of cases with `forbiddenClassifications` that erroneously triggered any forbidden defect class.
- **Unsupported Finding Rate:** Share of findings lacking verified source evidence (`ai_candidate_unverified` or `unsupported_evidence` or unmatched `sourceEvidence`).
- **Evidence Coverage:** Share of `explicit_client_requirement` items with `exact_match` or `substring_realigned` provenance.
- **Repeatability:** Exact fingerprint agreement across repeated executions (`domain`, `requirements.length`, `findings`, `cycles`, `contradictions`, `fsmStatus`, `readiness`, `riskCount`).
- **Counterexample Validity:** Percentage of expected behavioural-failure cases producing a structurally contiguous FSM counterexample trace.

---

## 3. Executed Benchmark Results (`npm run benchmark -- --mode=deterministic`)

> **Environment Honesty Note:** In the build/test environment, `GROQ_API_KEY` and `GEMINI_API_KEY` are **unset**. Consequently, live **Approach A** (prompt-only LLM) execution was **not run** (`SKIPPED_NO_API_KEYS`) and **no LLM benchmark numbers have been fabricated**. Only the executed deterministic run (`2026-12-20T07:15:02.790Z`, `20/20` cases) is reported below.

| Metric | Approach B (`deterministic`, 20/20 cases) | Approach A (Prompt-Only LLM) |
| :--- | :---: | :---: |
| **Status** | `EXECUTED` | `SKIPPED_NO_API_KEYS` |
| **Precision** | `22.46%` *(see note below)* | `SKIPPED_NO_API_KEYS` |
| **Recall** | `100.00%` | `SKIPPED_NO_API_KEYS` |
| **F1-Score** | `36.69%` | `SKIPPED_NO_API_KEYS` |
| **False-Positive Rate (Forbidden Checks)** | `0.00%` | `SKIPPED_NO_API_KEYS` |
| **Unsupported Finding Rate** | `0.00%` | `SKIPPED_NO_API_KEYS` |
| **Evidence Coverage** | `100.00%` | `SKIPPED_NO_API_KEYS` |
| **Repeatability** | `100.00%` | `SKIPPED_NO_API_KEYS` |
| **Counterexample Validity** | `100.00%` | `SKIPPED_NO_API_KEYS` |
| **Domain Accuracy** | `100.00%` (`20/20`) | `SKIPPED_NO_API_KEYS` |
| **Mean Latency** | `15.6 ms` | `SKIPPED_NO_API_KEYS` |
| **P95 Latency** | `19 ms` | `SKIPPED_NO_API_KEYS` |
| **API Requests (Total / Per Case)** | `0 / 0` | `SKIPPED_NO_API_KEYS` |

### Why Precision Is `22.46%` While Forbidden False-Positive Rate Is `0.00%`
`BM-01` through `BM-20` are concise 2–4 sentence specifications annotated primarily with their headline defect(s) (e.g., `BM-09` annotates the numeric `contradiction`, `BM-11` annotates `dependency_cycle`). Because BriefReady runs all **20 global quality rules (`QR-*`)** and **15 conditional security rules (`SR-*`)** on every prompt, short unannotated requests that omit failure handling (`QR-010`), acceptance criteria (`QR-006`), rate limiting (`SR-008`), or session timeouts (`SR-005`) legitimately trigger additional valid `quality_defect` and `security_gap` findings. Under strict classification-set matching against only `bmCase.expectedFindings`, those unannotated secondary findings count against `Precision` (`22.46%`), while **0** forbidden defect classes were triggered (`0.00%` False-Positive Rate across all clean/negative checks, including `BM-15`..`BM-19`).

---

## 4. Per-Case Summary (Approach B — Executed Deterministic Run)

| Case ID | Category | Domain Match | Recall (Matched/Req) | Forbidden Triggered | Cycles | Contradictions | Counterexample | Readiness | Latency (ms) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `BM-01` | `ambiguous_requirements` | PASS | `1/1` | `0` | PASS | PASS | N/A | 42 | 97 |
| `BM-02` | `ambiguous_requirements` | PASS | `2/2` | `0` | PASS | PASS | N/A | 39 | 8 |
| `BM-03` | `missing_decisions` | PASS | `2/2` | `0` | PASS | PASS | N/A | 40 | 7 |
| `BM-04` | `missing_decisions` | PASS | `3/3` | `0` | PASS | PASS | N/A | 43 | 5 |
| `BM-05` | `contradictions` | PASS | `2/2` | `0` | PASS | PASS | VALID | 41 | 9 |
| `BM-06` | `contradictions` | PASS | `1/1` | `0` | PASS | PASS | N/A | 40 | 4 |
| `BM-07` | `security_gaps` | PASS | `2/2` | `0` | PASS | PASS | N/A | 40 | 4 |
| `BM-08` | `security_gaps` | PASS | `2/2` | `0` | PASS | PASS | N/A | 43 | 1 |
| `BM-09` | `numeric_conflicts` | PASS | `1/1` | `0` | PASS | PASS | N/A | 45 | 6 |
| `BM-10` | `numeric_conflicts` | PASS | `1/1` | `0` | PASS | PASS | N/A | 44 | 4 |
| `BM-11` | `circular_dependencies` | PASS | `1/1` | `0` | PASS | PASS | N/A | 37 | 8 |
| `BM-12` | `circular_dependencies` | PASS | `1/1` | `0` | PASS | PASS | N/A | 37 | 5 |
| `BM-13` | `behavioural_failures` | PASS | `2/2` | `0` | PASS | PASS | VALID | 45 | 4 |
| `BM-14` | `behavioural_failures` | PASS | `2/2` | `0` | PASS | PASS | VALID | 45 | 5 |
| `BM-15` | `well_defined_requirements` | PASS | `0/0` | `0` | PASS | PASS | N/A | 63 | 9 |
| `BM-16` | `well_defined_requirements` | PASS | `0/0` | `0` | PASS | PASS | N/A | 61 | 2 |
| `BM-17` | `well_defined_requirements` | PASS | `0/0` | `0` | PASS | PASS | N/A | 66 | 2 |
| `BM-18` | `unsupported_domains` | PASS | `0/0` | `0` | PASS | PASS | N/A | 71 | 2 |
| `BM-19` | `unsupported_domains` | PASS | `0/0` | `0` | PASS | PASS | N/A | 71 | 1 |
| `BM-20` | `multi_defect_combined` | PASS | `6/6` | `0` | PASS | PASS | VALID | 28 | 7 |

---

## 5. Running Live Comparative Evaluation (When Keys Are Available)

Once `GROQ_API_KEY` or `GEMINI_API_KEY` is configured in `.env.local` or the shell environment, run:

```bash
npm run benchmark -- --mode=comparative
```

The runner executes 20 single-prompt Approach A calls (`1` request/case) alongside Approach B hybrid runs and reports side-by-side metrics while gracefully handling API rate limits (`429`) or provider errors without fabricating results.
