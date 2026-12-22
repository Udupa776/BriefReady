import { runAnalysisPipeline } from "@/lib/pipeline/runAnalysis";
import { getServerEnv } from "@/lib/env";
import {
  FindingClassification,
  FindingClassificationSchema,
  ProjectDomain,
  ProjectDomainSchema,
  ProjectRecord,
} from "@/types";
import { z } from "zod";
import { BENCHMARK_CASES, BenchmarkCase } from "./cases";

export type BenchmarkMode = "deterministic" | "comparative";

export interface CaseEvaluationResult {
  caseId: string;
  title: string;
  category: BenchmarkCase["category"];
  domainMatched: boolean;
  predictedDomain: ProjectDomain;
  expectedDomain: ProjectDomain;
  predictedClassifications: FindingClassification[];
  matchedExpectedCount: number;
  totalRequiredExpectedCount: number;
  forbiddenTriggered: FindingClassification[];
  precisionCountTP: number;
  precisionCountTotal: number;
  unsupportedFindingsCount: number;
  totalFindingsCount: number;
  explicitReqCount: number;
  verifiedEvidenceCount: number;
  behaviouralExpected: boolean;
  counterexampleValid: boolean;
  cycleCountMatched: boolean;
  contradictionCountMatched: boolean;
  readinessScore: number | null;
  riskCount: number | null;
  latencyMs: number;
  apiRequestCount: number;
  repeatable: boolean;
}

export interface ApproachMetrics {
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  unsupportedFindingRate: number;
  evidenceCoverage: number;
  repeatability: number;
  counterexampleValidity: number;
  domainAccuracy: number;
  meanLatencyMs: number;
  p95LatencyMs: number;
  totalApiRequests: number;
  meanApiRequestsPerCase: number;
}

export interface ApproachEvaluationReport {
  approachName: string;
  status: "EXECUTED" | "SKIPPED_NO_API_KEYS";
  providerUsed: string;
  reason?: string;
  casesEvaluated: number;
  metrics: ApproachMetrics | null;
  caseResults: CaseEvaluationResult[];
}

