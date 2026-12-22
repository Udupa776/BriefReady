import { describe, expect, it } from "vitest";
import {
  analyzeDependencyGraph,
  compileToRIR,
  detectDeterministicContradictions,
  runFullVerification,
  simulateInterpretations,
  verifyEvidence,
  verifyFSMBehaviour,
} from "@/core";
import { DEMO_SCENARIOS } from "@/types";

describe("Evidence Verifier", () => {
  it("flags unsupported quotations and verifies exact matches", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_b.rawText, null);
    // Tamper one requirement with a fabricated quote
    rir.requirements[0]!.sourceQuote = "Patients must authenticate with iris scan.";
    rir.requirements[0]!.sourceStartOffset = 0;
    rir.requirements[0]!.sourceEndOffset = 20;

    const result = verifyEvidence(rir);
    expect(result.unsupportedClaims).toBeGreaterThanOrEqual(1);
    expect(
      result.items.some((i) => i.status === "unsupported_quotation")
    ).toBe(true);
    expect(
      result.findings.some((f) => f.classification === "unsupported_evidence")
    ).toBe(true);
    expect(result.methodologyNote.toLowerCase()).toContain("semantic");
  });
});

describe("Deterministic Contradiction Detector", () => {
  it("detects Scenario A guest checkout vs mandatory verified login contradiction", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_a.rawText, null);
    const result = detectDeterministicContradictions(rir);
    expect(result.deterministic.length).toBeGreaterThanOrEqual(1);
    expect(result.deterministic[0]?.category).toBe("authentication");
    expect(result.deterministic[0]?.severity).toBe("critical");
    expect(result.findings[0]?.origin).toBe("constraint_verification");
    expect(result.findings[0]?.verificationStatus).toBe("verified_deterministic");
  });

  it("detects Scenario C numeric bound conflict (<= 200ms vs >= 500ms)", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_c.rawText, null);
    const result = detectDeterministicContradictions(rir);
    expect(result.deterministic.length).toBeGreaterThanOrEqual(1);
    expect(result.deterministic[0]?.category).toBe("numeric");
    expect(result.deterministic[0]?.severity).toBe("critical");
    expect(result.deterministic[0]?.patternId).toBe("CP-001");
  });

  it("normalizes seconds to milliseconds and catches 0.5s vs <= 200ms", () => {
    const rir = compileToRIR(
      "API responses must be <= 200ms. Reporting endpoints require >= 0.5s aggregation delay.",
      null
    );
    const result = detectDeterministicContradictions(rir);
    expect(result.deterministic.length).toBeGreaterThanOrEqual(1);
    expect(result.deterministic[0]?.category).toBe("numeric");
  });

  it("does not false-positive when numeric bounds overlap (<= 500ms and >= 100ms)", () => {
    const rir = compileToRIR(
      "API responses must be <= 500ms. Minimum processing window is >= 100ms.",
      null
    );
    const result = detectDeterministicContradictions(rir);
    expect(result.deterministic).toHaveLength(0);
  });
});

describe("Dependency Graph & 3-Color DFS", () => {
  it("detects Scenario D circular cycle A -> B -> C -> A", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_d.rawText, null);
    const graph = analyzeDependencyGraph(rir);
    expect(graph.cycles.length).toBeGreaterThanOrEqual(1);
    expect(graph.topologicalOrder).toBeNull();
    expect(
      graph.findings.some((f) => f.classification === "dependency_cycle")
    ).toBe(true);
    expect(graph.nodes.some((n) => n.inCycle)).toBe(true);
  });

  it("computes topological order, missing targets, and transitive impact for acyclic graphs", () => {
    const rir = compileToRIR("Build portal. Users login. Admins manage users.", null);
    const r0 = rir.requirements[0]!;
    const r1 = rir.requirements[1]!;
    const r2 = rir.requirements[2]!;
    r1.dependencies = [r0.id];
    r2.dependencies = [r1.id, "FR-999"];

    const graph = analyzeDependencyGraph(rir);
    expect(graph.cycles).toHaveLength(0);
    expect(graph.topologicalOrder).not.toBeNull();
    expect(graph.topologicalOrder!.indexOf(r0.id)).toBeLessThan(
      graph.topologicalOrder!.indexOf(r1.id)
    );
    expect(graph.missingDependencies).toEqual([
      { sourceId: r2.id, missingTargetId: "FR-999" },
    ]);
    expect(graph.impactMap[r0.id]).toEqual(
      expect.arrayContaining([r1.id, r2.id])
    );
  });
});

