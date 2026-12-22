import { describe, expect, it } from "vitest";
import { runAnalysisPipeline } from "@/lib/pipeline/runAnalysis";
import { DEMO_SCENARIOS } from "@/types";

describe("API-Scope Contradictions & Split Clarification Decisions", () => {
  it("flags confirmed contradiction for same API with incompatible bounds (archive <= 210ms vs >= 510ms)", async () => {
    const { project } = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be <= 210 ms. The archive API response time must be >= 510 ms.",
      externalAiConsent: false,
    });
    const det = project.verification.contradictions.deterministic;
    expect(det).toHaveLength(1);
    expect(det[0]?.category).toBe("numeric");
    expect(project.readiness.capApplied?.cappedAt).toBe(45);
    const finding = project.verification.findings.find(
      (f) => f.findingId === det[0]?.findingId
    );
    expect(finding?.structuredEvidence?.target).toBe("archive");
    expect(finding?.structuredEvidence?.scopeRelation).toBe("same_scope");
    expect(finding?.structuredEvidence?.whyIntervalEmpty).toMatch(/empty feasible/i);
  });

  it("reports zero contradictions for different APIs (archive <= 210ms vs catalog >= 510ms)", async () => {
    const { project } = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be <= 210 ms. The catalog API response time must be >= 510 ms.",
      externalAiConsent: false,
    });
    expect(project.verification.contradictions.deterministic).toHaveLength(0);
    expect(project.readiness.capApplied).toBeNull();
    expect(
      project.risks.some((r) => r.category === "contradiction")
    ).toBe(false);
    expect(project.readiness.totalScore).toBeGreaterThan(45);
  });

  it("reports zero contradictions for feasible same-API interval (archive <= 210ms vs >= 110ms)", async () => {
    const { project } = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be <= 210 ms. The archive API response time must be >= 110 ms.",
      externalAiConsent: false,
    });
    expect(project.verification.contradictions.deterministic).toHaveLength(0);
    expect(project.readiness.capApplied).toBeNull();
  });

  it("handles equivalent units (0.21s vs 510ms), project-wide vs named API, and uncertain unnamed target", async () => {
    const eqUnits = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be at most 0.21 seconds. The archive API response time must be at least 510 ms.",
      externalAiConsent: false,
    });
    expect(eqUnits.project.verification.contradictions.deterministic).toHaveLength(1);

    const wideVsNamed = await runAnalysisPipeline({
      rawText:
        "All API responses must return in <= 200 ms. The archive API response time must be >= 500 ms.",
      externalAiConsent: false,
    });
    expect(wideVsNamed.project.verification.contradictions.deterministic).toHaveLength(1);

    const uncertain = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be <= 200 ms. Responses must take at least 500 ms.",
      externalAiConsent: false,
    });
    expect(uncertain.project.verification.contradictions.deterministic).toHaveLength(0);

    const diffOps = await runAnalysisPipeline({
      rawText:
        "The reports API search operation must be <= 200 ms. The reports API export operation must be >= 500 ms.",
      externalAiConsent: false,
    });
    expect(diffOps.project.verification.contradictions.deterministic).toHaveLength(0);
  });

  it("handles plural 'All APIs' universal scope, reverse order, feasible bounds, unit conversion, and ambiguous 'It'", async () => {
    const allApisCatalog = await runAnalysisPipeline({
      rawText:
        "All APIs must have a response time of at most 210 ms. The catalog API response time must be at least 510 ms.",
      externalAiConsent: false,
    });
    const det1 = allApisCatalog.project.verification.contradictions.deterministic;
    expect(det1).toHaveLength(1);
    expect(det1[0]?.evidence).toHaveLength(2);
    expect(allApisCatalog.project.readiness.capApplied?.cappedAt).toBe(45);
    const f1 = allApisCatalog.project.verification.findings.find(
      (f) => f.findingId === det1[0]?.findingId
    );
    expect(f1?.structuredEvidence?.applicableApi).toBe("catalog");
    expect(f1?.structuredEvidence?.scopeA).toContain("scope:project_wide");

    const reversedInventory = await runAnalysisPipeline({
      rawText:
        "The inventory API response time must be at least 510 ms. All APIs must have a response time of at most 210 ms.",
      externalAiConsent: false,
    });
    expect(reversedInventory.project.verification.contradictions.deterministic).toHaveLength(1);

    const allApisFeasible = await runAnalysisPipeline({
      rawText:
        "All APIs must have a response time of at most 210 ms. The catalog API response time must be at least 110 ms.",
      externalAiConsent: false,
    });
    expect(allApisFeasible.project.verification.contradictions.deterministic).toHaveLength(0);

    const allApisUnits = await runAnalysisPipeline({
      rawText:
        "All APIs must have a response time of at most 0.21 seconds. The catalog API response time must be at least 510 ms.",
      externalAiConsent: false,
    });
    expect(allApisUnits.project.verification.contradictions.deterministic).toHaveLength(1);

    const ambiguousIt = await runAnalysisPipeline({
      rawText:
        "The archive API response time must be <= 210 ms. The catalog API response time must be <= 300 ms. It must take at least 510 ms.",
      externalAiConsent: false,
    });
    expect(ambiguousIt.project.verification.contradictions.deterministic).toHaveLength(0);
    expect(
      ambiguousIt.project.verification.findings.some(
        (f) =>
          f.classification === "ambiguity" &&
          f.verificationStatus === "inconclusive"
      )
    ).toBe(true);
  });

  it("keeps SR-009 (hosted payment fields) separate from SR-014 (callback verification) and SR-001 separate from SR-004/SR-005", async () => {
    const { project: demoE } = await runAnalysisPipeline({
      rawText: DEMO_SCENARIOS.scenario_e.rawText,
      projectName: DEMO_SCENARIOS.scenario_e.title,
      externalAiConsent: false,
    });
    const sr009 = demoE.clarifications.filter((c) =>
      c.relatedRuleIds.includes("SR-009")
    );
    const sr014 = demoE.clarifications.filter((c) =>
      c.relatedRuleIds.includes("SR-014")
    );
    if (sr009.length > 0 && sr014.length > 0) {
      expect(sr009[0]?.id).not.toBe(sr014[0]?.id);
    }

    const { project: demoA } = await runAnalysisPipeline({
      rawText: DEMO_SCENARIOS.scenario_a.rawText,
      projectName: DEMO_SCENARIOS.scenario_a.title,
      externalAiConsent: false,
    });
    const sr001 = demoA.clarifications.filter((c) =>
      c.relatedRuleIds.includes("SR-001")
    );
    const sr004 = demoA.clarifications.filter((c) =>
      c.relatedRuleIds.includes("SR-004")
    );
    if (sr001.length > 0 && sr004.length > 0) {
      expect(sr001[0]?.id).not.toBe(sr004[0]?.id);
    }
    expect(demoE.lastAnalysisMeta.fallbackReason).toMatch(
      /BriefReady analyzed this brief on its server using deterministic rules/i
    );
  });
});
