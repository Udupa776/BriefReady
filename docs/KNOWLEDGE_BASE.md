# BriefReady Engineering Knowledge Base (`docs/KNOWLEDGE_BASE.md`)

BriefReady's deterministic knowledge base (`src/knowledge/`) grounds requirement analysis in explicit, versioned engineering rules rather than opaque LLM heuristics.

---

## 1. Reference Integrity & Attribution (`src/knowledge/references.ts`)

All `PUBLIC_REFERENCES` entries contain **paraphrased public engineering principles**—never fabricated clause numbers and never claiming formal certification or regulatory compliance:
- **ISO/IEC/IEEE 29148 (Paraphrased Principles):** Unambiguity (`ISO_29148_UNAMBIGUOUS`), verifiability & measurability (`ISO_29148_VERIFIABLE`), completeness & consistency (`ISO_29148_COMPLETE_CONSISTENT`), traceability & explicit origin (`ISO_29148_TRACEABLE`), and singular/bounded statements (`ISO_29148_SINGULAR_BOUNDED`).
- **NASA Systems Engineering / Requirements Validation Principles:** Boundary, failure & interface completeness (`NASA_SE_VALIDATION_COMPLETENESS`), operational testability & quantification (`NASA_SE_TESTABILITY_CLARITY`), and dependency/assumption consistency (`NASA_SE_DEPENDENCY_CONSISTENCY`).
- **OWASP ASVS (Paraphrased Security Requirement Categories):** Authentication (`OWASP_ASVS_AUTHENTICATION`), access control (`OWASP_ASVS_ACCESS_CONTROL`), session management (`OWASP_ASVS_SESSION_MANAGEMENT`), input validation & uploads (`OWASP_ASVS_VALIDATION_UPLOADS`), sensitive data & privacy (`OWASP_ASVS_DATA_PRIVACY`), API abuse/logging/secrets (`OWASP_ASVS_API_LOGGING`), and payment tokenization boundary (`OWASP_ASVS_PAYMENT_BOUNDARY`).
- **ISO 31000 Risk Management (Paraphrased Principle):** Likelihood-impact heuristic risk identification (`ISO_31000_RISK_ASSESSMENT`).
- **Software Requirement Engineering Domain Models (Paraphrased):** Conditional domain decision coverage (`DOMAIN_ENGINEERING_PRACTICE`).

---

## 2. Rule & Template Inventory (6 Domain Templates, 100 Rules & Patterns)

| Component | File | Count | ID Range |
| :--- | :--- | :---: | :--- |
| Requirement Quality Rules | `src/knowledge/qualityRules.ts` | **20** | `QR-001`..`QR-020` |
| Conditional Domain Templates & Rules | `src/knowledge/domains/*.ts` | **6 templates / 40 rules** | `DR-EC-*` (8), `DR-HC-*` (7), `DR-ED-*` (6), `DR-BF-*` (7), `DR-BK-*` (6), `DR-GW-*` (6) |
| Conditional Security Rules | `src/knowledge/securityRules.ts` | **15** | `SR-001`..`SR-015` |
| Risk Assessment Rules | `src/knowledge/riskRules.ts` | **15** | `RK-001`..`RK-015` |
| Contradiction Patterns | `src/knowledge/contradictionPatterns.ts` | **10** | `CP-001`..`CP-010` |

Every `KnowledgeRule` defines: `ruleId`, `version` (`"1.0.0"`), `category`, `title`, `applicableDomains`, `isGlobal`, `applicableCapabilities`, `triggerConditions`, `applicabilityConditions`, `expectedRequirementOrDecision`, `detectionMethodology`, `findingClassification`, `suggestedSeverity`, `explanationTemplate`, `clarificationQuestion`, `reference`, and `limitations`.

---

## 3. Metadata Retrieval & Tri-State Applicability (`src/knowledge/retriever.ts`)

`evaluateRuleApplicability(rule, domain, capabilities, contextText)` evaluates rules with **tri-state applicability** (`ApplicabilityOutcome`) to minimize false positives:
- **`applicable`:** Domain matches (or rule is global) and all required capability/trigger conditions are met.
- **`not_applicable`:**
  - `domain === "unsupported"`: All non-global domain rules return `not_applicable`, and security rules return `not_applicable` when no recognized software capabilities exist.
  - Domain mismatch or `excludedCapabilities` match.
  - Physical vs. digital fulfillment mutual exclusion (e.g., `digital_only` excludes `DR-EC-003` physical shipping; `physical_only` excludes `DR-EC-004` digital delivery).
  - Required capabilities are clearly absent.
- **`unknown_applicability`:** Context mentions fulfillment/delivery without specifying physical vs. digital goods, or capability flags contain `unknown_applicability` / `unclear_<capability>`.

---

## 4. Missing Requirement Coverage Analyzer (`src/knowledge/coverageAnalyzer.ts`)