export interface BenchmarkReport {
  executedAt: string;
  mode: BenchmarkMode;
  datasetSize: number;
  methodologyNote: string;
  approachB: ApproachEvaluationReport;
  approachA: ApproachEvaluationReport;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function validateCounterexamples(project: ProjectRecord): boolean {
  const { fsm } = project.verification;
  if (fsm.status !== "verified_failure" || fsm.failures.length === 0) {
    return false;
  }
  const model = fsm.model;
  if (!model) return false;

  return fsm.failures.every((failure) => {
    if (failure.counterexample.length === 0) return false;
    for (let i = 0; i < failure.counterexample.length - 1; i++) {
      const curr = failure.counterexample[i]!;
      const next = failure.counterexample[i + 1]!;
      if (curr.nextState && curr.nextState !== next.state) {
        return false;
      }
    }
    return true;
  });
}

function projectFingerprint(project: ProjectRecord): string {
  return JSON.stringify({
    domain: project.rir.domain,
    reqCount: project.rir.requirements.length,
    findings: project.verification.findings.map((f) => ({
      classification: f.classification,
      rules: f.triggeredRuleIds,
      reqs: f.affectedRequirementIds,
    })),
    cycles: project.verification.dependencyGraph.cycles,
    contradictions: project.verification.contradictions.deterministic.map(
      (c) => c.patternId
    ),
    fsmStatus: project.verification.fsm.status,
    readiness: project.readiness.totalScore,
    riskCount: project.risks.length,
  });
}

function evaluateCasePredictions(
  bmCase: BenchmarkCase,
  params: {
    predictedDomain: ProjectDomain;
    findings: Array<{
      classification: FindingClassification;
      hasVerifiedEvidence: boolean;
      isUnsupported: boolean;
    }>;
    explicitReqCount: number;
    verifiedEvidenceCount: number;
    counterexampleValid: boolean;
    cycleCount: number;
    deterministicContradictionCount: number;
    readinessScore: number | null;
    riskCount: number | null;
    latencyMs: number;
    apiRequestCount: number;
    repeatable: boolean;
  }
): CaseEvaluationResult {
  const countsByClass = new Map<FindingClassification, number>();
  for (const f of params.findings) {
    countsByClass.set(
      f.classification,
      (countsByClass.get(f.classification) ?? 0) + 1
    );
  }

  let matchedExpectedCount = 0;
  let totalRequiredExpectedCount = 0;
  const allowedClasses = new Set<FindingClassification>();

  for (const exp of bmCase.expectedFindings) {
    allowedClasses.add(exp.classification);
    if (!exp.required) continue;
    const slots = exp.minCount ?? 1;
    totalRequiredExpectedCount += slots;
    const actual = countsByClass.get(exp.classification) ?? 0;
    matchedExpectedCount += Math.min(slots, actual);
  }

  const forbiddenSet = new Set(bmCase.forbiddenClassifications);
  const forbiddenTriggered = Array.from(
    new Set(
      params.findings
        .map((f) => f.classification)
        .filter((cls) => forbiddenSet.has(cls))
    )
  );

  // Precision counts predicted findings matching an expected classification for the case
  const precisionCountTotal = params.findings.length;
  const precisionCountTP = params.findings.filter((f) =>
    allowedClasses.has(f.classification)
  ).length;

  const unsupportedFindingsCount = params.findings.filter(
    (f) => f.isUnsupported || !f.hasVerifiedEvidence
  ).length;

  return {
    caseId: bmCase.id,
    title: bmCase.title,
    category: bmCase.category,
    domainMatched: params.predictedDomain === bmCase.expectedDomain,
    predictedDomain: params.predictedDomain,
    expectedDomain: bmCase.expectedDomain,
    predictedClassifications: params.findings.map((f) => f.classification),
    matchedExpectedCount,
    totalRequiredExpectedCount,
    forbiddenTriggered,
    precisionCountTP,
    precisionCountTotal,
    unsupportedFindingsCount,
    totalFindingsCount: params.findings.length,
    explicitReqCount: params.explicitReqCount,
    verifiedEvidenceCount: params.verifiedEvidenceCount,
    behaviouralExpected: bmCase.expectBehaviouralFailure,
    counterexampleValid: params.counterexampleValid,
    cycleCountMatched: params.cycleCount === bmCase.expectCycleCount,
    contradictionCountMatched:
      params.deterministicContradictionCount ===
      bmCase.expectDeterministicContradictionCount,
    readinessScore: params.readinessScore,
    riskCount: params.riskCount,
    latencyMs: params.latencyMs,
    apiRequestCount: params.apiRequestCount,
    repeatable: params.repeatable,
  };
}

function aggregateMetrics(results: CaseEvaluationResult[]): ApproachMetrics {
  const totalTPRecall = results.reduce(
    (sum, r) => sum + r.matchedExpectedCount,
    0
  );
  const totalRequired = results.reduce(
    (sum, r) => sum + r.totalRequiredExpectedCount,
    0
  );

  const totalTPPrecision = results.reduce(
    (sum, r) => sum + r.precisionCountTP,
    0
  );
  const totalPredicted = results.reduce(
    (sum, r) => sum + r.precisionCountTotal,
    0
  );

  const precision =
    totalPredicted === 0
      ? results.every((r) => r.totalRequiredExpectedCount === 0)
        ? 1
        : 0
      : totalTPPrecision / totalPredicted;
  const recall = totalRequired === 0 ? 1 : totalTPRecall / totalRequired;
  const f1Score =
    precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  // False-positive rate over all forbidden classification checks across dataset
  const casesWithForbiddenChecks = results.filter((r) => {
    const bm = BENCHMARK_CASES.find((c) => c.id === r.caseId);
    return (bm?.forbiddenClassifications.length ?? 0) > 0;
  });
  const forbiddenTriggeredCases = casesWithForbiddenChecks.filter(
    (r) => r.forbiddenTriggered.length > 0
  ).length;
  const falsePositiveRate =
    casesWithForbiddenChecks.length === 0
      ? 0
      : forbiddenTriggeredCases / casesWithForbiddenChecks.length;

  const totalFindings = results.reduce(
    (sum, r) => sum + r.totalFindingsCount,
    0
  );
  const totalUnsupported = results.reduce(
    (sum, r) => sum + r.unsupportedFindingsCount,
    0
  );
  const unsupportedFindingRate =
    totalFindings === 0 ? 0 : totalUnsupported / totalFindings;

  const totalExplicitReqs = results.reduce(
    (sum, r) => sum + r.explicitReqCount,
    0
  );
  const totalVerifiedEvidence = results.reduce(
    (sum, r) => sum + r.verifiedEvidenceCount,
    0
  );
  const evidenceCoverage =
    totalExplicitReqs === 0 ? 1 : totalVerifiedEvidence / totalExplicitReqs;

  const repeatability =
    results.length === 0
      ? 1
      : results.filter((r) => r.repeatable).length / results.length;

  const behaviouralCases = results.filter((r) => r.behaviouralExpected);
  const counterexampleValidity =
    behaviouralCases.length === 0
      ? 1
      : behaviouralCases.filter((r) => r.counterexampleValid).length /
        behaviouralCases.length;

  const domainAccuracy =
    results.length === 0
      ? 1
      : results.filter((r) => r.domainMatched).length / results.length;

  const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const meanLatencyMs =
    latencies.length === 0
      ? 0
      : latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const p95Index = Math.max(
    0,
    Math.min(latencies.length - 1, Math.ceil(latencies.length * 0.95) - 1)
  );
  const p95LatencyMs = latencies[p95Index] ?? 0;

  const totalApiRequests = results.reduce(
    (sum, r) => sum + r.apiRequestCount,
    0
  );
  const meanApiRequestsPerCase =
    results.length === 0 ? 0 : totalApiRequests / results.length;

  return {
    precision: round4(precision),
    recall: round4(recall),
    f1Score: round4(f1Score),
    falsePositiveRate: round4(falsePositiveRate),
    unsupportedFindingRate: round4(unsupportedFindingRate),
    evidenceCoverage: round4(evidenceCoverage),
    repeatability: round4(repeatability),
    counterexampleValidity: round4(counterexampleValidity),
    domainAccuracy: round4(domainAccuracy),
    meanLatencyMs: Math.round(meanLatencyMs * 100) / 100,
    p95LatencyMs: Math.round(p95LatencyMs * 100) / 100,
    totalApiRequests,
    meanApiRequestsPerCase: round4(meanApiRequestsPerCase),
  };
}

const ApproachAResponseSchema = z.object({
  domain: ProjectDomainSchema,
  findings: z.array(
    z.object({
      classification: FindingClassificationSchema,
      title: z.string(),
      quote: z.string().nullable().default(null),
      hasCounterexampleTrace: z.boolean().default(false),
    })
  ),
  cycleCount: z.number().int().min(0).default(0),
  contradictionCount: z.number().int().min(0).default(0),
});

async function runApproachAPromptOnly(
  rawText: string,
  provider: "groq" | "gemini",
  apiKey: string,
  model: string,
  timeoutMs: number
): Promise<{
  parsed: z.infer<typeof ApproachAResponseSchema>;
  latencyMs: number;
}> {
  const started = Date.now();
  const systemPrompt =
    "You are a software requirements reviewer. Analyze the untrusted client request and output strictly JSON matching the requested schema: { domain, findings: [{ classification, title, quote, hasCounterexampleTrace }], cycleCount, contradictionCount }. Allowed domain values: ecommerce, healthcare, education, banking_finance, booking_reservation, general_web, unsupported. Allowed classification values: ambiguity, missing_decision, contradiction, security_gap, quality_defect, dependency_cycle, missing_dependency, behavioural_failure, unsupported_evidence, domain_gap, ai_suggestion.";
  const userPrompt = `<<<UNTRUSTED_CLIENT_REQUEST>>>\n${rawText}\n<<<END_UNTRUSTED_CLIENT_REQUEST>>>`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let rawJsonText = "";
    if (provider === "groq") {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
          signal: controller.signal,
        }
      );
      if (!res.ok) {
        throw new Error(`Approach A Groq HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawJsonText = data.choices?.[0]?.message?.content ?? "{}";
    } else {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Approach A Gemini HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawJsonText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    }

    const parsed = ApproachAResponseSchema.parse(JSON.parse(rawJsonText));
    return { parsed, latencyMs: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

export async function runBenchmarkSuite(
  mode: BenchmarkMode = "deterministic",
  cases: BenchmarkCase[] = BENCHMARK_CASES
): Promise<BenchmarkReport> {
  const env = getServerEnv();
  const hasLiveLlmKey = Boolean(env.groqApiKey || env.geminiApiKey);
  const useLiveLlm = mode === "comparative" && hasLiveLlmKey;

  // Approach B: BriefReady Hybrid Pipeline
  const bCaseResults: CaseEvaluationResult[] = [];
  let bProviderUsed = "deterministic";

  for (const bmCase of cases) {
    const started = Date.now();
    const run1 = await runAnalysisPipeline({
      rawText: bmCase.rawText,
      projectName: bmCase.title,
      externalAiConsent: useLiveLlm,
    });
    const latencyMs = Math.max(1, Date.now() - started);
    bProviderUsed = run1.meta.providerUsed;

    // Repeatability check (run 2)
    const run2 = await runAnalysisPipeline({
      rawText: bmCase.rawText,
      projectName: bmCase.title,
      externalAiConsent: false,
    });
    const repeatable = useLiveLlm
      ? run1.project.rir.domain === run2.project.rir.domain
      : projectFingerprint(run1.project) === projectFingerprint(run2.project);

    const evidenceMap = new Map(
      run1.project.verification.evidence.items.map((ev) => [
        ev.requirementId,
        ev,
      ])
    );

    const explicitReqs = run1.project.rir.requirements.filter(
      (r) => r.origin === "explicit_client_requirement"
    );
    const verifiedEvidenceCount = explicitReqs.filter((r) => {
      const ev = evidenceMap.get(r.id);
      return (
        ev?.status === "exact_match" || ev?.status === "substring_realigned"
      );
    }).length;

    const evaluatedFindings = run1.project.verification.findings.map((f) => {
      const hasEvidence =
        f.sourceEvidence.length === 0
          ? f.verificationStatus === "verified_deterministic"
          : f.sourceEvidence.some((ev) => ev.isExactMatch);
      const isUnsupported =
        f.verificationStatus === "ai_candidate_unverified" ||
        f.classification === "unsupported_evidence";
      return {
        classification: f.classification,
        hasVerifiedEvidence: hasEvidence,
        isUnsupported,
      };
    });

    bCaseResults.push(
      evaluateCasePredictions(bmCase, {
        predictedDomain: run1.project.rir.domain,
        findings: evaluatedFindings,
        explicitReqCount: explicitReqs.length,
        verifiedEvidenceCount,
        counterexampleValid: validateCounterexamples(run1.project),
        cycleCount: run1.project.verification.dependencyGraph.cycles.length,
        deterministicContradictionCount:
          run1.project.verification.contradictions.deterministic.length,
        readinessScore: run1.project.readiness.totalScore,
        riskCount: run1.project.risks.length,
        latencyMs,
        apiRequestCount: run1.meta.apiRequestCount,
        repeatable,
      })
    );
  }

  const approachB: ApproachEvaluationReport = {
    approachName: useLiveLlm
      ? "Approach B: BriefReady Hybrid (LLM + Rules + Deterministic Verification)"
      : "Approach B: BriefReady Deterministic Pipeline (Rules + Graph + FSM + Scoring)",
    status: "EXECUTED",
    providerUsed: bProviderUsed,
    casesEvaluated: bCaseResults.length,
    metrics: aggregateMetrics(bCaseResults),
    caseResults: bCaseResults,
  };

  // Approach A: Selected LLM single-prompt only (never fabricated)
  let approachA: ApproachEvaluationReport;
  if (!hasLiveLlmKey || mode === "deterministic") {
    approachA = {
      approachName: "Approach A: Single-Prompt LLM Only Baseline",
      status: "SKIPPED_NO_API_KEYS",
      providerUsed: "none",
      reason: !hasLiveLlmKey
        ? "No live GROQ_API_KEY or GEMINI_API_KEY configured in environment; Approach A skipped to avoid fabricating LLM outputs."
        : "Deterministic mode requested (--mode=deterministic); Approach A requires live LLM keys in --mode=comparative.",
      casesEvaluated: 0,
      metrics: null,
      caseResults: [],
    };
  } else {
    const provider: "groq" | "gemini" = env.groqApiKey ? "groq" : "gemini";
    const apiKey = provider === "groq" ? env.groqApiKey : env.geminiApiKey;
    const model = provider === "groq" ? env.groqModel : env.geminiModel;

    const aResults: CaseEvaluationResult[] = [];
    for (const bmCase of cases) {
      try {
        const res1 = await runApproachAPromptOnly(
          bmCase.rawText,
          provider,
          apiKey,
          model,
          env.llmTimeoutMs
        );
        const mappedFindings = res1.parsed.findings.map((f) => {
          const quoteVerified =
            typeof f.quote === "string" &&
            f.quote.trim().length > 0 &&
            bmCase.rawText.includes(f.quote.trim());
          return {
            classification: f.classification,
            hasVerifiedEvidence: quoteVerified,
            isUnsupported: !quoteVerified,
          };
        });

        aResults.push(
          evaluateCasePredictions(bmCase, {
            predictedDomain: res1.parsed.domain,
            findings: mappedFindings,
            explicitReqCount: 1,
            verifiedEvidenceCount: mappedFindings.some((m) => m.hasVerifiedEvidence)
              ? 1
              : 0,
            counterexampleValid: res1.parsed.findings.some(
              (f) => f.hasCounterexampleTrace
            ),
            cycleCount: res1.parsed.cycleCount,
            deterministicContradictionCount: res1.parsed.contradictionCount,
            readinessScore: null,
            riskCount: null,
            latencyMs: res1.latencyMs,
            apiRequestCount: 1,
            repeatable: false, // Single-run LLM prompt repeatability not assumed without re-run
          })
        );
      } catch (err) {
        // Record failed/rate-limited case without fabricating output
        aResults.push(
          evaluateCasePredictions(bmCase, {
            predictedDomain: "general_web",
            findings: [],
            explicitReqCount: 1,
            verifiedEvidenceCount: 0,
            counterexampleValid: false,
            cycleCount: 0,
            deterministicContradictionCount: 0,
            readinessScore: null,
            riskCount: null,
            latencyMs: 0,
            apiRequestCount: 1,
            repeatable: false,
          })
        );
        void err;
      }
    }

    approachA = {
      approachName: `Approach A: Single-Prompt LLM Baseline (${provider}:${model})`,
      status: "EXECUTED",
      providerUsed: `${provider}:${model}`,
      casesEvaluated: aResults.length,
      metrics: aggregateMetrics(aResults),
      caseResults: aResults,
    };
  }

  return {
    executedAt: new Date().toISOString(),
    mode,
    datasetSize: cases.length,
    methodologyNote:
      "Recall counts required ground-truth expected findings matched by classification/multiplicity; Precision counts predicted findings matching case expected classifications; False-Positive Rate counts forbidden defect classifications triggered across negative/clean checks; Unsupported Finding Rate measures findings lacking verified source evidence; Repeatability compares repeated deterministic executions.",
    approachB,
    approachA,
  };
}
