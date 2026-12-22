import {
  assessRisks,
  calculateReadiness,
  compileToRIR,
  generateBriefFromParts,
  runFullVerification,
} from "@/core";
import { redactSensitiveText } from "@/lib/security/redactor";
import { LLMProviderManager } from "@/lib/llm/manager";
import {
  AnalysisExecutionMeta,
  ClarificationQuestion,
  ContradictionDetail,
  ExplainabilityPayload,
  LLMExtractionResult,
  PriorityLevel,
  ProjectRecord,
  RIRDocument,
  RevisionSnapshot,
  SeverityLevel,
} from "@/types";

export interface RunAnalysisInput {
  rawText: string;
  projectName?: string;
  redactSensitiveData?: boolean;
  externalAiConsent?: boolean;
  manager?: LLMProviderManager;
}

export interface RunAnalysisOutput {
  project: ProjectRecord;
  meta: AnalysisExecutionMeta;
}

function severityToPriority(severity: SeverityLevel): PriorityLevel {
  if (severity === "critical") return "critical";
  if (severity === "high") return "high";
  if (severity === "medium") return "medium";
  return "low";
}

function classificationToGroup(
  classification: ExplainabilityPayload["classification"]
): string {
  switch (classification) {
    case "contradiction":
      return "Contradictions & Conflicts";
    case "security_gap":
      return "Security & Privacy";
    case "domain_gap":
    case "missing_decision":
      return "Missing Domain Decisions";
    case "dependency_cycle":
    case "missing_dependency":
      return "Dependencies";
    case "behavioural_failure":
      return "Workflow & Behaviour";
    case "ambiguity":
    case "quality_defect":
      return "Requirement Clarity & Measurability";
    default:
      return "General Clarifications";
  }
}

function clarificationMergeKey(
  question: string,
  ruleIds: string[]
): string {
  // Only merge items when one stakeholder decision genuinely resolves every linked rule.
  // Keep independent decisions separate (e.g., SR-009 hosted payment fields vs SR-014 webhook verification;
  // SR-001 sign-in method vs SR-004 password policy vs SR-005 session lifetime).
  const joinedRules = ruleIds.join(" ");
  if (/\b(?:QR-001)\b/.test(joinedRules)) return "topic:performance_latency";
  if (/\b(?:QR-004)\b/.test(joinedRules)) return "topic:scalability_reliability";
  if (/\b(?:QR-006)\b/.test(joinedRules)) return "topic:acceptance_criteria";
  if (/\b(?:QR-007|QR-008)\b/.test(joinedRules)) return "topic:actor_action_clarity";
  if (ruleIds.length === 1 && ruleIds[0]?.startsWith("SR-")) {
    return `rule:${ruleIds[0]}`;
  }
  return `text:${question.trim().toLowerCase().replace(/\s+/g, " ")}`;
}

function blockerRank(
  priority: PriorityLevel,
  group: string,
  relatedRuleIds: string[]
): number {
  const sevScore =
    priority === "critical" ? 0 : priority === "high" ? 10 : priority === "medium" ? 20 : 30;
  const groupBonus =
    group === "Contradictions & Conflicts" ||
    group === "Dependencies" ||
    group === "Workflow & Behaviour"
      ? -5
      : relatedRuleIds.some((r) => r.startsWith("SR-"))
        ? -2
        : 0;
  return sevScore + groupBonus;
}

