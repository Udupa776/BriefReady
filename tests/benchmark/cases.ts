import { z } from "zod";
import {
  DEMO_SCENARIOS,
  FindingClassificationSchema,
  ProjectDomainSchema,
} from "@/types";

export const BenchmarkCategorySchema = z.enum([
  "ambiguous_requirements",
  "missing_decisions",
  "contradictions",
  "security_gaps",
  "numeric_conflicts",
  "circular_dependencies",
  "behavioural_failures",
  "well_defined_requirements",
  "unsupported_domains",
  "multi_defect_combined",
]);
export type BenchmarkCategory = z.infer<typeof BenchmarkCategorySchema>;

export const BenchmarkExpectedFindingSchema = z.object({
  id: z.string(),
  classification: FindingClassificationSchema,
  description: z.string(),
  required: z.boolean().default(true),
  expectedRulePrefix: z.string().optional(),
  minCount: z.number().int().min(1).optional(),
});
export type BenchmarkExpectedFinding = z.infer<
  typeof BenchmarkExpectedFindingSchema
>;

export const BenchmarkCaseSchema = z.object({
  id: z.string().regex(/^BM-\d{2}$/),
  title: z.string(),
  category: BenchmarkCategorySchema,
  expectedDomain: ProjectDomainSchema,
  expectedCapabilities: z.array(z.string()),
  rawText: z.string().min(10),
  expectedFindings: z.array(BenchmarkExpectedFindingSchema),
  forbiddenClassifications: z.array(FindingClassificationSchema).default([]),
  expectBehaviouralFailure: z.boolean().default(false),
  expectCycleCount: z.number().int().min(0).default(0),
  expectDeterministicContradictionCount: z.number().int().min(0).default(0),
  rationale: z.string(),
});
export type BenchmarkCase = z.infer<typeof BenchmarkCaseSchema>;

