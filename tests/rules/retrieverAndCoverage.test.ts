import { describe, expect, it } from "vitest";
import {
  analyzeCoverage,
  DOMAIN_RULES,
  evaluateRuleApplicability,
  retrieveApplicableRules,
} from "../../src/knowledge";
import { DomainCoverageReportSchema } from "../../src/types/knowledge";
import { ExplainabilityPayloadSchema } from "../../src/types/findings";
import type { RequirementItem, RIRDocument } from "../../src/types/rir";

function makeReq(overrides: Partial<RequirementItem> = {}): RequirementItem {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    id: "FR-001",
    title: "Browse Product Catalog",
    description: "Customers can browse available products.",
    category: "Catalog",
    type: "functional",
    status: "confirmed",
    origin: "explicit_client_requirement",
    approvalStatus: "unreviewed",
    actor: "Customer",
    action: "browse",
    object: "products",
    preconditions: [],
    postconditions: [],
    conditions: [],
    constraints: [],
    dependencies: [],
    priority: "medium",
    sourceQuote: "customers can browse products",
    sourceStartOffset: 0,
    sourceEndOffset: 27,
    acceptanceCriteria: ["Catalog lists active items with prices."],
    ambiguityDetails: null,
    riskReferences: [],
    clarificationReferences: [],
    stakeholderOwner: null,
    businessObjectiveIds: [],
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRir(overrides: Partial<RIRDocument> = {}): RIRDocument {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    rirVersion: "1.0.0",
    projectId: "proj-test",
    projectTitle: "Test Project",
    summary: "Test summary",
    domain: "ecommerce",
    detectedCapabilities: ["cart_checkout", "online_payment"],
    businessObjectives: [],
    targetUsers: ["Customer"],
    stakeholders: [],
    originalRequestText: "customers can browse products",
    requirements: [makeReq()],
    assumptions: [],
    deliverables: [],
    fsmCandidate: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Knowledge Retriever & Tri-State Applicability", () => {
  const shippingRule = DOMAIN_RULES.find((r) => r.ruleId === "DR-EC-003")!;
  const digitalRule = DOMAIN_RULES.find((r) => r.ruleId === "DR-EC-004")!;

  it("marks shipping not_applicable for digital-only ecommerce and applicable when physical_shipping applies", () => {
    const digitalOutcome = evaluateRuleApplicability(shippingRule, "ecommerce", [
      "online_payment",
      "digital_only",
    ]);
    expect(digitalOutcome.outcome).toBe("not_applicable");

    const digitalDeliveryOutcome = evaluateRuleApplicability(
      digitalRule,
      "ecommerce",
      ["online_payment", "digital_delivery"]
    );
    expect(digitalDeliveryOutcome.outcome).toBe("applicable");

    const physicalOutcome = evaluateRuleApplicability(shippingRule, "ecommerce", [
      "online_payment",
      "physical_shipping",
    ]);
    expect(physicalOutcome.outcome).toBe("applicable");
  });

  it("returns unknown_applicability when fulfillment is unclear", () => {
    const unclearCap = evaluateRuleApplicability(shippingRule, "ecommerce", [
      "online_payment",
      "order_fulfillment",
    ]);
    expect(unclearCap.outcome).toBe("unknown_applicability");

    const unclearText = evaluateRuleApplicability(
      shippingRule,
      "ecommerce",
      ["online_payment"],
      "Customers purchase merchandise and expect fast delivery."
    );
    expect(unclearText.outcome).toBe("unknown_applicability");
  });

  it("triggers healthcare PHI, emergency, and cancellation rules when appointment_booking + phi_handling apply", () => {
    const rules = retrieveApplicableRules(
      "healthcare",
      ["appointment_booking", "phi_handling"],
      ["domain"]
    );
    const ids = rules.map((r) => r.ruleId);
    expect(ids).toContain("DR-HC-001"); // PHI
    expect(ids).toContain("DR-HC-002"); // Timezone / slots
    expect(ids).toContain("DR-HC-003"); // Double booking
    expect(ids).toContain("DR-HC-004"); // Cancellation
    expect(ids).toContain("DR-HC-005"); // Emergency disclaimer
    expect(ids).toContain("DR-HC-006"); // Consent & audit
    expect(ids).not.toContain("DR-HC-007"); // External EHR integration absent
  });

  it("produces zero domain false positives for unsupported domain", () => {
    const domainRules = retrieveApplicableRules("unsupported", [], ["domain"]);
    expect(domainRules).toHaveLength(0);

    const rir = makeRir({
      domain: "unsupported",
      detectedCapabilities: [],
      originalRequestText: "Design a custom FPGA hardware signal filter.",
      requirements: [
        makeReq({
          title: "Filter RF signal",
          description: "Apply low-pass filter on incoming signal.",
        }),
      ],
    });
    const coverage = analyzeCoverage(rir);
    expect(coverage.applicableCount).toBe(0);
    expect(coverage.missingDecisionCount).toBe(0);
    expect(coverage.findings).toHaveLength(0);
  });

  it("activates domain and security rules using canonical slugs and normalized capability aliases", () => {
    const gwCanonical = retrieveApplicableRules("general_web", [
      "role_based_access",
      "admin_panel",
    ]).map((r) => r.ruleId);
    expect(gwCanonical).toContain("DR-GW-001");
    expect(gwCanonical).toContain("SR-002");
    expect(gwCanonical).toContain("SR-013");

    const gwAlias = retrieveApplicableRules("general_web", [
      "rbac",
      "admin_panel",
    ]).map((r) => r.ruleId);
    expect(gwAlias).toContain("DR-GW-001");
    expect(gwAlias).toContain("SR-002");
    expect(gwAlias).toContain("SR-013");

    const edCanonical = retrieveApplicableRules("education", [
      "course_enrollment",
      "minor_users",
    ]).map((r) => r.ruleId);
    expect(edCanonical).toContain("DR-ED-002");
    expect(edCanonical).toContain("DR-ED-005");
    expect(edCanonical).toContain("SR-010");

    const edAlias = retrieveApplicableRules("education", [
      "course_enrollment",
      "minor_guardian_access",
    ]).map((r) => r.ruleId);
    expect(edAlias).toContain("DR-ED-002");
    expect(edAlias).toContain("DR-ED-005");
    expect(edAlias).toContain("SR-010");

    const bfCanonical = retrieveApplicableRules("banking_finance", [
      "financial_transactions",
    ]).map((r) => r.ruleId);
    expect(bfCanonical).toContain("DR-BF-002");

    const guestRule = DOMAIN_RULES.find((r) => r.ruleId === "DR-EC-008")!;
    expect(
      evaluateRuleApplicability(guestRule, "ecommerce", ["guest_checkout"])
        .outcome
    ).toBe("applicable");
  });
});