export function buildPrioritizedClarifications(
  rir: RIRDocument,
  findings: ExplainabilityPayload[],
  extraction?: LLMExtractionResult | null
): ClarificationQuestion[] {
  const mergedByKey = new Map<
    string,
    {
      group: string;
      priority: PriorityLevel;
      question: string;
      whyAskedParts: string[];
      relatedRequirementIds: Set<string>;
      relatedFindingIds: Set<string>;
      relatedRuleIds: Set<string>;
    }
  >();

  const severityOrder: Record<PriorityLevel, number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };

  const upsert = (entry: {
    group: string;
    priority: PriorityLevel;
    question: string;
    whyAsked: string;
    relatedRequirementIds: string[];
    relatedFindingIds: string[];
    relatedRuleIds: string[];
  }) => {
    const trimmed = entry.question.trim();
    if (!trimmed) return;
    const key = clarificationMergeKey(trimmed, entry.relatedRuleIds);
    const existing = mergedByKey.get(key);
    if (!existing) {
      mergedByKey.set(key, {
        group: entry.group,
        priority: entry.priority,
        question: trimmed,
        whyAskedParts: entry.whyAsked ? [entry.whyAsked] : [],
        relatedRequirementIds: new Set(entry.relatedRequirementIds),
        relatedFindingIds: new Set(entry.relatedFindingIds),
        relatedRuleIds: new Set(entry.relatedRuleIds),
      });
      return;
    }

    if (severityOrder[entry.priority] < severityOrder[existing.priority]) {
      existing.priority = entry.priority;
      existing.question = trimmed;
      existing.group = entry.group;
    }
    if (entry.whyAsked && !existing.whyAskedParts.includes(entry.whyAsked)) {
      existing.whyAskedParts.push(entry.whyAsked);
    }
    for (const id of entry.relatedRequirementIds) {
      existing.relatedRequirementIds.add(id);
    }
    for (const id of entry.relatedFindingIds) {
      existing.relatedFindingIds.add(id);
    }
    for (const id of entry.relatedRuleIds) {
      existing.relatedRuleIds.add(id);
    }
  };

  for (const finding of findings) {
    if (!finding.clarificationQuestion || !finding.clarificationQuestion.trim()) {
      continue;
    }
    upsert({
      group: classificationToGroup(finding.classification),
      priority: severityToPriority(finding.severity),
      question: finding.clarificationQuestion.trim(),
      whyAsked: finding.explanation,
      relatedRequirementIds: finding.affectedRequirementIds,
      relatedFindingIds: [finding.findingId],
      relatedRuleIds: finding.triggeredRuleIds,
    });
  }

  if (extraction?.initialClarifications) {
    const tempToReqIds = new Map<string, string[]>();
    for (const ext of extraction.requirements) {
      const matched = rir.requirements.filter(
        (r) =>
          (ext.sourceQuote && r.sourceQuote === ext.sourceQuote) ||
          r.title.toLowerCase() === ext.title.toLowerCase()
      );
      if (matched.length > 0) {
        tempToReqIds.set(
          ext.tempId,
          matched.map((m) => m.id)
        );
      }
    }

    for (const item of extraction.initialClarifications) {
      const trimmed = item.question.trim();
      if (!trimmed) continue;
      // Avoid duplicating vague-term questions already merged by QR-001/002/003/004
      const lower = trimmed.toLowerCase();
      if (
        (lower.includes("measurable targets") || lower.includes("fast") || lower.includes("scalable")) &&
        mergedByKey.has("topic:performance_scalability")
      ) {
        continue;
      }

      const relatedIds = new Set<string>();
      for (const tempId of item.relatedTempIds) {
        for (const reqId of tempToReqIds.get(tempId) ?? []) {
          relatedIds.add(reqId);
        }
      }

      upsert({
        group: item.group || "General Clarifications",
        priority: item.priority,
        question: trimmed,
        whyAsked: item.whyAsked,
        relatedRequirementIds: Array.from(relatedIds),
        relatedFindingIds: [],
        relatedRuleIds: [],
      });
    }
  }

  const questions: ClarificationQuestion[] = Array.from(mergedByKey.values()).map(
    (item) => ({
      id: "CLQ-TMP",
      group: item.group,
      priority: item.priority,
      question: item.question,
      whyAsked: item.whyAskedParts.slice(0, 2).join(" | "),
      relatedRequirementIds: Array.from(item.relatedRequirementIds),
      relatedFindingIds: Array.from(item.relatedFindingIds),
      relatedRuleIds: Array.from(item.relatedRuleIds),
      status: "open",
      clientAnswer: null,
      answeredAt: null,
    })
  );

  questions.sort(
    (a, b) =>
      blockerRank(a.priority, a.group, a.relatedRuleIds) -
        blockerRank(b.priority, b.group, b.relatedRuleIds) ||
      b.relatedFindingIds.length - a.relatedFindingIds.length
  );

  return questions.map((q, idx) => ({
    ...q,
    id: `CLQ-${String(idx + 1).padStart(3, "0")}`,
  }));
}

export function linkReferencesOnRIR(
  rir: RIRDocument,
  risks: ProjectRecord["risks"],
  clarifications: ClarificationQuestion[]
): RIRDocument {
  return {
    ...rir,
    requirements: rir.requirements.map((req) => ({
      ...req,
      riskReferences: risks
        .filter((risk) => risk.affectedRequirements.includes(req.id))
        .map((risk) => risk.id),
      clarificationReferences: clarifications
        .filter((clq) => clq.relatedRequirementIds.includes(req.id))
        .map((clq) => clq.id),
    })),
  };
}

