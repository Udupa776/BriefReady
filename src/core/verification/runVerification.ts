import {
  analyzeCoverage,
  evaluateQualityRules,
  evaluateSecurityRules,
  PUBLIC_REFERENCES,
} from "@/knowledge";
import type {
  ContradictionDetail,
  ExplainabilityPayload,
  RIRDocument,
  VerificationReport,
} from "@/types";
import { detectDeterministicContradictions } from "./contradictionDetector";
import { analyzeDependencyGraph } from "./dependencyGraph";
import { verifyEvidence } from "./evidenceVerifier";
import { verifyFSMBehaviour } from "./fsmVerifier";
import { simulateInterpretations } from "./simulator";

function findingDedupKey(f: ExplainabilityPayload): string {
  const reqs = [...f.affectedRequirementIds].sort().join(",");
  const rules = [...f.triggeredRuleIds].sort().join(",");
  return `${f.classification}::${f.origin}::${rules}::${reqs}::${f.title.toLowerCase()}`;
}

/**
 * Runs the full deterministic verification pipeline over an RIRDocument:
 * 1. Evidence & offset verification
 * 2. Knowledge-base quality & security rules
 * 3. Tri-state domain coverage analysis
 * 4. Deterministic contradiction detection (+ unverified AI candidate separation)
 * 5. Dependency graph & 3-color DFS cycle analysis
 * 6. Bounded FSM behavioural verification
 * 7. Hypothetical interpretation simulation
 */
export function runFullVerification(
  rir: RIRDocument,
  aiSemanticCandidates: ContradictionDetail[] = [],
  extraAiSuggestions: string[] = []
): VerificationReport {
  const evidenceWithFindings = verifyEvidence(rir);
  const qualityResult = evaluateQualityRules(rir);
  const securityResult = evaluateSecurityRules(rir);
  const coverageWithFindings = analyzeCoverage(rir, extraAiSuggestions);
  const contradictionsDet = detectDeterministicContradictions(rir);
  const depGraphWithFindings = analyzeDependencyGraph(rir);
  const fsmWithFindings = verifyFSMBehaviour(rir);
  const interpretationSimulation = simulateInterpretations(rir);

  // Build deterministic pair signature set so AI semantic duplicates don't clutter
  const detPairKeys = new Set(
    contradictionsDet.deterministic.map((c) =>
      [...c.affectedRequirementIds].sort().join("::")
    )
  );

  const filteredAiCandidates: ContradictionDetail[] = [];
  const aiCandidateFindings: ExplainabilityPayload[] = [];
  const reqMap = new Map(rir.requirements.map((r) => [r.id, r]));

  for (const candidate of aiSemanticCandidates) {
    const pairKey = [...candidate.affectedRequirementIds].sort().join("::");
    if (detPairKeys.has(pairKey)) {
      continue;
    }
    const normalizedCandidate: ContradictionDetail = {
      ...candidate,
      source: "ai_semantic_candidate",
    };
    filteredAiCandidates.push(normalizedCandidate);

    aiCandidateFindings.push({
      findingId: candidate.findingId || `FND-AIC-${filteredAiCandidates.length}`,
      origin: "ai_semantic_analysis",
      classification: "contradiction",
      severity: candidate.severity,
      title: candidate.title,
      affectedRequirementIds: candidate.affectedRequirementIds,
      sourceEvidence: candidate.affectedRequirementIds
        .map((id) => reqMap.get(id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((r) => ({
          requirementId: r.id,
          quote: r.sourceQuote,
          startOffset: r.sourceStartOffset,
          endOffset: r.sourceEndOffset,
          isExactMatch:
            r.sourceStartOffset !== null && r.sourceEndOffset !== null,
        })),
      triggeredRuleIds: [],
      references: [PUBLIC_REFERENCES.ISO_29148_COMPLETE_CONSISTENT],
      detectionMethodology:
        "Unverified LLM semantic contradiction candidate; not confirmed by deterministic constraint intersection.",
      structuredEvidence: {
        contradictionId: normalizedCandidate.id,
        source: "ai_semantic_candidate",
        evidence: normalizedCandidate.evidence,
      },
      explanation: normalizedCandidate.explanation,
      potentialImpact:
        "Potential semantic tension across requirements may cause implementation ambiguity if not clarified.",
      verificationStatus: "ai_candidate_unverified",
      suggestedResolution: normalizedCandidate.suggestedResolution,
      clarificationQuestion: `Can you clarify how ${normalizedCandidate.affectedRequirementIds.join(" and ")} interact?`,
      limitations:
        "AI semantic candidates are probabilistic hypotheses and require human or deterministic confirmation.",
    });
  }

  // Combine & deduplicate all findings, assigning clean sequential FND-001 IDs
  const rawFindings: ExplainabilityPayload[] = [
    ...contradictionsDet.findings,
    ...depGraphWithFindings.findings,
    ...fsmWithFindings.findings,
    ...evidenceWithFindings.findings,
    ...qualityResult.findings,
    ...securityResult.findings,
    ...coverageWithFindings.findings,
    ...aiCandidateFindings,
  ];

  const seenKeys = new Set<string>();
  const oldToNewFindingId = new Map<string, string>();
  const dedupedFindings: ExplainabilityPayload[] = [];

  for (const f of rawFindings) {
    const key = findingDedupKey(f);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const nextId = `FND-${String(dedupedFindings.length + 1).padStart(3, "0")}`;
    oldToNewFindingId.set(f.findingId, nextId);
    dedupedFindings.push({
      ...f,
      findingId: nextId,
    });
  }

  const remappedDeterministicContradictions = contradictionsDet.deterministic.map(
    (c) => ({
      ...c,
      findingId: oldToNewFindingId.get(c.findingId) ?? c.findingId,
    })
  );
  const remappedAiCandidates = filteredAiCandidates.map((c) => ({
    ...c,
    findingId: oldToNewFindingId.get(c.findingId) ?? c.findingId,
  }));

  const { findings: _evF, ...evidence } = evidenceWithFindings;
  const { findings: _depF, ...dependencyGraph } = depGraphWithFindings;
  const { findings: _fsmF, ...fsm } = fsmWithFindings;
  const { findings: _covF, ...coverage } = coverageWithFindings;
  void _evF;
  void _depF;
  void _fsmF;
  void _covF;

  return {
    verifiedAt: new Date().toISOString(),
    isVerificationStale: false,
    staleReason: null,
    evidence,
    contradictions: {
      deterministic: remappedDeterministicContradictions,
      aiSemanticCandidates: remappedAiCandidates,
    },
    dependencyGraph,
    fsm,
    interpretationSimulation,
    coverage,
    findings: dedupedFindings,
  };
}
