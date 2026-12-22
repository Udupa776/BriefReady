import { PUBLIC_REFERENCES } from "@/knowledge";
import type {
  EvidenceVerificationItem,
  EvidenceVerificationResult,
  ExplainabilityPayload,
  RIRDocument,
} from "@/types";
import { locateSourceQuote } from "../compiler/offsetMatcher";

/**
 * Verifies every requirement's source quotation and UTF-16 character offsets
 * against RIRDocument.originalRequestText.
 */
export function verifyEvidence(
  rir: RIRDocument
): EvidenceVerificationResult & { findings: ExplainabilityPayload[] } {
  const items: EvidenceVerificationItem[] = [];
  const findings: ExplainabilityPayload[] = [];

  let validExactMatches = 0;
  let offsetMismatches = 0;
  let unsupportedClaims = 0;
  let findingCounter = 1;

  const rawText = rir.originalRequestText ?? "";

  for (const req of rir.requirements) {
    const quote = req.sourceQuote;
    const claimedStart = req.sourceStartOffset;
    const claimedEnd = req.sourceEndOffset;

    if (!quote || quote.trim().length === 0) {
      const requiresSourceQuote =
        req.origin === "explicit_client_requirement" && req.status !== "missing";

      items.push({
        requirementId: req.id,
        origin: req.origin,
        quote: null,
        claimedStart,
        claimedEnd,
        actualStart: null,
        actualEnd: null,
        status: "missing_evidence",
        note: requiresSourceQuote
          ? "Explicit client requirement lacks a source quotation."
          : `No direct client quotation expected (${req.origin}).`,
      });

      if (requiresSourceQuote) {
        unsupportedClaims++;
        findings.push({
          findingId: `FND-EV-${String(findingCounter++).padStart(3, "0")}`,
          origin: "deterministic_rule_execution",
          classification: "unsupported_evidence",
          severity: "high",
          title: `Missing source quotation for explicit requirement ${req.id}`,
          affectedRequirementIds: [req.id],
          sourceEvidence: [
            {
              requirementId: req.id,
              quote: null,
              startOffset: null,
              endOffset: null,
              isExactMatch: false,
            },
          ],
          triggeredRuleIds: ["EV-001"],
          references: [PUBLIC_REFERENCES.ISO_29148_TRACEABLE],
          detectionMethodology:
            "Deterministic source provenance check verifying that explicit client requirements cite an exact substring in originalRequestText.",
          structuredEvidence: {
            requirementId: req.id,
            origin: req.origin,
            status: "missing_evidence",
          },
          explanation: `Requirement ${req.id} ("${req.title}") is labeled as an explicit client requirement, but no source quotation was provided.`,
          potentialImpact:
            "Unverified claims presented as client-stated facts can introduce hallucinated scope into the project brief.",
          verificationStatus: "verified_textual",
          suggestedResolution:
            "Attach an exact quotation from the client request or reclassify origin as an AI-inferred assumption or human-added requirement.",
          clarificationQuestion: `Did the client explicitly request "${req.title}", or should this be marked as an inferred assumption?`,
          limitations:
            "Textual provenance verification checks substring presence only; it does not judge semantic correctness.",
        });
      }
      continue;
    }

    const exactOffsetsValid =
      claimedStart !== null &&
      claimedEnd !== null &&
      claimedStart >= 0 &&
      claimedEnd <= rawText.length &&
      claimedEnd >= claimedStart &&
      rawText.slice(claimedStart, claimedEnd) === quote;

    if (exactOffsetsValid) {
      validExactMatches++;
      items.push({
        requirementId: req.id,
        origin: req.origin,
        quote,
        claimedStart,
        claimedEnd,
        actualStart: claimedStart,
        actualEnd: claimedEnd,
        status: "exact_match",
        note: "Exact quotation and UTF-16 character offsets verified.",
      });
      continue;
    }

    const located = locateSourceQuote(rawText, quote, claimedStart ?? 0);
    if (located.start !== null && located.end !== null) {
      offsetMismatches++;
      items.push({
        requirementId: req.id,
        origin: req.origin,
        quote,
        claimedStart,
        claimedEnd,
        actualStart: located.start,
        actualEnd: located.end,
        status: "substring_realigned",
        note: located.isExact
          ? "Quote exists in source text, but claimed UTF-16 offsets were missing or misaligned."
          : "Quote was matched via whitespace/case realignment; exact character slice differs slightly.",
      });
      continue;
    }

    unsupportedClaims++;
    items.push({
      requirementId: req.id,
      origin: req.origin,
      quote,
      claimedStart,
      claimedEnd,
      actualStart: null,
      actualEnd: null,
      status: "unsupported_quotation",
      note: "Claimed source quotation could not be found in originalRequestText.",
    });

    findings.push({
      findingId: `FND-EV-${String(findingCounter++).padStart(3, "0")}`,
      origin: "deterministic_rule_execution",
      classification: "unsupported_evidence",
      severity: "high",
      title: `Unsupported source quotation on ${req.id}`,
      affectedRequirementIds: [req.id],
      sourceEvidence: [
        {
          requirementId: req.id,
          quote,
          startOffset: claimedStart,
          endOffset: claimedEnd,
          isExactMatch: false,
        },
      ],
      triggeredRuleIds: ["EV-002"],
      references: [PUBLIC_REFERENCES.ISO_29148_TRACEABLE],
      detectionMethodology:
        "Deterministic UTF-16 substring search comparing claimed sourceQuote against originalRequestText.",
      structuredEvidence: {
        requirementId: req.id,
        claimedQuote: quote,
        claimedStart,
        claimedEnd,
        status: "unsupported_quotation",
      },
      explanation: `Requirement ${req.id} cites "${quote}", which does not appear in the original client request text.`,
      potentialImpact:
        "Teams may rely on fabricated or altered quotations when scoping deliverables and acceptance tests.",
      verificationStatus: "verified_textual",
      suggestedResolution:
        "Replace the quotation with an exact excerpt from the original request or reclassify the item as an assumption.",
      clarificationQuestion: `Can you confirm whether "${req.title}" was explicitly requested by the client?`,
      limitations:
        "Substring verification confirms literal text alignment only and does not evaluate semantic equivalence.",
    });
  }

  return {
    totalChecked: rir.requirements.length,
    validExactMatches,
    offsetMismatches,
    unsupportedClaims,
    items,
    methodologyNote:
      "Textual provenance verification validates whether quoted substrings and UTF-16 offsets match originalRequestText. Textual matching does not establish semantic correctness or technical feasibility.",
    findings,
  };
}