export class NonRequirementInputError extends Error {
  constructor(
    message: string = "No software project requirements were detected in this input. Please describe the system, users, features, or constraints you want to build."
  ) {
    super(message);
    this.name = "NonRequirementInputError";
  }
}

export async function runAnalysisPipeline(
  input: RunAnalysisInput
): Promise<RunAnalysisOutput> {
  const redactionResult = input.redactSensitiveData
    ? redactSensitiveText(input.rawText)
    : { redactedText: input.rawText, redactionCount: 0, categories: [] };

  const textToAnalyze = redactionResult.redactedText;
  const manager = input.manager ?? new LLMProviderManager();

  const { extraction, meta } = await manager.extractRequirements(textToAnalyze, {
    externalAiConsent: input.externalAiConsent === true,
    redactedInput: redactionResult.redactionCount > 0,
  });

  if (
    extraction.domain === "unsupported" &&
    extraction.requirements.length === 0
  ) {
    throw new NonRequirementInputError(
      extraction.summary?.trim() &&
        /no software|not a software|no requirements|off-topic|unrelated/i.test(
          extraction.summary
        )
        ? extraction.summary.trim()
        : undefined
    );
  }

  const compiledRir = compileToRIR(
    textToAnalyze,
    extraction,
    input.projectName
  );

  // Map LLM semantic contradiction tempIds to compiled RIR requirement IDs
  const tempToReqIds = new Map<string, string[]>();
  for (const ext of extraction.requirements) {
    const matched = compiledRir.requirements.filter(
      (r) =>
        (ext.sourceQuote && r.sourceQuote === ext.sourceQuote) ||
        r.title.toLowerCase() === ext.title.toLowerCase()
    );
    if (matched.length > 0) {
      tempToReqIds.set(
        ext.tempId,
        matched.map((m) => m.id)
      );
    }
  }

  const aiSemanticCandidates: ContradictionDetail[] =
    extraction.semanticContradictionCandidates
      .map((cand, idx): ContradictionDetail | null => {
        const mappedIds = Array.from(
          new Set(
            cand.tempIds.flatMap(
              (tid) => tempToReqIds.get(tid) ?? [tid]
            )
          )
        );
        if (mappedIds.length < 2) return null;
        return {
          id: `CTR-AI-${idx + 1}`,
          findingId: `FND-AIC-${idx + 1}`,
          source: "ai_semantic_candidate",
          category: "semantic",
          severity: cand.severity,
          title: `AI Semantic Contradiction Candidate (${mappedIds.join(" vs ")})`,
          explanation: cand.explanation,
          affectedRequirementIds: mappedIds,
          evidence: mappedIds.map((id) => {
            const req = compiledRir.requirements.find((r) => r.id === id);
            return {
              requirementId: id,
              quote: req?.sourceQuote ?? null,
              constraintRaw: null,
            };
          }),
          patternId: null,
          suggestedResolution:
            "Review both requirements with the stakeholder and clarify intended precedence.",
        };
      })
      .filter((c): c is ContradictionDetail => c !== null);

  const verification = runFullVerification(
    compiledRir,
    aiSemanticCandidates,
    extraction.extraGapSuggestions
  );
  const risks = assessRisks(compiledRir, verification);
  const readiness = calculateReadiness(compiledRir, verification, risks);
  const clarifications = buildPrioritizedClarifications(
    compiledRir,
    verification.findings,
    extraction
  );

  const linkedRir = linkReferencesOnRIR(compiledRir, risks, clarifications);
  const nowIso = new Date().toISOString();

  const initialRevision: RevisionSnapshot = {
    version: 1,
    label: "Initial analysis",
    createdAt: nowIso,
    author: meta.providerUsed === "deterministic" ? "BriefReady Deterministic" : `BriefReady (${meta.providerUsed})`,
    rirSnapshot: linkedRir,
    readinessScore: readiness.totalScore,
    riskCount: risks.length,
  };

  const brief = generateBriefFromParts({
    rir: linkedRir,
    verification,
    risks,
    readiness,
    clarifications,
    lastAnalysisMeta: meta,
    customNotes: "",
  });

  const project: ProjectRecord = {
    id: linkedRir.projectId,
    name: linkedRir.projectTitle,
    rir: linkedRir,
    verification,
    risks,
    readiness,
    clarifications,
    pendingProposedChanges: [],
    brief,
    revisions: [initialRevision],
    resolutionHistory: [],
    approvalHistory: [],
    lastAnalysisMeta: meta,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return { project, meta };
}
