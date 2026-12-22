import { describe, expect, it } from "vitest";
import { BENCHMARK_CASES, BenchmarkCaseSchema } from "./cases";
import { runBenchmarkSuite } from "./evaluator";

describe("R12 Benchmark Dataset & Comparative Evaluator", () => {
  it("validates all 20 benchmark cases (BM-01..BM-20) and covers all 10 required categories", () => {
    expect(BENCHMARK_CASES).toHaveLength(20);
    const ids = new Set<string>();
    const categories = new Set<string>();

    for (const bmCase of BENCHMARK_CASES) {
      const parsed = BenchmarkCaseSchema.parse(bmCase);
      expect(ids.has(parsed.id)).toBe(false);
      ids.add(parsed.id);
      categories.add(parsed.category);
    }

    expect(categories).toEqual(
      new Set([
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
      ])
    );
  });

  it("executes Approach B deterministically across all 20 cases with 100% repeatability and zero fabricated Approach A outputs", async () => {
    const report = await runBenchmarkSuite("deterministic");

    expect(report.datasetSize).toBe(20);
    expect(report.approachB.status).toBe("EXECUTED");
    expect(report.approachB.casesEvaluated).toBe(20);
    expect(report.approachB.metrics).not.toBeNull();

    const metrics = report.approachB.metrics!;
    expect(metrics.repeatability).toBe(1);
    expect(metrics.domainAccuracy).toBe(1);
    expect(metrics.recall).toBe(1);
    expect(metrics.falsePositiveRate).toBe(0);
    expect(metrics.evidenceCoverage).toBe(1);
    expect(metrics.counterexampleValidity).toBe(1);
    expect(metrics.totalApiRequests).toBe(0);

    // Approach A must NEVER fabricate LLM outputs when running without live keys/mode
    expect(report.approachA.status).toBe("SKIPPED_NO_API_KEYS");
    expect(report.approachA.metrics).toBeNull();
  });

  it("confirms zero false-positive domain gaps, contradictions, or cycles on well-defined and unsupported cases", async () => {
    const report = await runBenchmarkSuite("deterministic");

    const wellDefinedIds = new Set(["BM-15", "BM-16", "BM-17"]);
    for (const res of report.approachB.caseResults) {
      if (wellDefinedIds.has(res.caseId)) {
        expect(res.forbiddenTriggered, `${res.caseId} forbidden`).toEqual([]);
        expect(res.cycleCountMatched, `${res.caseId} cycles`).toBe(true);
        expect(
          res.contradictionCountMatched,
          `${res.caseId} contradictions`
        ).toBe(true);
      }
      if (res.caseId === "BM-18" || res.caseId === "BM-19") {
        expect(res.predictedDomain).toBe("unsupported");
        expect(res.forbiddenTriggered).toEqual([]);
        expect(res.predictedClassifications).not.toContain("domain_gap");
        expect(res.predictedClassifications).not.toContain("missing_decision");
      }
    }
  });
});
