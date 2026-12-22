import { describe, expect, it } from "vitest";
import {
  compileToRIR,
  locateSourceQuote,
  scanVagueTerms,
  segmentText,
} from "@/core";
import { DEMO_SCENARIOS, type LLMExtractionResult } from "@/types";

describe("segmentText", () => {
  it("returns empty array for empty or whitespace-only input", () => {
    expect(segmentText("")).toEqual([]);
    expect(segmentText("   \n\t  ")).toEqual([]);
  });

  it("preserves abbreviations and decimals while splitting sentences and deduplicating", () => {
    const input =
      "Dr. Smith requires 99.9% uptime (e.g. multi-region failover). Users must sign in. Users must sign in.";
    const segments = segmentText(input);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toContain("99.9%");
    expect(segments[0]).toContain("Dr. Smith");
    expect(segments[1]).toBe("Users must sign in.");
  });

  it("strips bullet and numbered list prefixes", () => {
    const input = "- Users register with email\n1. Admins review logs";
    const segments = segmentText(input);
    expect(segments).toEqual([
      "Users register with email",
      "Admins review logs",
    ]);
  });
});

describe("locateSourceQuote", () => {
  it("returns exact UTF-16 slice offsets matching rawText.slice(start, end)", () => {
    const raw = "First clause. All API responses must be <= 200ms under normal traffic.";
    const quote = "All API responses must be <= 200ms under normal traffic.";
    const loc = locateSourceQuote(raw, quote);
    expect(loc.start).not.toBeNull();
    expect(loc.end).not.toBeNull();
    expect(loc.isExact).toBe(true);
    expect(loc.matchedQuote).toBe(quote);
    expect(raw.slice(loc.start!, loc.end!)).toBe(loc.matchedQuote);
  });

  it("uses cursorHint to disambiguate repeated substrings", () => {
    const raw = "Must be fast. Checkout must be fast.";
    const first = locateSourceQuote(raw, "fast", 0);
    const second = locateSourceQuote(raw, "fast", (first.end ?? 0) + 1);
    expect(first.start).toBe(8);
    expect(second.start).toBe(31);
    expect(raw.slice(second.start!, second.end!)).toBe("fast");
  });

  it("returns null offsets when quote does not exist", () => {
    const loc = locateSourceQuote("Simple portal.", "Nonexistent blockchain requirement");
    expect(loc).toEqual({
      start: null,
      end: null,
      matchedQuote: null,
      isExact: false,
    });
  });
});

