import { BenchmarkMode, BenchmarkReport, runBenchmarkSuite } from "./evaluator";

function parseMode(argv: string[]): BenchmarkMode {
  for (const arg of argv) {
    if (arg === "--mode=comparative") return "comparative";
    if (arg === "--mode=deterministic") return "deterministic";
  }
  return "deterministic";
}

function formatMetricsTable(report: BenchmarkReport): string {
  const b = report.approachB.metrics;
  const a = report.approachA.metrics;

  const lines: string[] = [
    `# BriefReady R12 Benchmark Report`,
    `- **Executed At:** ${report.executedAt}`,
    `- **Mode:** ${report.mode}`,
    `- **Dataset Size:** ${report.datasetSize} manually reviewed cases (BM-01..BM-20)`,
    `- **Approach B Status:** ${report.approachB.status} (${report.approachB.providerUsed})`,
    `- **Approach A Status:** ${report.approachA.status}${report.approachA.reason ? ` — ${report.approachA.reason}` : ""}`,
    ``,
    `## Comparative Metrics`,
    `| Metric | Approach B (BriefReady) | Approach A (Prompt-Only LLM) |`,
    `| :--- | :--- | :--- |`,
  ];

  const fmt = (val: number | undefined, pct = false) => {
    if (val === undefined) return "SKIPPED_NO_API_KEYS";
    return pct ? `${(val * 100).toFixed(2)}%` : `${val}`;
  };

  lines.push(
    `| Precision | ${fmt(b?.precision, true)} | ${fmt(a?.precision, true)} |`,
    `| Recall | ${fmt(b?.recall, true)} | ${fmt(a?.recall, true)} |`,
    `| F1-Score | ${fmt(b?.f1Score, true)} | ${fmt(a?.f1Score, true)} |`,
    `| False-Positive Rate (Forbidden Checks) | ${fmt(b?.falsePositiveRate, true)} | ${fmt(a?.falsePositiveRate, true)} |`,
    `| Unsupported Finding Rate | ${fmt(b?.unsupportedFindingRate, true)} | ${fmt(a?.unsupportedFindingRate, true)} |`,
    `| Evidence Coverage | ${fmt(b?.evidenceCoverage, true)} | ${fmt(a?.evidenceCoverage, true)} |`,
    `| Repeatability | ${fmt(b?.repeatability, true)} | ${fmt(a?.repeatability, true)} |`,
    `| Counterexample Validity | ${fmt(b?.counterexampleValidity, true)} | ${fmt(a?.counterexampleValidity, true)} |`,
    `| Domain Accuracy | ${fmt(b?.domainAccuracy, true)} | ${fmt(a?.domainAccuracy, true)} |`,
    `| Mean Latency (ms) | ${fmt(b?.meanLatencyMs)} ms | ${a ? `${a.meanLatencyMs} ms` : "SKIPPED_NO_API_KEYS"} |`,
    `| P95 Latency (ms) | ${fmt(b?.p95LatencyMs)} ms | ${a ? `${a.p95LatencyMs} ms` : "SKIPPED_NO_API_KEYS"} |`,
    `| API Requests (Total / Per Case) | ${b ? `${b.totalApiRequests} / ${b.meanApiRequestsPerCase}` : "N/A"} | ${a ? `${a.totalApiRequests} / ${a.meanApiRequestsPerCase}` : "SKIPPED_NO_API_KEYS"} |`
  );

  lines.push(
    ``,
    `## Per-Case Summary (Approach B)`,
    `| ID | Category | Domain Match | Recall (Matched/Req) | Forbidden Triggered | Cycles | Contradictions | Counterexample | Readiness | Latency (ms) |`,
    `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`
  );

  for (const r of report.approachB.caseResults) {
    lines.push(
      `| ${r.caseId} | ${r.category} | ${r.domainMatched ? "PASS" : `FAIL (${r.predictedDomain})`} | ${r.matchedExpectedCount}/${r.totalRequiredExpectedCount} | ${r.forbiddenTriggered.length === 0 ? "0" : r.forbiddenTriggered.join(", ")} | ${r.cycleCountMatched ? "PASS" : "FAIL"} | ${r.contradictionCountMatched ? "PASS" : "FAIL"} | ${r.behaviouralExpected ? (r.counterexampleValid ? "VALID" : "INVALID") : "N/A"} | ${r.readinessScore ?? "N/A"} | ${r.latencyMs} |`
    );
  }

  return lines.join("\n");
}

async function main() {
  const mode = parseMode(process.argv.slice(2));
  const report = await runBenchmarkSuite(mode);

  console.log(formatMetricsTable(report));
  console.log("\n--- JSON REPORT ---");
  console.log(
    JSON.stringify(
      {
        executedAt: report.executedAt,
        mode: report.mode,
        datasetSize: report.datasetSize,
        methodologyNote: report.methodologyNote,
        approachB: {
          ...report.approachB,
          caseResults: report.approachB.caseResults.map((c) => ({
            caseId: c.caseId,
            category: c.category,
            domainMatched: c.domainMatched,
            matchedExpectedCount: c.matchedExpectedCount,
            totalRequiredExpectedCount: c.totalRequiredExpectedCount,
            forbiddenTriggered: c.forbiddenTriggered,
            cycleCountMatched: c.cycleCountMatched,
            contradictionCountMatched: c.contradictionCountMatched,
            counterexampleValid: c.counterexampleValid,
            readinessScore: c.readinessScore,
            latencyMs: c.latencyMs,
            apiRequestCount: c.apiRequestCount,
          })),
        },
        approachA: {
          approachName: report.approachA.approachName,
          status: report.approachA.status,
          providerUsed: report.approachA.providerUsed,
          reason: report.approachA.reason,
          casesEvaluated: report.approachA.casesEvaluated,
          metrics: report.approachA.metrics,
        },
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Benchmark execution failed:", err);
  process.exit(1);
});
