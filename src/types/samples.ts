import { z } from "zod";
import { ProjectDomainSchema } from "./rir";

export const DemoScenarioIdSchema = z.enum([
  "scenario_a",
  "scenario_b",
  "scenario_c",
  "scenario_d",
  "scenario_e",
  "scenario_f",
]);
export type DemoScenarioId = z.infer<typeof DemoScenarioIdSchema>;

export const DemoScenarioSchema = z.object({
  id: DemoScenarioIdSchema,
  code: z.enum(["A", "B", "C", "D", "E", "F"]),
  title: z.string(),
  shortLabel: z.string(),
  description: z.string(),
  expectedDomain: ProjectDomainSchema,
  highlights: z.array(z.string()),
  rawText: z.string(),
  sampleClarificationAnswer: z.string().optional(),
});
export type DemoScenario = z.infer<typeof DemoScenarioSchema>;

export const DEMO_SCENARIOS: Record<DemoScenarioId, DemoScenario> = {
  scenario_a: {
    id: "scenario_a",
    code: "A",
    title: "Scenario A — Contradictory E-Commerce Checkout",
    shortLabel: "A: E-Commerce Contradiction",
    description:
      "Online storefront with conflicting guest checkout vs mandatory login rules, physical shipping, and vague performance/security phrasing.",
    expectedDomain: "ecommerce",
    highlights: [
      "Deterministic contradiction: guest checkout allowed vs mandatory login before checkout",
      "Blocked FSM workflow counterexample for guest checkout",
      "Vague quality terms ('fast', 'secure', 'user-friendly') and missing payment/refund decisions",
    ],
    rawText:
      "Build an online electronics store where customers can browse products, add items to a cart, and complete guest checkout without creating an account. Customers will pay online by card and receive physical shipping with order tracking. However, all checkout actions require verified account login before accessing the checkout page. The platform must be fast, secure, scalable, and user-friendly.",
  },
  scenario_b: {
    id: "scenario_b",
    code: "B",
    title: "Scenario B — Hospital Appointment Booking System",
    shortLabel: "B: Hospital Booking (Healthcare)",
    description:
      "Healthcare clinic scheduling request with PHI confidentiality concerns and missing cancellation, timezone, and emergency triage decisions.",
    expectedDomain: "healthcare",
    highlights: [
      "Healthcare domain & PHI handling capability detection",
      "Missing decisions: cancellation window, double-booking prevention, timezone handling, emergency disclaimer",
      "Security & privacy requirement gap findings",
    ],
    rawText:
      "We need a hospital appointment booking portal where patients can search doctors by specialty, pick available time slots, and book consultations online. Patients enter their name, phone number, medical symptoms, and insurance details before confirming a visit. Doctors should see their daily schedule and update consultation notes. The system should be reliable and easy to use.",
  },
  scenario_c: {
    id: "scenario_c",
    code: "C",
    title: "Scenario C — Conflicting Numeric Performance Constraints",
    shortLabel: "C: Numeric Conflict (<=200ms vs >=500ms)",
    description:
      "SaaS analytics dashboard with incompatible response-time bounds that fail deterministic interval intersection checks.",
    expectedDomain: "general_web",
    highlights: [
      "Deterministic numeric contradiction: <= 200ms vs >= 500ms on API response latency",
      "High/critical risk escalation and readiness score cap",
      "Clear constraint comparison evidence in Explanation Drawer",
    ],
    rawText:
      "Create a multi-tenant operations portal with role-based access for admins and analysts. All API responses must be <= 200ms under normal traffic so the dashboard feels responsive. At the same time, all API reporting endpoints require >= 500ms synchronous aggregation delay before returning responses to ensure ledger consistency. Users must authenticate with email and password.",
  },
  scenario_d: {
    id: "scenario_d",
    code: "D",
    title: "Scenario D — Circular Requirement Dependency Cycle",
    shortLabel: "D: Dependency Cycle (A -> B -> C -> A)",
    description:
      "Project workflow where three core requirements form a cyclic dependency graph detected via DFS.",
    expectedDomain: "general_web",
    highlights: [
      "DFS cycle detection highlighting FR-001 -> FR-002 -> FR-003 -> FR-001",
      "Interactive React Flow graph highlighting cyclic nodes and edges",
      "Topological sort blocked until cycle is broken",
    ],
    rawText:
      "Build an internal approval workflow portal. Requirement A (Account Provisioning): Create user workspace accounts, which depends on Requirement B (Role Assignment). Requirement B (Role Assignment): Assign departmental permissions, which depends on Requirement C (Audit Policy Verification). Requirement C (Audit Policy Verification): Validate compliance audit policy attachment, which depends on Requirement A (Account Provisioning).",
  },
  scenario_e: {
    id: "scenario_e",
    code: "E",
    title: "Scenario E — Closed-Loop Clarification & Resolution",
    shortLabel: "E: Closed-Loop Resolution",
    description:
      "Booking & reservation portal containing ambiguities and missing decisions designed to demonstrate iterative human clarification and 9-step re-evaluation.",
    expectedDomain: "booking_reservation",
    highlights: [
      "Prioritized clarification questions for vague latency and missing cancellation rules",
      "Change preview with accept/edit/reject and explicit approval guard",
      "9-step closed-loop re-evaluation recalculating readiness and brief",
    ],
    rawText:
      "We want a coworking desk reservation web app where members sign in, view room availability, and reserve meeting rooms with online payment. The booking confirmation flow must be fast and intuitive. Admins can manage room inventory and export monthly usage reports.",
    sampleClarificationAnswer:
      "Booking search and confirmation API p95 latency must be <= 300ms under 500 concurrent users. Cancellations made at least 24 hours before the reservation start time receive a 100% refund; cancellations within 24 hours incur a 50% fee.",
  },
  scenario_f: {
    id: "scenario_f",
    code: "F",
    title: "Scenario F — Resilient Fallback & Education Portal Showcase",
    shortLabel: "F: Fallback / Education Showcase",
    description:
      "Online learning platform brief used to showcase transparent provider mode labeling and deterministic fallback resilience when external LLMs are unavailable.",
    expectedDomain: "education",
    highlights: [
      "Education domain rules (RBAC, enrollment capacity, assessment integrity, submission deadlines)",
      "Demonstrates Groq -> Gemini -> Deterministic fallback indicator",
      "Zero lost user input when external providers fail or lack keys",
    ],
    rawText:
      "Build an online course portal where instructors publish video lessons, upload PDF assignments, and grade student submissions. Students enroll in courses, submit assignments before due dates, and view grades. Parents or guardians should only access progress summaries for minor students. The portal needs strong security and high performance.",
  },
};

export const DEMO_SCENARIO_LIST: DemoScenario[] = [
  DEMO_SCENARIOS.scenario_a,
  DEMO_SCENARIOS.scenario_b,
  DEMO_SCENARIOS.scenario_c,
  DEMO_SCENARIOS.scenario_d,
  DEMO_SCENARIOS.scenario_e,
  DEMO_SCENARIOS.scenario_f,
];
