# BriefReady Risk & Readiness Methodology (`docs/RISK_METHODOLOGY.md`)

BriefReady computes risks and project readiness **deterministically** in `src/core/risk/riskEngine.ts` and `src/core/risk/readinessScorer.ts` using `RISK_RULES` (`RK-001`..`RK-015`). LLMs never assign arbitrary risk scores or readiness percentages.

All scores are explicitly flagged as **heuristic engineering assessments** (`isHeuristicAssessment: true`), not formal certifications or statistical predictions.

---

## 1. 14 Risk Categories (`src/types/risk.ts`)

1. `requirement_ambiguity` (`RK-001`)
2. `missing_requirement` (`RK-002`)
3. `contradiction` (`RK-003`)
4. `dependency` (`RK-004`, `RK-015`)
5. `technical_feasibility` (`RK-005`)
6. `security` (`RK-006`)
7. `privacy` (`RK-007`)
8. `performance` (`RK-008`)
9. `scope` (`RK-009`)
10. `stakeholder_alignment` (`RK-010`)
11. `behavioural_failure` (`RK-011`)
12. `rework` (`RK-012`)
13. `integration` (`RK-013`)
14. `compliance_uncertainty` (`RK-014`)

---

## 2. Heuristic Risk Scoring (`src/core/risk/riskEngine.ts`)

Informed by paraphrased ISO 31000 likelihood-impact risk principles:

$$\text{score} = \text{likelihood} \times \text{impact}, \quad \text{likelihood} \in \{1..5\}, \; \text{impact} \in \{1..5\}, \; \text{score} \in [1, 25]$$

### Severity Mapping (`scoreToSeverity`)
| Score Range | Severity |
| :---: | :--- |
| `20 – 25` | `critical` |
| `12 – 19` | `high` |
| `6 – 11` | `medium` |
| `1 – 5` | `low` |

### Trigger & Escalation Transparency
Each `RiskItem` records a `scoringExplanation` containing:
- `likelihoodRationale` (e.g., number of ambiguity findings, deterministic contradictions, DFS cycles, or unreviewed requirement ratio)
- `impactRationale` (e.g., whether critical/high priority requirements, PHI/financial domains, or blocked goal states are affected)
- `formula` (exact integer multiplication string)
- `triggeredRuleIds` (e.g., `RK-003` + contributing finding rule IDs)
- `limitations` (explicit scope boundary, e.g., heuristic assessment does not replace legal DPIA or runtime penetration testing)

### Stable Human State Preservation (`riskKey`)
Each risk computes a deterministic `riskKey = "${category}::${sortedAffected.join(",")}::${triggerSlug}"`. When reverification or closed-loop resolution runs, human edits to `resolutionStatus` (`open`, `mitigated`, `accepted`, `resolved`) and `mitigationRecommendation` are preserved across matching `riskKey` entries.

---

## 3. Weighted Project Readiness Formula (`src/core/risk/readinessScorer.ts`)

`calculateReadiness(rir, verification, risks)` produces a `0–100` score across 6 weighted dimensions:

| Dimension | Weight | Deterministic Calculation |
| :--- | :---: | :--- |
| `completenessScore` | **25%** | `(domainCoverageRatio * 0.7 + nonMissingRatio * 0.3) * 100` (where `domainCoverageRatio = 1` if `applicableCount === 0` and `totalReqs > 0`) |
| `ambiguityContradictionResolutionScore` | **25%** | `100 - (ambiguousReqs / totalReqs) * 45 - activeDetContradictions * 35 - conflictingReqs * 15 - activeAiContradictions * 10` |
| `acceptanceCriteriaCoverageScore` | **15%** | `(withAcceptanceCriteria / nonMissingReqs.length) * 100` |
| `dependencyHealthScore` | **10%** | `100 - cycleCount * 55 - missingDepCount * 20` |
| `criticalRiskResolutionScore` | **15%** | `100 - openCriticalRisks * 35 - openHighRisks * 15 - openMediumRisks * 5` |
| `humanReviewScore` | **10%** | `(approvedCount / totalReqs) * 100` (counts only explicit `approvalStatus === "approved"`) |

All component scores and `rawWeightedScore` are clamped to `[0, 100]` and rounded to integers.

### Hard Readiness Caps
To prevent misleadingly high readiness when blocking engineering defects remain open:
1. **Unresolved Critical Deterministic Contradictions (`> 0`):**
   - `totalScore = Math.min(rawWeightedScore, 45)`
   - `capApplied = { cappedAt: 45, reason: "..." }`
2. **Unresolved Circular Dependency Cycles (`> 0`, when no critical contradiction cap applies):**
   - `totalScore = Math.min(rawWeightedScore, 60)`
   - `capApplied = { cappedAt: 60, reason: "..." }`

### Readiness Status Thresholds
- `not_ready`: `totalScore < 50`
- `needs_clarification`: `50 <= totalScore < 75` OR `capApplied !== null`
- `ready_for_build`: `totalScore >= 75` AND `capApplied === null`