`analyzeCoverage(rir, llmExtraSuggestions)` evaluates candidate domain rules against `RIRDocument` using deterministic `RULE_SATISFACTION_PATTERNS` and partitions results into explicit `DomainCoverageBuckets`:
1. `confirmedClientRequirements`: `origin === "explicit_client_requirement"` and `status === "confirmed"`.
2. `missingDecisionsUnderApplicableRules`: Failed `applicable` rules with `findingClassification === "missing_decision"`.
3. `potentiallyMissingRequirements`: Failed `applicable` rules with other gap classifications.
4. `optionalCapabilities`: Domain template optional capabilities not currently detected.
5. `aiInferredAssumptions`: Requirements/assumptions with `origin === "ai_inferred_assumption"`.
6. `notApplicableRules`: Rules excluded by tri-state applicability.
7. `unknownApplicabilityRules`: Rules needing stakeholder scope confirmation.
8. `aiSuggestionsExtra`: Extra LLM gap proposals labeled `ai_candidate_unverified` (`FND-AIS-*`), never presented as verified deterministic findings.

`coveragePercentage` is computed strictly over applicable rules: $\text{round}(\frac{\text{satisfiedCount}}{\max(1, \text{applicableCount})} \times 100)$.

---

## 5. Quality & Conditional Security Rule Catalog

### Requirement Quality Rules (`QR-001`..`QR-020`)
- `QR-001`..`QR-005`: Unquantified performance, security, usability, scalability/reliability, and efficiency/flexibility qualifiers.
- `QR-006`: Missing measurable acceptance criteria.
- `QR-007`..`QR-011`: Undefined actor, primary action, preconditions on stateful/protected actions, failure/error behaviour, and external interface contracts.
- `QR-012`..`QR-013`: Missing measurement units on numeric/deadline constraints, and intra-requirement incompatible numeric bounds.
- `QR-014`..`QR-020`: Unaccepted AI-inferred assumption, insufficiently testable requirement, open-ended scope terms (`etc.`, `various`, `appropriate`), unbounded volume/concurrency, overloaded multi-concern statements (`>= 3` clause breaks), missing input validation rules, and missing `sourceQuote` on explicit client requirements.

### Conditional Security Rules (`SR-001`..`SR-015`)
All security rules carry an explicit limitation note: *"Flags missing or underspecified security requirements in the specification; does NOT scan code or detect vulnerabilities in unbuilt software."*
- `SR-001` Authentication Mechanism & Protected Boundary • `SR-002` Authorization & RBAC • `SR-003` Sensitive Data Classification & Encryption • `SR-004` Password & Brute-Force Policy (excluded for `sso_only`/`passwordless_only`) • `SR-005` Session Lifecycle & Timeout • `SR-006` Input Validation & Output Encoding • `SR-007` File Upload Type/Size/Isolation (only when `file_upload` applies) • `SR-008` API Rate Limiting • `SR-009` Payment Tokenization & PCI Scope Boundary (only when `online_payment` applies) • `SR-010` Privacy Notice & PII Minimization • `SR-011` Data Retention & Deletion • `SR-012` Security & Admin Audit Logging • `SR-013` Admin Privilege Separation • `SR-014` Webhook Signature Verification • `SR-015` Server-Side Secret Management.

### 6 Domain Templates & 40 Domain Rules
- **E-Commerce (`ecommerce`, 8 rules `DR-EC-001`..`008`):** Checkout flow, payment gateway failures, conditional physical shipping, conditional digital delivery, refunds/cancellations, inventory reservation, tax/discount rounding, guest vs. auth consistency.
- **Healthcare (`healthcare`, 7 rules `DR-HC-001`..`007`):** PHI confidentiality, slot duration/timezone, practitioner double-booking prevention, cancellation/rescheduling, emergency triage disclaimer, patient consent & clinical audit trail, EHR/insurance fallback.
- **Education (`education`, 6 rules `DR-ED-001`..`006`):** Student/instructor/guardian RBAC, enrollment capacity/waitlist, grading integrity, submission deadlines/late policy, guardian consent for minors, instructional media limits & accessibility.
- **Banking & Finance (`banking_finance`, 7 rules `DR-BF-001`..`007`):** MFA/step-up auth, idempotent ledger/double-spend prevention, transaction limits/fraud holds, KYC onboarding, immutable financial audit log, currency precision/rounding, financial idle session timeout.
- **Booking & Reservation (`booking_reservation`, 6 rules `DR-BK-001`..`006`):** Availability locking, cancellation/fee window, timezone/operating hours/buffers, overbooking policy, confirmation/reminder notifications, waitlist promotion.
- **General Web (`general_web`, 6 rules `DR-GW-001`..`006`):** Roles/tenant isolation, registration/recovery, empty/error/degraded states, supported browsers/WCAG baseline, search pagination bounds, data export limits/redaction.