describe("compileToRIR", () => {
  it("compiles Scenario A deterministically with never-auto-approved status and FSM candidate", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_a.rawText, null);
    expect(rir.domain).toBe("ecommerce");
    expect(rir.detectedCapabilities).toContain("online_payment");
    expect(rir.detectedCapabilities).toContain("physical_shipping");
    expect(rir.requirements.length).toBeGreaterThanOrEqual(3);
    expect(rir.requirements.every((r) => r.approvalStatus === "unreviewed")).toBe(
      true
    );
    expect(rir.fsmCandidate).not.toBeNull();

    // Exact source offset invariant
    for (const req of rir.requirements) {
      if (req.sourceStartOffset !== null && req.sourceEndOffset !== null) {
        expect(
          rir.originalRequestText.slice(
            req.sourceStartOffset,
            req.sourceEndOffset
          )
        ).toBe(req.sourceQuote);
      }
    }

    const vagueReq = rir.requirements.find((r) => r.status === "ambiguous");
    expect(vagueReq).toBeDefined();
    expect(vagueReq?.ambiguityDetails?.vagueTerms).toContain("fast");
    expect(vagueReq?.ambiguityDetails?.vagueTerms).toContain("secure");
  });

  it("detects Scenario D cyclic labels (Requirement A -> B -> C -> A) deterministically", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_d.rawText, null);
    const reqA = rir.requirements.find((r) => /Requirement A/i.test(r.title));
    const reqB = rir.requirements.find((r) => /Requirement B/i.test(r.title));
    const reqC = rir.requirements.find((r) => /Requirement C/i.test(r.title));

    expect(reqA).toBeDefined();
    expect(reqB).toBeDefined();
    expect(reqC).toBeDefined();
    expect(reqA?.dependencies).toContain(reqB!.id);
    expect(reqB?.dependencies).toContain(reqC!.id);
    expect(reqC?.dependencies).toContain(reqA!.id);
  });

  it("preserves explicit vs AI-inferred origin separation and maps tempIds when LLM extraction is supplied", () => {
    const raw = "Patients can book appointments online. The system must be reliable.";
    const extraction: LLMExtractionResult = {
      projectTitle: "Clinic Portal",
      summary: "Patient booking portal",
      domain: "healthcare",
      detectedCapabilities: ["appointment_booking", "phi_handling"],
      businessObjectives: ["Enable online booking"],
      targetUsers: ["Patients"],
      requirements: [
        {
          tempId: "T1",
          title: "Online Appointment Booking",
          description: "Patients can book appointments online.",
          category: "Scheduling",
          type: "functional",
          status: "confirmed",
          origin: "explicit_client_requirement",
          actor: "Patients",
          action: "book",
          object: "appointments",
          preconditions: [],
          postconditions: [],
          conditions: [],
          constraints: [],
          dependsOnTempIds: [],
          priority: "high",
          sourceQuote: "Patients can book appointments online.",
          acceptanceCriteria: ["Patient receives booking confirmation ID."],
          vagueTerms: [],
          whyAmbiguous: null,
          missingMeasurableInfo: [],
        },
        {
          tempId: "T2",
          title: "System Reliability",
          description: "The system must be reliable.",
          category: "Reliability",
          type: "non_functional",
          status: "ambiguous",
          origin: "explicit_client_requirement",
          actor: null,
          action: null,
          object: null,
          preconditions: [],
          postconditions: [],
          conditions: [],
          constraints: [],
          dependsOnTempIds: ["T1"],
          priority: "medium",
          sourceQuote: "The system must be reliable.",
          acceptanceCriteria: [],
          vagueTerms: ["reliable"],
          whyAmbiguous: "No uptime SLA specified",
          missingMeasurableInfo: ["Uptime percentage"],
        },
        {
          tempId: "T3",
          title: "Audit Trail Logging",
          description: "Assumed audit trail for booking actions.",
          category: "Security",
          type: "non_functional",
          status: "confirmed",
          origin: "ai_inferred_assumption",
          actor: "System",
          action: "log",
          object: "booking",
          preconditions: [],
          postconditions: [],
          conditions: [],
          constraints: [],
          dependsOnTempIds: ["T1"],
          priority: "medium",
          sourceQuote: null,
          acceptanceCriteria: [],
          vagueTerms: [],
          whyAmbiguous: null,
          missingMeasurableInfo: [],
        },
      ],
      assumptions: [
        { statement: "Audit log retained for 1 year", rationale: "Healthcare best practice" },
      ],
      deliverables: ["Booking UI"],
      semanticContradictionCandidates: [],
      extraGapSuggestions: [],
      fsmCandidate: null,
      initialClarifications: [],
    };

    const rir = compileToRIR(raw, extraction);
    expect(rir.requirements[0]?.id).toBe("FR-001");
    expect(rir.requirements[1]?.id).toBe("NFR-001");
    expect(rir.requirements[1]?.dependencies).toContain("FR-001");
    expect(rir.requirements[2]?.origin).toBe("ai_inferred_assumption");
    expect(rir.requirements.every((r) => r.approvalStatus === "unreviewed")).toBe(
      true
    );
  });

  it("scans canonical vague terms reliably", () => {
    expect(scanVagueTerms("Must be fast, secure, real-time, and easy to use.")).toEqual(
      expect.arrayContaining(["fast", "secure", "real-time", "easy to use"])
    );
  });
});
