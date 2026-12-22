import {
  RIRDocumentSchema,
  type DeliverableItem,
  type FSMModelInput,
  type LLMExtractionResult,
  type PriorityLevel,
  type ProjectDomain,
  type RequirementItem,
  type RIRDocument,
  type Stakeholder,
  type StructuredConstraint,
} from "@/types";
import {
  buildAmbiguityDetails,
  classifyRequirementType,
  extractActorActionObject,
  extractConstraints,
  extractPurchaseScope,
  extractRequirementLabelAndDependencies,
  inferDomainAndCapabilities,
  inferPriority,
  inferRequirementCategory,
  isPromptInjectionClause,
  isPureGreetingClause,
  scanVagueTerms,
} from "./classifier";
import { locateSourceQuote } from "./offsetMatcher";
import { segmentText } from "./segmenter";

function createIdSuffix(): string {
  return Math.random().toString(36).slice(2, 8);
}

function padId(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(3, "0")}`;
}

function deriveProjectTitle(
  rawText: string,
  domain: ProjectDomain,
  projectName?: string
): string {
  if (projectName && projectName.trim().length > 0) {
    return projectName.trim();
  }
  const firstClause = segmentText(rawText)[0] ?? "";
  if (firstClause.length > 0) {
    const cleaned = firstClause
      .replace(/^(?:build|create|we need|we want|develop)\s+(?:a|an|the)?\s*/i, "")
      .replace(/[.!?]+$/, "")
      .trim();
    if (cleaned.length >= 4 && cleaned.length <= 70) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
    if (cleaned.length > 70) {
      return `${cleaned.slice(0, 67).trim()}...`;
    }
  }
  const domainTitles: Record<ProjectDomain, string> = {
    ecommerce: "E-Commerce Platform Brief",
    healthcare: "Healthcare Portal Brief",
    education: "Education Platform Brief",
    banking_finance: "Banking & Finance System Brief",
    booking_reservation: "Booking & Reservation System Brief",
    general_web: "Web Application Brief",
    unsupported: "Project Requirement Brief",
  };
  return domainTitles[domain];
}

function deriveTitleFromClause(clause: string): string {
  const labelMatch = clause.match(
    /^\s*(Requirement\s+[A-Z0-9]+(?:\s*\([^)]+\))?)\s*:\s*(.+)$/i
  );
  if (labelMatch?.[1]) {
    const rest = labelMatch[2] ?? "";
    const shortRest = rest.split(",")[0]?.trim() ?? "";
    const combined = shortRest ? `${labelMatch[1]}: ${shortRest}` : labelMatch[1];
    return combined.length <= 80 ? combined : `${combined.slice(0, 77).trim()}...`;
  }

  const trimmed = clause.replace(/[.!?]+$/, "").trim();
  if (trimmed.length <= 72) {
    return trimmed.length >= 3 ? trimmed : `Requirement: ${trimmed}`;
  }
  return `${trimmed.slice(0, 69).trim()}...`;
}

function mergeConstraints(
  primary: StructuredConstraint[],
  fallback: StructuredConstraint[]
): StructuredConstraint[] {
  const merged = [...primary];
  const seen = new Set(
    primary.map(
      (c) =>
        `${c.subject.toLowerCase()}::${c.operator ?? ""}::${String(c.value ?? "").toLowerCase()}::${(c.unit ?? "").toLowerCase()}`
    )
  );
  for (const item of fallback) {
    const key = `${item.subject.toLowerCase()}::${item.operator ?? ""}::${String(item.value ?? "").toLowerCase()}::${(item.unit ?? "").toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

function deriveDeterministicAcceptanceCriteria(
  clause: string,
  constraints: StructuredConstraint[],
  vagueTerms: string[]
): string[] {
  if (vagueTerms.length > 0 && constraints.length === 0) {
    return [];
  }
  const criteria: string[] = [];
  for (const c of constraints) {
    if (c.category === "numeric" && c.operator && c.value !== undefined) {
      criteria.push(
        `Verify ${c.subject.replace(/_/g, " ")} is ${c.operator} ${c.value}${c.unit ? ` ${c.unit}` : ""}.`
      );
    } else if (c.category === "authentication") {
      criteria.push(
        `Verify authentication policy: ${c.subject.replace(/_/g, " ")} is ${c.operator ?? "enforced"}.`
      );
    }
  }
  if (criteria.length === 0 && vagueTerms.length === 0) {
    const aao = extractActorActionObject(clause);
    if (aao.actor && aao.action) {
      criteria.push(
        `${aao.actor} can successfully ${aao.action}${aao.object ? ` ${aao.object}` : ""} with deterministic validation and error handling.`
      );
    }
  }
  return criteria;
}

function buildWorkflowFSMCandidate(
  requirements: RequirementItem[],
  domain: ProjectDomain
): FSMModelInput | null {
  const allConstraints = requirements.flatMap((r) =>
    r.constraints.map((c) => ({ constraint: c, reqId: r.id }))
  );

  const guestCheckoutConstraint = allConstraints.find(
    (entry) =>
      entry.constraint.subject === "guest_checkout" &&
      (entry.constraint.operator === "allowed" ||
        entry.constraint.operator === "required")
  );
  const checkoutAuthConstraint = allConstraints.find(
    (entry) =>
      entry.constraint.subject === "checkout_auth" &&
      entry.constraint.operator === "required"
  );

  const hasCartOrCheckout = requirements.some((r) =>
    /\b(?:cart|checkout|order|purchase)\b/i.test(r.description)
  );

  if (
    domain === "ecommerce" ||
    (hasCartOrCheckout && (guestCheckoutConstraint || checkoutAuthConstraint))
  ) {
    const cartReq =
      requirements.find((r) => /\bcart\b/i.test(r.description))?.id ??
      requirements[0]?.id ??
      null;
    const guestReq = guestCheckoutConstraint?.reqId ?? null;
    const authReq = checkoutAuthConstraint?.reqId ?? null;
    const payReq =
      requirements.find((r) => /\b(?:pay|payment|card)\b/i.test(r.description))
        ?.id ?? null;

    if (guestCheckoutConstraint && checkoutAuthConstraint) {
      // Genuine model representing guest entry path colliding with mandatory checkout login guard
      return {
        states: [
          "Guest user",
          "Product browsing",
          "Cart ready",
          "Checkout gate",
          "Authentication required",
          "Order blocked",
          "Order completed",
        ],
        initialState: "Guest user",
        goalStates: ["Order completed"],
        transitions: [
          {
            id: "T-001",
            from: "Guest user",
            event: "Add product to cart",
            to: "Cart ready",
            guard: null,
            linkedRequirementId: cartReq,
          },
          {
            id: "T-002",
            from: "Cart ready",
            event: "Checkout",
            to: "Checkout gate",
            guard: null,
            linkedRequirementId: guestReq,
          },
          {
            id: "T-003",
            from: "Checkout gate",
            event: "Authentication required",
            to: "Order blocked",
            guard: "guest_session_without_verified_login",
            linkedRequirementId: authReq,
          },
          {
            id: "T-004",
            from: "Checkout gate",
            event: "Submit payment with verified account",
            to: "Order completed",
            guard: "verified_account_login_required",
            linkedRequirementId: payReq ?? authReq,
          },
        ],
        constraints: [
          {
            state: "Order blocked",
            forbiddenCondition: "guest_checkout_blocked_by_mandatory_login",
            linkedRequirementId: authReq,
          },
        ],
      };
    }

    if (hasCartOrCheckout) {
      return {
        states: ["Guest user", "Cart ready", "Checkout", "Order completed"],
        initialState: "Guest user",
        goalStates: ["Order completed"],
        transitions: [
          {
            id: "T-001",
            from: "Guest user",
            event: "Add product to cart",
            to: "Cart ready",
            guard: null,
            linkedRequirementId: cartReq,
          },
          {
            id: "T-002",
            from: "Cart ready",
            event: "Proceed to checkout",
            to: "Checkout",
            guard: checkoutAuthConstraint ? "verified_account_login_required" : null,
            linkedRequirementId: authReq ?? guestReq,
          },
          {
            id: "T-003",
            from: "Checkout",
            event: "Complete payment",
            to: "Order completed",
            guard: null,
            linkedRequirementId: payReq,
          },
        ],
        constraints: [],
      };
    }
  }

  // Booking / healthcare appointment workflow if booking actions are present
  const bookReq = requirements.find((r) =>
    /\b(?:book|reserve|appointment|consultation)\b/i.test(r.description)
  );
  if (
    (domain === "booking_reservation" || domain === "healthcare") &&
    bookReq
  ) {
    const searchReq = requirements.find((r) =>
      /\b(?:search|availability|time slots?|view room)\b/i.test(r.description)
    );
    return {
      states: [
        "Session started",
        "Slot selected",
        "Booking pending",
        "Booking confirmed",
      ],
      initialState: "Session started",
      goalStates: ["Booking confirmed"],
      transitions: [
        {
          id: "T-001",
          from: "Session started",
          event: "Select available slot",
          to: "Slot selected",
          guard: null,
          linkedRequirementId: searchReq?.id ?? bookReq.id,
        },
        {
          id: "T-002",
          from: "Slot selected",
          event: "Submit booking details",
          to: "Booking pending",
          guard: null,
          linkedRequirementId: bookReq.id,
        },
        {
          id: "T-003",
          from: "Booking pending",
          event: "Confirm reservation",
          to: "Booking confirmed",
          guard: null,
          linkedRequirementId: bookReq.id,
        },
      ],
      constraints: [],
    };
  }

  return null;
}

function deriveTargetUsers(
  requirements: RequirementItem[],
  domain: ProjectDomain
): string[] {
  const users = new Set<string>();
  const joined = requirements.map((r) => r.description).join(" ").toLowerCase();
  const candidates: [RegExp, string][] = [
    [/\bcustomers?\b/, "Customers"],
    [/\bguests?\b/, "Guest Shoppers"],
    [/\bpatients?\b/, "Patients"],
    [/\bdoctors?\b/, "Doctors / Clinicians"],
    [/\badmins?\b|\badministrators?\b/, "Administrators"],
    [/\banalysts?\b/, "Analysts"],
    [/\bmembers?\b/, "Members"],
    [/\bstudents?\b/, "Students"],
    [/\binstructors?\b|\bteachers?\b/, "Instructors"],
    [/\bparents?\b|\bguardians?\b/, "Parents / Guardians"],
  ];
  for (const [rx, label] of candidates) {
    if (rx.test(joined)) users.add(label);
  }
  if (users.size === 0) {
    if (domain === "ecommerce") users.add("Shoppers");
    else if (domain === "healthcare") users.add("Patients & Clinicians");
    else if (domain === "education") users.add("Students & Instructors");
    else users.add("End Users");
  }
  return Array.from(users);
}

function deriveDeliverables(
  requirements: RequirementItem[],
  domain: ProjectDomain
): DeliverableItem[] {
  const categories = new Map<string, string[]>();
  for (const req of requirements) {
    const existing = categories.get(req.category) ?? [];
    existing.push(req.id);
    categories.set(req.category, existing);
  }

  const deliverables: DeliverableItem[] = [];
  let seq = 1;
  for (const [category, reqIds] of categories.entries()) {
    deliverables.push({
      id: padId("DEL", seq++),
      title: `${category} Module (${domain.replace(/_/g, " ")})`,
      completed: false,
      linkedRequirementIds: reqIds,
    });
  }
  return deliverables;
}

function deriveStakeholders(
  requirements: RequirementItem[],
  targetUsers: string[]
): Stakeholder[] {
  const stakeholders: Stakeholder[] = [];
  const allReqIds = requirements.map((r) => r.id);

  stakeholders.push({
    id: "STK-001",
    name: "Product Owner",
    role: "Scope & Acceptance Sign-Off",
    ownedRequirementIds: allReqIds,
  });

  if (targetUsers.some((u) => /admin|analyst/i.test(u))) {
    stakeholders.push({
      id: "STK-002",
      name: "Operations & Admin Lead",
      role: "Access Control & Reporting",
      ownedRequirementIds: requirements
        .filter((r) =>
          /\b(?:admin|role|permission|report|audit)\b/i.test(r.description)
        )
        .map((r) => r.id),
    });
  }

  if (
    requirements.some(
      (r) => r.category.includes("Security") || r.category.includes("Healthcare")
    )
  ) {
    stakeholders.push({
      id: padId("STK", stakeholders.length + 1),
      name: "Security & Compliance Reviewer",
      role: "Privacy, Auth & Audit Verification",
      ownedRequirementIds: requirements
        .filter(
          (r) =>
            r.category.includes("Security") || r.category.includes("Healthcare")
        )
        .map((r) => r.id),
    });
  }

  return stakeholders;
}

/**
 * Compiles raw client prose and optional LLM extraction candidates into a
 * centralized, Zod-validated Requirement Intermediate Representation (RIR).
 */
export function compileToRIR(
  rawText: string,
  extraction?: LLMExtractionResult | null,
  projectName?: string
): RIRDocument {
  const now = new Date().toISOString();
  const normalizedRaw = rawText ?? "";
  const deterministicDomainInfo = inferDomainAndCapabilities(normalizedRaw);

  const domain: ProjectDomain =
    extraction?.domain ?? deterministicDomainInfo.domain;

  const detectedCapabilities = Array.from(
    new Set([
      ...(extraction?.detectedCapabilities ?? []),
      ...deterministicDomainInfo.detectedCapabilities,
    ])
  );

  const projectTitle =
    projectName?.trim() ||
    extraction?.projectTitle?.trim() ||
    deriveProjectTitle(normalizedRaw, domain);

  let frCounter = 1;
  let nfrCounter = 1;
  let mdCounter = 1;

  const tempIdToId = new Map<string, string>();
  const labelToId = new Map<string, string>();
  const compiledItems: {
    item: RequirementItem;
    rawDepTempIds: string[];
    rawDepLabels: string[];
    rawDepIds: string[];
  }[] = [];

  let cursor = 0;

  if (extraction && extraction.requirements.length > 0) {
    for (const extReq of extraction.requirements) {
      let assignedId: string;
      if (extReq.status === "missing") {
        assignedId = padId("MD", mdCounter++);
      } else if (extReq.type === "non_functional") {
        assignedId = padId("NFR", nfrCounter++);
      } else {
        assignedId = padId("FR", frCounter++);
      }

      tempIdToId.set(extReq.tempId, assignedId);

      const labelInfo = extractRequirementLabelAndDependencies(
        `${extReq.title} ${extReq.description} ${extReq.sourceQuote ?? ""}`
      );
      if (labelInfo.declaredLabel) {
        labelToId.set(labelInfo.declaredLabel, assignedId);
      }

      let sourceQuote = extReq.sourceQuote;
      let startOffset: number | null = null;
      let endOffset: number | null = null;

      if (sourceQuote && sourceQuote.trim().length > 0) {
        const match = locateSourceQuote(normalizedRaw, sourceQuote, cursor);
        if (match.start !== null && match.end !== null && match.matchedQuote) {
          sourceQuote = match.matchedQuote;
          startOffset = match.start;
          endOffset = match.end;
          if (match.end > cursor) {
            cursor = match.end;
          }
        }
      } else if (extReq.origin === "explicit_client_requirement" && extReq.status !== "missing") {
        // Attempt locating description snippet only if exact sentence matches raw text
        const fallbackLoc = locateSourceQuote(
          normalizedRaw,
          extReq.description,
          cursor
        );
        if (fallbackLoc.start !== null && fallbackLoc.end !== null) {
          sourceQuote = fallbackLoc.matchedQuote;
          startOffset = fallbackLoc.start;
          endOffset = fallbackLoc.end;
        }
      }

      const detConstraints = extractConstraints(
        sourceQuote ?? extReq.description,
        assignedId
      );
      const mergedConstraints = mergeConstraints(
        extReq.constraints.map((c, idx) => ({
          ...c,
          id: c.id || `${assignedId}-C${idx + 1}`,
        })),
        detConstraints
      );

      const scannedVague = scanVagueTerms(
        `${extReq.title} ${extReq.description} ${sourceQuote ?? ""}`
      );
      const allVagueTerms = Array.from(
        new Set([...extReq.vagueTerms, ...scannedVague])
      );

      const ambiguityDetails = buildAmbiguityDetails(
        allVagueTerms,
        extReq.whyAmbiguous,
        extReq.missingMeasurableInfo
      );

      let status = extReq.status;
      if (
        status === "confirmed" &&
        allVagueTerms.length > 0 &&
        mergedConstraints.filter((c) => c.category === "numeric").length === 0
      ) {
        status = "ambiguous";
      }

      const safeTitle =
        extReq.title.trim().length >= 3
          ? extReq.title.trim()
          : deriveTitleFromClause(extReq.description || assignedId);

      const scopeTags = extractPurchaseScope(
        `${extReq.title} ${extReq.description} ${sourceQuote ?? ""}`
      );
      const mergedConditions = Array.from(
        new Set([...extReq.conditions, ...scopeTags])
      );

      const item: RequirementItem = {
        id: assignedId,
        title: safeTitle,
        description: extReq.description || safeTitle,
        category:
          extReq.category || inferRequirementCategory(extReq.description, domain),
        type: extReq.type,
        status,
        origin: extReq.origin,
        approvalStatus: "unreviewed",
        actor: extReq.actor,
        action: extReq.action,
        object: extReq.object,
        preconditions: extReq.preconditions,
        postconditions: extReq.postconditions,
        conditions: mergedConditions,
        constraints: mergedConstraints,
        dependencies: [],
        priority: extReq.priority,
        sourceQuote: sourceQuote ?? null,
        sourceStartOffset: startOffset,
        sourceEndOffset: endOffset,
        acceptanceCriteria: extReq.acceptanceCriteria,
        ambiguityDetails,
        riskReferences: [],
        clarificationReferences: [],
        stakeholderOwner: null,
        businessObjectiveIds: [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      compiledItems.push({
        item,
        rawDepTempIds: extReq.dependsOnTempIds,
        rawDepLabels: labelInfo.referencedLabels,
        rawDepIds: labelInfo.referencedIds,
      });
    }
  } else {
    // Deterministic compiler fallback (zero LLM)
    const rawClauses = segmentText(normalizedRaw);
    const filteredClauses = rawClauses.filter(
      (clause) => !isPureGreetingClause(clause) && !isPromptInjectionClause(clause)
    );
    const clauses = filteredClauses.length > 0 ? filteredClauses : rawClauses;
    for (const clause of clauses) {
      const reqType = classifyRequirementType(clause);
      const assignedId =
        reqType === "non_functional"
          ? padId("NFR", nfrCounter++)
          : padId("FR", frCounter++);

      const labelInfo = extractRequirementLabelAndDependencies(clause);
      if (labelInfo.declaredLabel) {
        labelToId.set(labelInfo.declaredLabel, assignedId);
      }

      const loc = locateSourceQuote(normalizedRaw, clause, cursor);
      const matchedQuote = loc.matchedQuote ?? clause;
      if (loc.end !== null && loc.end > cursor) {
        cursor = loc.end;
      }

      const constraints = extractConstraints(clause, assignedId);
      const scopeTags = extractPurchaseScope(clause);
      const vagueTerms = scanVagueTerms(clause);
      const ambiguityDetails = buildAmbiguityDetails(vagueTerms);
      const status =
        vagueTerms.length > 0 &&
        constraints.filter((c) => c.category === "numeric").length === 0
          ? "ambiguous"
          : "confirmed";

      const aao = extractActorActionObject(clause);
      const priority: PriorityLevel = inferPriority(clause, reqType);
      const acceptanceCriteria = deriveDeterministicAcceptanceCriteria(
        clause,
        constraints,
        vagueTerms
      );

      const item: RequirementItem = {
        id: assignedId,
        title: deriveTitleFromClause(clause),
        description: clause,
        category: inferRequirementCategory(clause, domain),
        type: reqType,
        status,
        origin: "explicit_client_requirement",
        approvalStatus: "unreviewed",
        actor: aao.actor,
        action: aao.action,
        object: aao.object,
        preconditions: [],
        postconditions: [],
        conditions: scopeTags,
        constraints,
        dependencies: [],
        priority,
        sourceQuote: matchedQuote,
        sourceStartOffset: loc.start,
        sourceEndOffset: loc.end,
        acceptanceCriteria,
        ambiguityDetails,
        riskReferences: [],
        clarificationReferences: [],
        stakeholderOwner: null,
        businessObjectiveIds: [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      compiledItems.push({
        item,
        rawDepTempIds: [],
        rawDepLabels: labelInfo.referencedLabels,
        rawDepIds: labelInfo.referencedIds,
      });
    }
  }

  // Resolve dependencies (tempIds, "Requirement A/B/C" labels, or direct IDs)
  for (const entry of compiledItems) {
    const resolved = new Set<string>();
    for (const tempDep of entry.rawDepTempIds) {
      const mapped = tempIdToId.get(tempDep) ?? tempDep;
      if (mapped !== entry.item.id) resolved.add(mapped);
    }
    for (const lbl of entry.rawDepLabels) {
      const mapped = labelToId.get(lbl);
      if (mapped && mapped !== entry.item.id) {
        resolved.add(mapped);
      } else if (!mapped) {
        // Keep unresolved label so missing dependency detector can surface it if relevant
        resolved.add(lbl);
      }
    }
    for (const rawId of entry.rawDepIds) {
      if (rawId !== entry.item.id) resolved.add(rawId);
    }
    entry.item.dependencies = Array.from(resolved);
  }

  const requirements = compiledItems.map((c) => c.item);

  // Target users & business objectives
  const targetUsers =
    extraction?.targetUsers && extraction.targetUsers.length > 0
      ? extraction.targetUsers
      : deriveTargetUsers(requirements, domain);

  const rawObjectives =
    extraction?.businessObjectives && extraction.businessObjectives.length > 0
      ? extraction.businessObjectives
      : [
          `Deliver a verified ${domain.replace(/_/g, " ")} solution matching stated client scope without unresolved contradictions.`,
        ];

  const businessObjectives = rawObjectives.map((stmt, idx) => ({
    id: padId("OBJ", idx + 1),
    statement: stmt,
    linkedRequirementIds: requirements.slice(0, 5).map((r) => r.id),
  }));

  if (businessObjectives[0]) {
    for (const req of requirements) {
      if (req.businessObjectiveIds.length === 0) {
        req.businessObjectiveIds.push(businessObjectives[0].id);
      }
    }
  }

  const assumptions = (extraction?.assumptions ?? []).map((a, idx) => ({
    id: padId("ASM", idx + 1),
    statement: a.statement,
    origin: "ai_inferred_assumption" as const,
    rationales: a.rationale,
    linkedRequirementIds: requirements
      .filter((r) => r.origin === "ai_inferred_assumption")
      .map((r) => r.id),
    acceptedByHuman: false,
  }));

  const deliverables: DeliverableItem[] =
    extraction?.deliverables && extraction.deliverables.length > 0
      ? extraction.deliverables.map((title, idx) => ({
          id: padId("DEL", idx + 1),
          title,
          completed: false,
          linkedRequirementIds: requirements.map((r) => r.id),
        }))
      : deriveDeterministicDeliverables(requirements, domain);

  const stakeholders = deriveStakeholders(requirements, targetUsers);
  if (stakeholders[0]) {
    for (const req of requirements) {
      if (!req.stakeholderOwner) {
        req.stakeholderOwner = stakeholders[0].name;
      }
    }
  }

  // Remap fsmCandidate linkedRequirementId from tempId if LLM supplied one
  let fsmCandidate: FSMModelInput | null = null;
  if (extraction?.fsmCandidate) {
    fsmCandidate = {
      ...extraction.fsmCandidate,
      transitions: extraction.fsmCandidate.transitions.map((t) => ({
        ...t,
        linkedRequirementId: t.linkedRequirementId
          ? (tempIdToId.get(t.linkedRequirementId) ?? t.linkedRequirementId)
          : null,
      })),
      constraints: extraction.fsmCandidate.constraints.map((c) => ({
        ...c,
        linkedRequirementId: c.linkedRequirementId
          ? (tempIdToId.get(c.linkedRequirementId) ?? c.linkedRequirementId)
          : null,
      })),
    };
  } else {
    fsmCandidate = buildWorkflowFSMCandidate(requirements, domain);
  }

  const summary =
    extraction?.summary?.trim() ||
    `Compiled ${requirements.length} requirement statement(s) in the ${domain.replace(/_/g, " ")} domain with ${detectedCapabilities.length} detected capability signal(s).`;

  const rir: RIRDocument = {
    rirVersion: "1.0.0",
    projectId: `proj_${createIdSuffix()}`,
    projectTitle,
    summary,
    domain,
    detectedCapabilities,
    businessObjectives,
    targetUsers,
    stakeholders,
    originalRequestText: normalizedRaw,
    requirements,
    assumptions,
    deliverables,
    fsmCandidate,
    createdAt: now,
    updatedAt: now,
  };

  return RIRDocumentSchema.parse(rir);
}

function deriveDeterministicDeliverables(
  requirements: RequirementItem[],
  domain: ProjectDomain
): DeliverableItem[] {
  return deriveDeliverables(requirements, domain);
}
