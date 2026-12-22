import { describe, expect, it } from "vitest";
import {
  assessRisks,
  calculateReadiness,
  compileToRIR,
  runFullVerification,
  summarizeRisks,
} from "@/core";
import { DEMO_SCENARIOS } from "@/types";

describe("Risk Engine (14 Categories & Stable riskKey)", () => {
  it("generates explainable likelihood * impact risks and preserves resolutionStatus by riskKey", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_a.rawText, null);
    const verification = runFullVerification(rir);
    const risks = assessRisks(rir, verification);

    expect(risks.length).toBeGreaterThanOrEqual(4);
    for (const r of risks) {
      expect(r.likelihood).toBeGreaterThanOrEqual(1);
      expect(r.likelihood).toBeLessThanOrEqual(5);
      expect(r.impact).toBeGreaterThanOrEqual(1);
      expect(r.impact).toBeLessThanOrEqual(5);
      expect(r.score).toBe(r.likelihood * r.impact);
      expect(r.riskKey).toContain("::");
      expect(r.scoringExplanation.formula).toContain("likelihood");
    }

    // Mark the first risk as mitigated and re-run assessRisks
    const updatedExisting = risks.map((r, idx) =>
      idx === 0 ? { ...r, resolutionStatus: "mitigated" as const } : r
    );
    const reAssessed = assessRisks(rir, verification, updatedExisting);
    const preserved = reAssessed.find(
      (r) => r.riskKey === updatedExisting[0]!.riskKey
    );
    expect(preserved?.resolutionStatus).toBe("mitigated");

    const summary = summarizeRisks(reAssessed);
    expect(summary.totalRisks).toBe(reAssessed.length);
    expect(summary.resolvedOrMitigatedRisks).toBeGreaterThanOrEqual(1);
  });

  it("produces healthcare privacy and compliance uncertainty risks on Scenario B", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_b.rawText, null);
    const verification = runFullVerification(rir);
    const risks = assessRisks(rir, verification);
    const categories = new Set(risks.map((r) => r.category));
    expect(categories.has("privacy")).toBe(true);
    expect(categories.has("compliance_uncertainty")).toBe(true);
  });
});

describe("Readiness Scorer & Hard Caps", () => {
  it("caps readiness at <= 45 when unresolved critical contradictions exist (Scenarios A & C)", () => {
    for (const scenario of [
      DEMO_SCENARIOS.scenario_a,
      DEMO_SCENARIOS.scenario_c,
    ]) {
      const rir = compileToRIR(scenario.rawText, null);
      // Even if all requirements were manually marked approved, contradiction cap still holds
      for (const req of rir.requirements) {
        req.approvalStatus = "approved";
      }
      const verification = runFullVerification(rir);
      const risks = assessRisks(rir, verification);
      const readiness = calculateReadiness(rir, verification, risks);

      expect(readiness.isHeuristicAssessment).toBe(true);
      expect(readiness.totalScore).toBeLessThanOrEqual(45);
      expect(readiness.capApplied).not.toBeNull();
      expect(readiness.capApplied?.cappedAt).toBe(45);
      expect(readiness.status).toBe("not_ready");
    }
  });

  it("caps readiness at <= 60 when circular dependency cycles exist (Scenario D)", () => {
    const rir = compileToRIR(DEMO_SCENARIOS.scenario_d.rawText, null);
    for (const req of rir.requirements) {
      req.approvalStatus = "approved";
      req.acceptanceCriteria = ["Approved flow verified."];
    }
    const verification = runFullVerification(rir);
    const risks = assessRisks(rir, verification);
    const readiness = calculateReadiness(rir, verification, risks);

    expect(readiness.totalScore).toBeLessThanOrEqual(60);
    expect(readiness.capApplied?.cappedAt).toBe(60);
    expect(readiness.status).not.toBe("ready_for_build");
  });
});