describe("Bounded FSM Verifier & Counterexamples", () => {
  it("generates reproducible blocked workflow counterexample on Scenario A", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_a.rawText, null);
    const fsm = verifyFSMBehaviour(rir);
    expect(fsm.status).toBe("verified_failure");
    expect(fsm.failures.length).toBeGreaterThanOrEqual(1);
    expect(fsm.failures[0]?.counterexample.length).toBeGreaterThanOrEqual(2);
    expect(
      fsm.findings.some((f) => f.classification === "behavioural_failure")
    ).toBe(true);
  });

  it("returns unsupported honestly when no FSM model exists", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_c.rawText, null);
    const fsm = verifyFSMBehaviour(rir);
    expect(fsm.status).toBe("unsupported");
    expect(fsm.failures).toHaveLength(0);
  });

  it("returns inconclusive honestly when FSM candidate lacks goal states or hits bounds", () => {
    const rir = compileToRIR("Simple app.", null);
    rir.fsmCandidate = {
      states: ["Start", "Next"],
      initialState: "Start",
      goalStates: [],
      transitions: [
        {
          id: "T1",
          from: "Start",
          event: "Go",
          to: "Next",
          guard: null,
          linkedRequirementId: null,
        },
      ],
      constraints: [],
    };
    const inconclusiveMissingGoal = verifyFSMBehaviour(rir);
    expect(inconclusiveMissingGoal.status).toBe("inconclusive");

    rir.fsmCandidate.goalStates = ["End"];
    rir.fsmCandidate.states.push("End");
    const bounded = verifyFSMBehaviour(rir, { maxStates: 1, maxDepth: 1 });
    expect(bounded.status).toBe("inconclusive");
    expect(bounded.bounds.truncated).toBe(true);
  });
});

describe("Interpretation Simulator & Full Verification", () => {
  it("produces strictly hypothetical interpretations for vague terms", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_e.rawText, null);
    const sim = simulateInterpretations(rir);
    expect(sim.isHypothetical).toBe(true);
    expect(sim.scenarios.length).toBeGreaterThanOrEqual(1);
    expect(sim.scenarios[0]?.interpretations.length).toBeGreaterThanOrEqual(2);
  });

  it("runs full verification across Scenario B (Healthcare) with KB rules", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_b.rawText, null);
    const report = runFullVerification(rir);
    expect(report.isVerificationStale).toBe(false);
    expect(report.coverage.domain).toBe("healthcare");
    expect(report.findings.length).toBeGreaterThan(0);
    expect(
      report.findings.some((f) => f.classification === "security_gap")
    ).toBe(true);
  });

  it("emits canonical KB capability slugs so DR-GW-001 is applicable on Scenario C", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_c.rawText, null);
    expect(rir.detectedCapabilities).toContain("role_based_access");
    const report = runFullVerification(rir);
    const notApplicableIds = report.coverage.buckets.notApplicableRules.map(
      (r) => r.ruleId
    );
    expect(notApplicableIds).not.toContain("DR-GW-001");
    expect(
      report.findings.some((f) => f.triggeredRuleIds.includes("DR-GW-001")) ||
        report.coverage.buckets.missingDecisionsUnderApplicableRules.some(
          (r) => r.ruleId === "DR-GW-001"
        ) ||
        report.coverage.buckets.potentiallyMissingRequirements.some(
          (r) => r.ruleId === "DR-GW-001"
        )
    ).toBe(true);
  });

  it("emits canonical KB capability slugs so DR-ED-002 and DR-ED-005 are applicable on Scenario F", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_f.rawText, null);
    expect(rir.domain).toBe("education");
    expect(rir.detectedCapabilities).toContain("course_enrollment");
    expect(rir.detectedCapabilities).toContain("minor_users");
    expect(rir.detectedCapabilities).toContain("role_based_access");

    const report = runFullVerification(rir);
    const allRuleOutcomes = [
      ...report.coverage.buckets.missingDecisionsUnderApplicableRules,
      ...report.coverage.buckets.potentiallyMissingRequirements,
    ];
    const applicableRuleIds = new Set(allRuleOutcomes.map((r) => r.ruleId));
    expect(applicableRuleIds.has("DR-ED-002")).toBe(true);
    expect(applicableRuleIds.has("DR-ED-005")).toBe(true);
  });
});
