import { describe, expect, it } from "vitest";
import {
  evaluateQualityRules,
  evaluateSecurityRules,
} from "../../src/knowledge";
import { ExplainabilityPayloadSchema } from "../../src/types/findings";
import type { RequirementItem, RIRDocument } from "../../src/types/rir";

function makeReq(overrides: Partial<RequirementItem> = {}): RequirementItem {
  const now = "2026-01-01T00:00:00.000Z";
  return {
    id: "FR-001",
    title: "User Login",
    description: "Registered users sign in with email and password.",
    category: "Authentication",
    type: "functional",
    status: "confirmed",
    origin: "explicit_client_requirement",
    approvalStatus: "approved",
    actor: "Registered User",
    action: "sign in",
    object: "user account",
    preconditions: ["User has a verified account"],
    postconditions: ["Session token is issued"],
    conditions: [],
    constraints: [],
    dependencies: [],
    priority: "high",
    sourceQuote: "Registered users sign in with email and password.",
    sourceStartOffset: 0,
    sourceEndOffset: 49,
    acceptanceCriteria: [
      "Valid credentials issue a session token; invalid credentials return 401.",
    ],
    ambiguityDetails: null,
    riskReferences: [],
    clarificationReferences: [],
    stakeholderOwner: "Product Lead",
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
    projectId: "proj-q",
    projectTitle: "Quality & Security Test",
    summary: "Test",
    domain: "general_web",
    detectedCapabilities: ["user_authentication"],
    businessObjectives: [],
    targetUsers: ["Registered User"],
    stakeholders: [],
    originalRequestText: "Registered users sign in with email and password.",
    requirements: [makeReq()],
    assumptions: [],
    deliverables: [],
    fsmCandidate: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("Quality Rules Engine", () => {
  it("flags vague terms, missing acceptance criteria, undefined actor/action, and missing units", () => {
    const rir = makeRir({
      requirements: [
        makeReq({
          id: "NFR-001",
          type: "non_functional",
          title: "Fast and user-friendly system",
          description:
            "The portal must be fast, secure, scalable, and user-friendly, etc.",
          acceptanceCriteria: [],
          constraints: [
            {
              id: "C-1",
              subject: "api_latency",
              category: "numeric",
              operator: "<=",
              value: 200,
              rawText: "<= 200",
            },
          ],
          sourceQuote: null,
          sourceStartOffset: null,
          sourceEndOffset: null,
        }),
        makeReq({
          id: "FR-002",
          type: "functional",
          title: "Checkout Flow",
          description: "Process checkout payment via external payment gateway.",
          actor: null,
          action: null,
          preconditions: [],
          postconditions: [],
          acceptanceCriteria: [],
          origin: "ai_inferred_assumption",
          approvalStatus: "unreviewed",
        }),
      ],
    });

    const { findings, ruleResults } = evaluateQualityRules(rir);
    const triggeredRules = new Set(findings.flatMap((f) => f.triggeredRuleIds));

    expect(triggeredRules.has("QR-001")).toBe(true); // fast
    expect(triggeredRules.has("QR-002")).toBe(true); // secure
    expect(triggeredRules.has("QR-003")).toBe(true); // user-friendly
    expect(triggeredRules.has("QR-004")).toBe(true); // scalable
    expect(triggeredRules.has("QR-006")).toBe(true); // missing AC
    expect(triggeredRules.has("QR-007")).toBe(true); // undefined actor
    expect(triggeredRules.has("QR-008")).toBe(true); // undefined action
    expect(triggeredRules.has("QR-009")).toBe(true); // undefined preconditions
    expect(triggeredRules.has("QR-010")).toBe(true); // undefined failure behaviour
    expect(triggeredRules.has("QR-011")).toBe(true); // undefined external interface
    expect(triggeredRules.has("QR-012")).toBe(true); // missing unit
    expect(triggeredRules.has("QR-014")).toBe(true); // unapproved AI assumption
    expect(triggeredRules.has("QR-016")).toBe(true); // etc.
    expect(triggeredRules.has("QR-020")).toBe(true); // missing sourceQuote on explicit req

    expect(ruleResults).toHaveLength(20);
    for (const f of findings) {
      expect(ExplainabilityPayloadSchema.safeParse(f).success).toBe(true);
      expect(f.origin).toBe("deterministic_rule_execution");
    }
  });

  it("avoids false positives on a well-defined, quantified requirement", () => {
    const rir = makeRir({
      requirements: [
        makeReq({
          id: "NFR-001",
          type: "non_functional",
          title: "Search Latency Target",
          description:
            "Search API p95 response latency must be <= 250 ms under 500 concurrent users.",
          constraints: [
            {
              id: "C-1",
              subject: "search_latency",
              category: "numeric",
              operator: "<=",
              value: 250,
              unit: "ms",
              rawText: "<= 250 ms",
            },
          ],
          acceptanceCriteria: [
            "Load test at 500 concurrent users achieves p95 latency <= 250 ms.",
          ],
        }),
      ],
    });

    const { findings } = evaluateQualityRules(rir);
    expect(findings).toHaveLength(0);
  });
});

describe("Conditional Security Rules Engine", () => {
  it("applies file-upload and payment rules ONLY when those capabilities exist", () => {
    const basicRir = makeRir({
      domain: "general_web",
      detectedCapabilities: ["user_authentication"],
    });
    const basicRes = evaluateSecurityRules(basicRir);
    const sr007Basic = basicRes.ruleResults.find((r) => r.ruleId === "SR-007");
    const sr009Basic = basicRes.ruleResults.find((r) => r.ruleId === "SR-009");
    expect(sr007Basic?.applicability).toBe("not_applicable");
    expect(sr009Basic?.applicability).toBe("not_applicable");

    const uploadPaymentRir = makeRir({
      domain: "ecommerce",
      detectedCapabilities: ["online_payment", "file_upload"],
      originalRequestText:
        "Customers pay online by card and upload custom artwork files.",
      requirements: [
        makeReq({
          id: "FR-001",
          title: "Online Card Checkout & Artwork Upload",
          description:
            "Customers pay online by card and upload custom artwork files.",
        }),
      ],
    });

    const upRes = evaluateSecurityRules(uploadPaymentRir);
    const sr007Up = upRes.ruleResults.find((r) => r.ruleId === "SR-007");
    const sr009Up = upRes.ruleResults.find((r) => r.ruleId === "SR-009");
    expect(sr007Up?.applicability).toBe("applicable");
    expect(sr007Up?.passed).toBe(false);
    expect(sr009Up?.applicability).toBe("applicable");
    expect(sr009Up?.passed).toBe(false);

    for (const f of upRes.findings) {
      expect(ExplainabilityPayloadSchema.safeParse(f).success).toBe(true);
      expect(f.limitations.toLowerCase()).toContain("unbuilt");
    }
  });

  it("produces zero security gap false positives on unsupported domains without software capabilities", () => {
    const rir = makeRir({
      domain: "unsupported",
      detectedCapabilities: [],
      originalRequestText: "Fabricate a mechanical aluminum bracket.",
      requirements: [
        makeReq({
          id: "FR-001",
          title: "Machine Bracket",
          description: "Mill aluminum bracket to 2mm tolerance.",
        }),
      ],
    });

    const { findings } = evaluateSecurityRules(rir);
    expect(findings).toHaveLength(0);
  });
});