export const BENCHMARK_CASES: BenchmarkCase[] = [
  // 1. Ambiguous requirements (BM-01, BM-02)
  {
    id: "BM-01",
    title: "Vague SaaS Analytics Dashboard Qualifiers",
    category: "ambiguous_requirements",
    expectedDomain: "general_web",
    expectedCapabilities: ["user_authentication", "reporting_export"],
    rawText:
      "Build a multi-tenant operations portal where authenticated analysts view usage dashboards and export CSV reports. The platform must be fast, scalable, real-time, and user-friendly.",
    expectedFindings: [
      {
        id: "BM01-AMB",
        classification: "ambiguity",
        description:
          "Vague qualifiers ('fast', 'scalable', 'real-time', 'user-friendly') lack measurable thresholds.",
        required: true,
        minCount: 1,
      },
      {
        id: "BM01-QDEF",
        classification: "quality_defect",
        description:
          "Missing measurable acceptance criteria / failure behaviour on subjective quality statements.",
        required: false,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Tests lexical + rule-based ambiguity detection without hallucinating contradictions or cycles.",
  },
  {
    id: "BM-02",
    title: "Ambiguous Coworking Reservation Request (Scenario E baseline)",
    category: "ambiguous_requirements",
    expectedDomain: "booking_reservation",
    expectedCapabilities: ["appointment_booking", "online_payment"],
    rawText: DEMO_SCENARIOS.scenario_e.rawText,
    expectedFindings: [
      {
        id: "BM02-AMB",
        classification: "ambiguity",
        description:
          "Subjective terms ('fast', 'intuitive') require measurable latency and UX acceptance bounds.",
        required: true,
      },
      {
        id: "BM02-DOM",
        classification: "missing_decision",
        description:
          "Missing cancellation/refund policy and room double-booking lock decisions.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Curated Scenario E baseline with both ambiguity and missing booking rules.",
  },

  // 2. Missing decisions (BM-03, BM-04)
  {
    id: "BM-03",
    title: "Hospital Appointment Booking Missing Policies (Scenario B)",
    category: "missing_decisions",
    expectedDomain: "healthcare",
    expectedCapabilities: ["appointment_booking", "phi_handling"],
    rawText: DEMO_SCENARIOS.scenario_b.rawText,
    expectedFindings: [
      {
        id: "BM03-MD",
        classification: "missing_decision",
        description:
          "Healthcare appointment system omits cancellation window, slot duration/timezone, and emergency disclaimer.",
        required: true,
      },
      {
        id: "BM03-SEC",
        classification: "security_gap",
        description:
          "PHI collection (medical symptoms, insurance) lacks explicit encryption and access scope requirements.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Verifies healthcare domain template triggers conditional scheduling and PHI rules.",
  },
  {
    id: "BM-04",
    title: "E-Commerce Physical Store Missing Refund & Shipping SLA Decisions",
    category: "missing_decisions",
    expectedDomain: "ecommerce",
    expectedCapabilities: ["online_payment", "physical_shipping"],
    rawText:
      "Create an online bookstore where registered shoppers browse titles, add books to a cart, pay online by card, and receive physical parcel shipping to their home address.",
    expectedFindings: [
      {
        id: "BM04-MD",
        classification: "missing_decision",
        description:
          "Missing payment failure handling, physical shipping SLA/regions, and return/refund policy.",
        required: true,
        minCount: 2,
      },
      {
        id: "BM04-GAP",
        classification: "domain_gap",
        description:
          "Missing checkout state transition and inventory reservation rules.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Validates conditional physical_shipping and online_payment rules in e-commerce without contradictions.",
  },

  // 3. Contradictions (BM-05, BM-06)
  {
    id: "BM-05",
    title: "Guest Checkout Allowed vs Mandatory Account Login (Scenario A)",
    category: "contradictions",
    expectedDomain: "ecommerce",
    expectedCapabilities: ["online_payment", "physical_shipping", "guest_checkout"],
    rawText: DEMO_SCENARIOS.scenario_a.rawText,
    expectedFindings: [
      {
        id: "BM05-CTR",
        classification: "contradiction",
        description:
          "Guest checkout without account conflicts with mandatory verified account login before checkout.",
        required: true,
      },
      {
        id: "BM05-BEH",
        classification: "behavioural_failure",
        description:
          "Guest checkout workflow reaches OrderBlocked state in bounded FSM verification.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: true,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Canonical Scenario A testing both deterministic policy contradiction and FSM counterexample.",
  },
  {
    id: "BM-06",
    title: "Immediate Data Deletion vs Mandatory 7-Year Retention",
    category: "contradictions",
    expectedDomain: "banking_finance",
    expectedCapabilities: ["audit_logging"],
    rawText:
      "Build a fintech ledger portal where users submit wire transfers and financial records. The platform must support immediate deletion of all user transaction records upon request. At the same time, compliance rules require the platform to retain all transaction records for 7 years for immutable audit inspection.",
    expectedFindings: [
      {
        id: "BM06-CTR",
        classification: "contradiction",
        description:
          "Immediate deletion of transaction records conflicts with mandatory multi-year retention.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Tests deterministic data retention vs immediate deletion policy contradiction.",
  },

  // 4. Security gaps (BM-07, BM-08)
  {
    id: "BM-07",
    title: "Education Portal With Minor Guardian Access & File Uploads (Scenario F)",
    category: "security_gaps",
    expectedDomain: "education",
    expectedCapabilities: ["file_upload", "rbac"],
    rawText: DEMO_SCENARIOS.scenario_f.rawText,
    expectedFindings: [
      {
        id: "BM07-SEC",
        classification: "security_gap",
        description:
          "Missing upload limits/validation, RBAC boundaries, and authentication/session requirements.",
        required: true,
        minCount: 1,
      },
      {
        id: "BM07-AMB",
        classification: "ambiguity",
        description:
          "Phrasing 'strong security' and 'high performance' is unquantified.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Scenario F tests education domain rules, minor guardian privacy, and file upload security rules.",
  },
  {
    id: "BM-08",
    title: "Multi-Role Banking Transfer Portal Without MFA or Authorization Matrix",
    category: "security_gaps",
    expectedDomain: "banking_finance",
    expectedCapabilities: ["online_payment", "rbac"],
    rawText:
      "Develop an online banking web portal where customers check account balances, initiate wire transfers, and download monthly statements. Bank operators can approve or reverse pending transfers.",
    expectedFindings: [
      {
        id: "BM08-SEC",
        classification: "security_gap",
        description:
          "High-risk financial transfers and operator approvals lack MFA, authorization matrix, and encryption specs.",
        required: true,
        minCount: 1,
      },
      {
        id: "BM08-MD",
        classification: "missing_decision",
        description:
          "Missing MFA, idempotency/double-spend protection, and daily transaction limits.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction", "dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Banking domain security and financial integrity decision gap check.",
  },

  // 5. Numeric conflicts (BM-09, BM-10)
  {
    id: "BM-09",
    title: "Incompatible API Latency Bounds <= 200ms vs >= 500ms (Scenario C)",
    category: "numeric_conflicts",
    expectedDomain: "general_web",
    expectedCapabilities: ["user_authentication", "rbac"],
    rawText: DEMO_SCENARIOS.scenario_c.rawText,
    expectedFindings: [
      {
        id: "BM09-CTR",
        classification: "contradiction",
        description:
          "Numeric interval intersection fails: <= 200ms and >= 500ms on api_response_time have empty feasible set.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Canonical Scenario C deterministic numeric constraint intersection check.",
  },
  {
    id: "BM-10",
    title: "Cross-Unit Latency Conflict: < 1s vs >= 1500ms",
    category: "numeric_conflicts",
    expectedDomain: "general_web",
    expectedCapabilities: ["api_access"],
    rawText:
      "Build a partner API portal with email and password authentication. All API responses must complete in less than 1 seconds under peak load. However, API reporting endpoints must enforce at least 1500ms synchronous verification delay before responding.",
    expectedFindings: [
      {
        id: "BM10-CTR",
        classification: "contradiction",
        description:
          "Cross-unit conversion (< 1s == < 1000ms vs >= 1500ms) produces empty interval contradiction.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Verifies unit normalization (seconds -> ms) during deterministic numeric contradiction checks.",
  },

  // 6. Circular dependencies (BM-11, BM-12)
  {
    id: "BM-11",
    title: "Three-Node Dependency Cycle A -> B -> C -> A (Scenario D)",
    category: "circular_dependencies",
    expectedDomain: "general_web",
    expectedCapabilities: ["rbac"],
    rawText: DEMO_SCENARIOS.scenario_d.rawText,
    expectedFindings: [
      {
        id: "BM11-CYC",
        classification: "dependency_cycle",
        description:
          "3-color DFS detects cycle across Requirement A, Requirement B, and Requirement C.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction"],
    expectBehaviouralFailure: false,
    expectCycleCount: 1,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Canonical Scenario D 3-node cycle check blocking topological order.",
  },
  {
    id: "BM-12",
    title: "Two-Node Mutual Dependency Deadlock A <-> B",
    category: "circular_dependencies",
    expectedDomain: "general_web",
    expectedCapabilities: ["user_authentication"],
    rawText:
      "Build a single sign-on portal. Requirement A (Token Issuance): Issue session token after login, which depends on Requirement B (Profile Sync). Requirement B (Profile Sync): Sync user workspace profile, which depends on Requirement A (Token Issuance).",
    expectedFindings: [
      {
        id: "BM12-CYC",
        classification: "dependency_cycle",
        description:
          "DFS detects direct 2-node mutual cycle between Requirement A and Requirement B.",
        required: true,
      },
    ],
    forbiddenClassifications: ["contradiction"],
    expectBehaviouralFailure: false,
    expectCycleCount: 1,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Validates 2-node cycle detection and topologicalOrder === null.",
  },

  // 7. Behavioural failures (BM-13, BM-14)
  {
    id: "BM-13",
    title: "Guest Checkout Blocked at Mandatory Login Gate",
    category: "behavioural_failures",
    expectedDomain: "ecommerce",
    expectedCapabilities: ["guest_checkout", "online_payment"],
    rawText:
      "Launch an online apparel storefront where shoppers add items to a cart and use guest checkout without creating an account. However, checkout requires verified account login before order payment can proceed.",
    expectedFindings: [
      {
        id: "BM13-BEH",
        classification: "behavioural_failure",
        description:
          "Bounded FSM discovers reachable OrderBlocked failure state with counterexample trace.",
        required: true,
      },
      {
        id: "BM13-CTR",
        classification: "contradiction",
        description:
          "Guest checkout policy conflicts with mandatory checkout authentication.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: true,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Verifies reproducible FSM counterexample path from Guest user to Order blocked.",
  },
  {
    id: "BM-14",
    title: "Cart Checkout Blocked When Anonymous Purchase Collides With Account Gate",
    category: "behavioural_failures",
    expectedDomain: "ecommerce",
    expectedCapabilities: ["guest_checkout", "online_payment"],
    rawText:
      "Create an online hardware shop where buyers add tools to a cart and complete guest checkout without an account. At checkout, the system requires account login before completing payment.",
    expectedFindings: [
      {
        id: "BM14-BEH",
        classification: "behavioural_failure",
        description:
          "FSM exploration fails due to blocked guest purchase workflow and emits counterexample.",
        required: true,
      },
      {
        id: "BM14-CTR",
        classification: "contradiction",
        description:
          "Guest checkout allowed collides with checkout authentication required.",
        required: true,
      },
    ],
    forbiddenClassifications: ["dependency_cycle"],
    expectBehaviouralFailure: true,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 1,
    rationale:
      "Second behavioural failure test confirming non-hardcoded FSM counterexample generation.",
  },

  // 8. Well-defined requirements / false-positive prevention (BM-15, BM-16, BM-17)
  {
    id: "BM-15",
    title: "Well-Specified Internal Operations Portal",
    category: "well_defined_requirements",
    expectedDomain: "general_web",
    expectedCapabilities: ["user_authentication", "rbac", "reporting_export"],
    rawText:
      "Users authenticate with email and password via OAuth/SSO or invite-only recovery reset. Analysts only view their own tenant workspace records under an explicit RBAC permission matrix. List views enforce pagination of maximum 50 items per page with explicit empty state and timeout fallback error handling. CSV exports enforce a 10,000 row limit and date-range limit with redacted columns. Supported browsers work on 375px mobile and 1280px desktop viewports with WCAG AA contrast. All API responses complete in <= 300ms under 500 concurrent users.",
    expectedFindings: [],
    forbiddenClassifications: [
      "contradiction",
      "dependency_cycle",
      "behavioural_failure",
      "ambiguity",
    ],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Well-defined specification with explicit RBAC, pagination, export limits, and numeric latency should avoid false-positive contradictions, cycles, or ambiguities.",
  },
  {
    id: "BM-16",
    title: "Digital-Only Software License Store (Conditional Shipping Exclusion)",
    category: "well_defined_requirements",
    expectedDomain: "ecommerce",
    expectedCapabilities: ["online_payment"],
    rawText:
      "Build a digital-only software license e-commerce store where customers browse licenses, add items to cart with explicit cart expiration and order confirmation steps, and pay via Stripe with idempotency and declined payment retry handling. Refunds within 14 days revoke the license key and download link expiration enforces a 5-download limit with automatic stock reservation and VAT tax calculation.",
    expectedFindings: [],
    forbiddenClassifications: [
      "contradiction",
      "dependency_cycle",
      "behavioural_failure",
      "ambiguity",
    ],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Tests false-positive prevention: digital-only store without shipping keywords must not fire physical shipping rules.",
  },
  {
    id: "BM-17",
    title: "Well-Specified Meeting Room Reservation App",
    category: "well_defined_requirements",
    expectedDomain: "booking_reservation",
    expectedCapabilities: ["appointment_booking", "user_authentication"],
    rawText:
      "Members authenticate with email, password, and MFA, and select 30-minute meeting room slots displayed in their local timezone with a 15-minute cleanup buffer and maximum capacity checks. Concurrent booking attempts use an atomic slot lock for 5-minute hold duration to prevent double-booking. Cancellations made at least 24 hours before the slot receive a 100% refund, while no-shows forfeit the deposit. Confirmation email and SMS reminders send 2 hours prior, and waitlist promotion follows FIFO order with a 15-minute claim timeout. Booking confirmation API latency must be <= 250ms.",
    expectedFindings: [],
    forbiddenClassifications: [
      "contradiction",
      "dependency_cycle",
      "behavioural_failure",
      "ambiguity",
    ],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Comprehensive booking specification verifying zero false-positive contradictions, cycles, or ambiguities.",
  },

  // 9. Unsupported domains (BM-18, BM-19)
  {
    id: "BM-18",
    title: "Embedded Avionics Flight Controller Firmware (Unsupported)",
    category: "unsupported_domains",
    expectedDomain: "unsupported",
    expectedCapabilities: [],
    rawText:
      "Design bare-metal embedded firmware for a triple-redundant avionics flight controller on a custom FPGA board. The microcontroller reads IMU sensor buses at 1000Hz and actuates servo PWM channels.",
    expectedFindings: [],
    forbiddenClassifications: [
      "domain_gap",
      "missing_decision",
      "contradiction",
      "dependency_cycle",
      "behavioural_failure",
    ],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Unsupported embedded avionics domain must be classified as 'unsupported' and emit zero web/domain false positives.",
  },
  {
    id: "BM-19",
    title: "Industrial PLC Ladder & PCB Layout Hardware Request (Unsupported)",
    category: "unsupported_domains",
    expectedDomain: "unsupported",
    expectedCapabilities: [],
    rawText:
      "Deliver a 6-layer high-speed PCB layout and industrial PLC ladder logic program for a conveyor motor starter assembly with 24V relay interlocks and thermal fuse protection.",
    expectedFindings: [],
    forbiddenClassifications: [
      "domain_gap",
      "missing_decision",
      "contradiction",
      "dependency_cycle",
      "behavioural_failure",
    ],
    expectBehaviouralFailure: false,
    expectCycleCount: 0,
    expectDeterministicContradictionCount: 0,
    rationale:
      "Hardware/PLC request must resolve to 'unsupported' with zero software domain rule false positives.",
  },

  // 10. Multi-defect combined case (BM-20)
  {
    id: "BM-20",
    title: "Multi-Defect Enterprise Checkout & Approval Portal",
    category: "multi_defect_combined",
    expectedDomain: "ecommerce",
    expectedCapabilities: [
      "online_payment",
      "physical_shipping",
      "guest_checkout",
      "rbac",
    ],
    rawText:
      "Build an online store where shoppers use guest checkout without creating an account and receive physical shipping. However, checkout requires verified account login before payment. Requirement A (Order Sync): Sync orders, which depends on Requirement B (Billing Check). Requirement B (Billing Check): Verify card billing, which depends on Requirement C (Inventory Hold). Requirement C (Inventory Hold): Reserve stock, which depends on Requirement A (Order Sync). All API responses must be <= 150ms under normal traffic. At the same time, all API reporting endpoints require >= 600ms synchronous aggregation delay. The system must be fast and secure.",
    expectedFindings: [
      {
        id: "BM20-CTR",
        classification: "contradiction",
        description:
          "Detects both guest-checkout policy conflict and <=150ms vs >=600ms numeric conflict.",
        required: true,
        minCount: 2,
      },
      {
        id: "BM20-CYC",
        classification: "dependency_cycle",
        description:
          "Detects 3-node cycle across Requirement A -> Requirement B -> Requirement C -> Requirement A.",
        required: true,
      },
      {
        id: "BM20-BEH",
        classification: "behavioural_failure",
        description:
          "Detects blocked guest checkout workflow in bounded FSM exploration.",
        required: true,
      },
      {
        id: "BM20-AMB",
        classification: "ambiguity",
        description: "Flags vague terms ('fast', 'secure').",
        required: true,
      },
      {
        id: "BM20-MD",
        classification: "missing_decision",
        description: "Flags missing payment and physical shipping decisions.",
        required: true,
      },
    ],
    forbiddenClassifications: [],
    expectBehaviouralFailure: true,
    expectCycleCount: 1,
    expectDeterministicContradictionCount: 2,
    rationale:
      "Stress-tests combined contradiction, numeric conflict, dependency cycle, FSM failure, ambiguity, and domain gap detection simultaneously.",
  },
];
