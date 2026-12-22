import {
  REQUIREMENT_ORIGIN_LABELS,
  type AnalysisExecutionMeta,
  type ClarificationQuestion,
  type GeneratedBrief,
  type ProjectRecord,
  type ReadinessBreakdown,
  type RequirementItem,
  type RIRDocument,
  type RiskItem,
  type VerificationReport,
} from "@/types";

export interface GenerateBriefPartsInput {
  rir: RIRDocument;
  verification: VerificationReport;
  risks: RiskItem[];
  readiness: ReadinessBreakdown;
  clarifications?: ClarificationQuestion[];
  lastAnalysisMeta?: AnalysisExecutionMeta;
  customNotes?: string;
}

function buildMissingDecisionItemsFromCoverage(
  rir: RIRDocument,
  verification: VerificationReport
): RequirementItem[] {
  const existingMissing = rir.requirements.filter(
    (r) => r.status === "missing"
  );
  const existingTitles = new Set(
    existingMissing.map((r) => r.title.toLowerCase())
  );

  const now = rir.updatedAt || new Date().toISOString();
  const fromRules: RequirementItem[] = [];

  for (const ruleRes of verification.coverage.buckets
    .missingDecisionsUnderApplicableRules) {
    const title = ruleRes.missingDecisionTitle || ruleRes.title;
    if (existingTitles.has(title.toLowerCase())) continue;
    existingTitles.add(title.toLowerCase());

    fromRules.push({
      id: `MD-${ruleRes.ruleId}`,
      title,
      description: ruleRes.applicabilityReason,
      category: "Missing Domain Decision",
      type: "functional",
      status: "missing",
      origin: "ai_inferred_assumption",
      approvalStatus: "unreviewed",
      actor: null,
      action: null,
      object: null,
      preconditions: [],
      postconditions: [],
      conditions: [],
      constraints: [],
      dependencies: [],
      priority: "high",
      sourceQuote: null,
      sourceStartOffset: null,
      sourceEndOffset: null,
      acceptanceCriteria: [],
      ambiguityDetails: null,
      riskReferences: [],
      clarificationReferences: [],
      stakeholderOwner: null,
      businessObjectiveIds: [],
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  return [...existingMissing, ...fromRules];
}

/**
 * Generates a structured GeneratedBrief from constituent RIR, verification,
 * risks, readiness, and clarification artifacts.
 */
export function generateBriefFromParts(
  parts: GenerateBriefPartsInput
): GeneratedBrief {
  const { rir, verification, risks, readiness } = parts;
  const conflictingIds = new Set(
    verification.contradictions.deterministic.flatMap(
      (c) => c.affectedRequirementIds
    )
  );

  const effectiveRequirements = rir.requirements.map((r) =>
    conflictingIds.has(r.id) && r.status !== "conflicting"
      ? { ...r, status: "conflicting" as const }
      : r
  );

  const confirmedRequirements = effectiveRequirements.filter(
    (r) => r.status === "confirmed"
  );
  const functionalRequirements = effectiveRequirements.filter(
    (r) => r.type === "functional"
  );
  const nonFunctionalRequirements = effectiveRequirements.filter(
    (r) => r.type === "non_functional"
  );
  const ambiguousRequirements = effectiveRequirements.filter(
    (r) => r.status === "ambiguous"
  );
  const conflictingRequirements = effectiveRequirements.filter(
    (r) => r.status === "conflicting"
  );
  const missingDecisions = buildMissingDecisionItemsFromCoverage(
    rir,
    verification
  );

  const openClarifications = (parts.clarifications ?? []).filter(
    (q) => q.status === "open" || q.status === "answered"
  );

  const acceptanceCriteria = effectiveRequirements.map((r) => ({
    requirementId: r.id,
    criteria: r.acceptanceCriteria,
  }));

  return {
    projectTitle: rir.projectTitle,
    summary: rir.summary,
    businessObjectives: rir.businessObjectives,
    targetUsers: rir.targetUsers,
    originalRequestText: rir.originalRequestText,
    confirmedRequirements,
    functionalRequirements,
    nonFunctionalRequirements,
    ambiguousRequirements,
    conflictingRequirements,
    missingDecisions,
    assumptions: rir.assumptions,
    deliverables: rir.deliverables,
    acceptanceCriteria,
    openClarifications,
    risks,
    readiness,
    customNotes: parts.customNotes ?? "",
    metadata: {
      generatedAt: new Date().toISOString(),
      providerUsed: parts.lastAnalysisMeta?.providerUsed ?? "deterministic",
      analysisMode:
        parts.lastAnalysisMeta?.analysisMode ?? "deterministic_fallback",
      isVerificationStale: verification.isVerificationStale,
      rirVersion: rir.rirVersion,
    },
  };
}

/**
 * Generates a structured GeneratedBrief directly from a ProjectRecord.
 */
export function generateBrief(project: ProjectRecord): GeneratedBrief {
  return generateBriefFromParts({
    rir: project.rir,
    verification: project.verification,
    risks: project.risks,
    readiness: project.readiness,
    clarifications: project.clarifications,
    lastAnalysisMeta: project.lastAnalysisMeta,
    customNotes: project.brief?.customNotes ?? "",
  });
}

function formatRequirementLineMd(req: RequirementItem): string {
  const originLabel = REQUIREMENT_ORIGIN_LABELS[req.origin];
  const quotePart = req.sourceQuote
    ? ` — Source Quote: \`"${req.sourceQuote}"\``
    : " — Source Quote: *(none)*";
  return `- **${req.id}: ${req.title}** [${req.type.toUpperCase()} | ${req.status.toUpperCase()} | Approval: ${req.approvalStatus} | Origin: ${originLabel} | Priority: ${req.priority}]\n  ${req.description}${quotePart}`;
}

export function formatBriefMarkdown(brief: GeneratedBrief): string {
  const lines: string[] = [];

  lines.push(`# ${brief.projectTitle}`);
  lines.push("");
  lines.push(
    `> **Readiness:** ${brief.readiness.totalScore}/100 (${brief.readiness.status.replace(/_/g, " ")}) — *Heuristic Assessment* | **Provider:** ${brief.metadata.providerUsed} (${brief.metadata.analysisMode})${brief.metadata.isVerificationStale ? " | **WARNING: Verification Stale**" : ""}`
  );
  if (brief.readiness.capApplied) {
    lines.push(
      `> **Readiness Cap Applied (${brief.readiness.capApplied.cappedAt}):** ${brief.readiness.capApplied.reason}`
    );
  }
  lines.push("");

  lines.push("## Executive Summary");
  lines.push(brief.summary);
  lines.push("");

  lines.push("## Business Objectives");
  if (brief.businessObjectives.length === 0) {
    lines.push("- None specified.");
  } else {
    for (const obj of brief.businessObjectives) {
      lines.push(`- **${obj.id}:** ${obj.statement}`);
    }
  }
  lines.push("");

  lines.push("## Target Users");
  lines.push(
    brief.targetUsers.length > 0
      ? brief.targetUsers.map((u) => `- ${u}`).join("\n")
      : "- End Users"
  );
  lines.push("");

  lines.push("## Confirmed Requirements");
  if (brief.confirmedRequirements.length === 0) {
    lines.push("- None confirmed yet.");
  } else {
    for (const r of brief.confirmedRequirements) {
      lines.push(formatRequirementLineMd(r));
    }
  }
  lines.push("");

  lines.push("## Ambiguous & Conflicting Requirements (Unresolved)");
  const unresolvedReqs = [
    ...brief.conflictingRequirements,
    ...brief.ambiguousRequirements,
  ];
  if (unresolvedReqs.length === 0) {
    lines.push("- None.");
  } else {
    for (const r of unresolvedReqs) {
      lines.push(formatRequirementLineMd(r));
    }
  }
  lines.push("");

  lines.push("## Missing Decisions");
  if (brief.missingDecisions.length === 0) {
    lines.push("- No open missing domain decisions.");
  } else {
    for (const md of brief.missingDecisions) {
      lines.push(`- **${md.id}: ${md.title}** — ${md.description}`);
    }
  }
  lines.push("");

  lines.push("## Deliverables Checklist");
  if (brief.deliverables.length === 0) {
    lines.push("- None listed.");
  } else {
    for (const d of brief.deliverables) {
      lines.push(
        `- [${d.completed ? "x" : " "}] **${d.id}:** ${d.title} (Reqs: ${d.linkedRequirementIds.join(", ") || "none"})`
      );
    }
  }
  lines.push("");

  lines.push("## Acceptance Criteria");
  const withCriteria = brief.acceptanceCriteria.filter(
    (ac) => ac.criteria.length > 0
  );
  if (withCriteria.length === 0) {
    lines.push("- No measurable acceptance criteria attached yet.");
  } else {
    for (const ac of withCriteria) {
      lines.push(`- **${ac.requirementId}:**`);
      for (const c of ac.criteria) {
        lines.push(`  - ${c}`);
      }
    }
  }
  lines.push("");

  lines.push("## AI-Inferred Assumptions");
  if (brief.assumptions.length === 0) {
    lines.push("- None recorded.");
  } else {
    for (const a of brief.assumptions) {
      lines.push(
        `- **${a.id}** (${a.acceptedByHuman ? "Accepted" : "Unreviewed"}): ${a.statement} — *Rationale:* ${a.rationales}`
      );
    }
  }
  lines.push("");

  lines.push("## Open Clarification Questions");
  if (brief.openClarifications.length === 0) {
    lines.push("- None.");
  } else {
    for (const q of brief.openClarifications) {
      lines.push(
        `- **${q.id} [${q.priority.toUpperCase()} | ${q.group}]:** ${q.question}${q.clientAnswer ? ` *(Answered: ${q.clientAnswer})*` : ""}`
      );
    }
  }
  lines.push("");

  lines.push("## Identified Project Risks");
  if (brief.risks.length === 0) {
    lines.push("- None identified.");
  } else {
    for (const r of brief.risks) {
      lines.push(
        `- **${r.id} (${r.severity.toUpperCase()}, Score ${r.score}/25, Status: ${r.resolutionStatus}):** ${r.title} — ${r.mitigationRecommendation}`
      );
    }
  }
  lines.push("");

  if (brief.customNotes.trim().length > 0) {
    lines.push("## Project Notes");
    lines.push(brief.customNotes.trim());
    lines.push("");
  }

  lines.push("## Original Client Request");
  lines.push("```text");
  lines.push(brief.originalRequestText);
  lines.push("```");

  return lines.join("\n");
}

export function formatBriefPlainText(brief: GeneratedBrief): string {
  const lines: string[] = [];
  const sep = "=".repeat(60);

  lines.push(brief.projectTitle.toUpperCase());
  lines.push(sep);
  lines.push(
    `Readiness: ${brief.readiness.totalScore}/100 (${brief.readiness.status}) [Heuristic Assessment]`
  );
  if (brief.readiness.capApplied) {
    lines.push(
      `Readiness Cap (${brief.readiness.capApplied.cappedAt}): ${brief.readiness.capApplied.reason}`
    );
  }
  lines.push(
    `Provider: ${brief.metadata.providerUsed} | Mode: ${brief.metadata.analysisMode}`
  );
  lines.push("");

  lines.push("SUMMARY");
  lines.push("-".repeat(40));
  lines.push(brief.summary);
  lines.push("");

  lines.push("BUSINESS OBJECTIVES");
  lines.push("-".repeat(40));
  for (const obj of brief.businessObjectives) {
    lines.push(`* ${obj.id}: ${obj.statement}`);
  }
  lines.push("");

  lines.push("CONFIRMED REQUIREMENTS");
  lines.push("-".repeat(40));
  if (brief.confirmedRequirements.length === 0) {
    lines.push("None confirmed yet.");
  } else {
    for (const r of brief.confirmedRequirements) {
      lines.push(
        `* ${r.id} [${r.type}, ${r.priority}, approval=${r.approvalStatus}]: ${r.description}`
      );
      if (r.sourceQuote) lines.push(`  Quote: "${r.sourceQuote}"`);
    }
  }
  lines.push("");

  lines.push("AMBIGUOUS & CONFLICTING REQUIREMENTS");
  lines.push("-".repeat(40));
  const unresolved = [
    ...brief.conflictingRequirements,
    ...brief.ambiguousRequirements,
  ];
  if (unresolved.length === 0) {
    lines.push("None.");
  } else {
    for (const r of unresolved) {
      lines.push(`* ${r.id} [${r.status.toUpperCase()}]: ${r.description}`);
      if (r.sourceQuote) lines.push(`  Quote: "${r.sourceQuote}"`);
    }
  }
  lines.push("");

  lines.push("MISSING DECISIONS");
  lines.push("-".repeat(40));
  if (brief.missingDecisions.length === 0) {
    lines.push("None.");
  } else {
    for (const md of brief.missingDecisions) {
      lines.push(`* ${md.id}: ${md.title} - ${md.description}`);
    }
  }
  lines.push("");

  lines.push("DELIVERABLES CHECKLIST");
  lines.push("-".repeat(40));
  for (const d of brief.deliverables) {
    lines.push(`[${d.completed ? "X" : " "}] ${d.id}: ${d.title}`);
  }
  lines.push("");

  lines.push("OPEN CLARIFICATIONS");
  lines.push("-".repeat(40));
  if (brief.openClarifications.length === 0) {
    lines.push("None.");
  } else {
    for (const q of brief.openClarifications) {
      lines.push(`* ${q.id} (${q.priority}): ${q.question}`);
    }
  }
  lines.push("");

  lines.push("RISKS");
  lines.push("-".repeat(40));
  if (brief.risks.length === 0) {
    lines.push("None.");
  } else {
    for (const r of brief.risks) {
      lines.push(
        `* ${r.id} [${r.severity.toUpperCase()} ${r.score}/25, ${r.resolutionStatus}]: ${r.title}`
      );
    }
  }
  lines.push("");

  if (brief.customNotes.trim().length > 0) {
    lines.push("PROJECT NOTES");
    lines.push("-".repeat(40));
    lines.push(brief.customNotes.trim());
    lines.push("");
  }

  lines.push("ORIGINAL CLIENT REQUEST");
  lines.push("-".repeat(40));
  lines.push(brief.originalRequestText);

  return lines.join("\n");
}