describe("Coverage Analyzer & Bucket Separation", () => {
  it("distinguishes confirmed reqs, missing decisions, assumptions, not_applicable, and unverified AI suggestions", () => {
    const rir = makeRir({
      domain: "ecommerce",
      detectedCapabilities: ["cart_checkout", "online_payment", "digital_only"],
      assumptions: [
        {
          id: "ASM-001",
          statement: "Assume USD default currency.",
          origin: "ai_inferred_assumption",
          rationales: "No currency mentioned.",
          linkedRequirementIds: ["FR-001"],
          acceptedByHuman: false,
        },
      ],
    });

    const report = analyzeCoverage(rir, [
      "Consider adding wishlists for logged-in users.",
    ]);

    expect(DomainCoverageReportSchema.safeParse(report).success).toBe(true);
    expect(report.buckets.confirmedClientRequirements).toContain(
      "FR-001: Browse Product Catalog"
    );
    expect(report.buckets.aiInferredAssumptions).toContain(
      "ASM-001: Assume USD default currency."
    );
    // DR-EC-003 (physical shipping) must be in notApplicableRules
    expect(
      report.buckets.notApplicableRules.some((r) => r.ruleId === "DR-EC-003")
    ).toBe(true);
    // Missing payment/refund decisions must appear in missingDecisionsUnderApplicableRules
    expect(
      report.buckets.missingDecisionsUnderApplicableRules.some(
        (r) => r.ruleId === "DR-EC-002" || r.ruleId === "DR-EC-005"
      )
    ).toBe(true);
    // AI extra suggestions are explicitly labeled ai_suggestion + ai_candidate_unverified
    expect(report.buckets.aiSuggestionsExtra).toHaveLength(1);
    const aiFindings = report.findings.filter(
      (f) => f.classification === "ai_suggestion"
    );
    expect(aiFindings).toHaveLength(1);
    expect(aiFindings[0]?.origin).toBe("ai_semantic_analysis");
    expect(aiFindings[0]?.verificationStatus).toBe("ai_candidate_unverified");

    for (const f of report.findings) {
      expect(ExplainabilityPayloadSchema.safeParse(f).success).toBe(true);
    }
  });

  it("increases coveragePercentage when missing domain decisions are resolved", () => {
    const initialRir = makeRir({
      domain: "booking_reservation",
      detectedCapabilities: ["resource_reservation", "online_payment"],
      requirements: [
        makeReq({
          title: "Reserve meeting room",
          description: "Members can reserve meeting rooms with online payment.",
        }),
      ],
    });
    const before = analyzeCoverage(initialRir);

    const resolvedRir = makeRir({
      domain: "booking_reservation",
      detectedCapabilities: ["resource_reservation", "online_payment"],
      requirements: [
        ...initialRir.requirements,
        makeReq({
          id: "FR-002",
          origin: "clarification_derived_requirement",
          title: "Cancellation & Fee Policy",
          description:
            "Cancellations made at least 24 hours before the reservation start time receive a 100% refund; cancellations within 24 hours incur a 50% fee.",
        }),
        makeReq({
          id: "FR-003",
          origin: "clarification_derived_requirement",
          title: "Slot Locking & Double-Booking Prevention",
          description:
            "Rooms use a 10-minute hold duration and slot locking to prevent double-booking conflicts.",
        }),
      ],
    });
    const after = analyzeCoverage(resolvedRir);

    expect(after.satisfiedCount).toBeGreaterThan(before.satisfiedCount);
    expect(after.coveragePercentage).toBeGreaterThan(before.coveragePercentage);
  });
});
