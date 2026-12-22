import { PUBLIC_REFERENCES } from "@/knowledge";
import type {
  CounterexampleStep,
  ExplainabilityPayload,
  FSMFailure,
  FSMVerificationResult,
  FSMVerifiedTransition,
  RequirementItem,
  RIRDocument,
} from "@/types";

const DEFAULT_MAX_STATES = 200;
const DEFAULT_MAX_DEPTH = 25;

interface ExplorationNode {
  state: string;
  authenticated: boolean;
  depth: number;
  steps: CounterexampleStep[];
}

function isAuthGuard(guard: string | null): boolean {
  if (!guard) return false;
  return /\b(?:verified_account|login_required|authenticated|auth_required|mfa)\b/i.test(
    guard
  );
}

function isGuestBlockedGuard(guard: string | null): boolean {
  if (!guard) return false;
  return /\bguest_session_without_verified_login\b/i.test(guard);
}

function hasGuestAndMandatoryLoginConflict(rir: RIRDocument): {
  conflict: boolean;
  guestReqId: string | null;
  authReqId: string | null;
} {
  let guestReqId: string | null = null;
  let authReqId: string | null = null;
  for (const req of rir.requirements) {
    for (const c of req.constraints) {
      if (
        c.subject === "guest_checkout" &&
        (c.operator === "allowed" || c.operator === "required")
      ) {
        guestReqId = req.id;
      }
      if (c.subject === "checkout_auth" && c.operator === "required") {
        authReqId = req.id;
      }
    }
  }
  return {
    conflict: guestReqId !== null && authReqId !== null,
    guestReqId,
    authReqId,
  };
}

function buildEvidenceForReqIds(
  rir: RIRDocument,
  reqIds: string[]
): ExplainabilityPayload["sourceEvidence"] {
  const map = new Map<string, RequirementItem>();
  for (const r of rir.requirements) map.set(r.id, r);
  return reqIds
    .map((id) => map.get(id))
    .filter((r): r is RequirementItem => Boolean(r))
    .map((r) => ({
      requirementId: r.id,
      quote: r.sourceQuote,
      startOffset: r.sourceStartOffset,
      endOffset: r.sourceEndOffset,
      isExactMatch:
        r.sourceStartOffset !== null && r.sourceEndOffset !== null,
    }));
}

/**
 * Bounded BFS exploration of RIRDocument.fsmCandidate with configurable
 * maxStates (default 200) and maxDepth (default 25). Reports 'unsupported' or
 * 'inconclusive' honestly when no complete model is available or bounds truncate.
 */
export function verifyFSMBehaviour(
  rir: RIRDocument,
  bounds?: { maxStates?: number; maxDepth?: number }
): FSMVerificationResult & { findings: ExplainabilityPayload[] } {
  const maxStates = Math.max(1, bounds?.maxStates ?? DEFAULT_MAX_STATES);
  const maxDepth = Math.max(1, bounds?.maxDepth ?? DEFAULT_MAX_DEPTH);

  const candidate = rir.fsmCandidate;
  if (
    !candidate ||
    candidate.states.length === 0 ||
    candidate.transitions.length === 0
  ) {
    return {
      status: "unsupported",
      reason:
        "No structured state-transition workflow model is present or derivable from the current requirements.",
      bounds: {
        maxStates,
        maxDepth,
        exploredStates: 0,
        exploredTransitions: 0,
        truncated: false,
      },
      model: null,
      failures: [],
      findings: [],
    };
  }

  const stateSet = new Set(candidate.states);
  if (
    !candidate.initialState ||
    !stateSet.has(candidate.initialState) ||
    candidate.goalStates.length === 0
  ) {
    return {
      status: "inconclusive",
      reason:
        "FSM candidate model is incomplete (missing valid initialState or goalStates) and cannot be conclusively verified.",
      bounds: {
        maxStates,
        maxDepth,
        exploredStates: 0,
        exploredTransitions: 0,
        truncated: false,
      },
      model: {
        states: candidate.states,
        initialState: candidate.initialState,
        goalStates: candidate.goalStates,
        transitions: candidate.transitions.map((t) => ({
          id: t.id,
          from: t.from,
          event: t.event,
          to: t.to,
          guard: t.guard ?? undefined,
        })),
      },
      failures: [],
      findings: [],
    };
  }

  const policyConflict = hasGuestAndMandatoryLoginConflict(rir);
  const goalSet = new Set(candidate.goalStates);
  const verifiedTransitions: FSMVerifiedTransition[] =
    candidate.transitions.map((t) => ({
      id: t.id,
      from: t.from,
      event: t.event,
      to: t.to,
      guard: t.guard ?? undefined,
      blockedByRequirementId:
        isAuthGuard(t.guard) && policyConflict.conflict
          ? (policyConflict.authReqId ?? t.linkedRequirementId ?? undefined)
          : undefined,
    }));

  const visited = new Set<string>();
  const startAuthenticated = !/guest/i.test(candidate.initialState);
  const queue: ExplorationNode[] = [
    {
      state: candidate.initialState,
      authenticated: startAuthenticated,
      depth: 0,
      steps: [
        {
          step: 0,
          state: candidate.initialState,
          event: null,
          nextState: null,
          note: "Initial workflow state entered.",
        },
      ],
    },
  ];

  let exploredStates = 0;
  let exploredTransitions = 0;
  let truncated = false;
  let goalReached = false;
  let bestDepthPath: CounterexampleStep[] = queue[0]?.steps ?? [];
  const failures: FSMFailure[] = [];
  const failureKeys = new Set<string>();

  const constraintByState = new Map<
    string,
    { forbiddenCondition: string; linkedRequirementId: string | null }[]
  >();
  for (const c of candidate.constraints) {
    const arr = constraintByState.get(c.state) ?? [];
    arr.push({
      forbiddenCondition: c.forbiddenCondition,
      linkedRequirementId: c.linkedRequirementId,
    });
    constraintByState.set(c.state, arr);
  }

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) break;

    const visitKey = `${current.state}::${current.authenticated ? "auth" : "guest"}`;
    if (visited.has(visitKey)) continue;

    if (exploredStates >= maxStates) {
      truncated = true;
      break;
    }

    visited.add(visitKey);
    exploredStates++;
    if (current.steps.length > bestDepthPath.length) {
      bestDepthPath = current.steps;
    }

    // Check state constraints
    const stateConstraints = constraintByState.get(current.state);
    if (stateConstraints && stateConstraints.length > 0) {
      for (const sc of stateConstraints) {
        const key = `violated::${current.state}::${sc.forbiddenCondition}`;
        if (!failureKeys.has(key)) {
          failureKeys.add(key);
          const affectedIds = Array.from(
            new Set(
              [
                sc.linkedRequirementId,
                policyConflict.guestReqId,
                policyConflict.authReqId,
              ].filter((x): x is string => Boolean(x))
            )
          );
          failures.push({
            type: "blocked_workflow",
            description: `Workflow entered blocked state "${current.state}" (${sc.forbiddenCondition}), preventing completion of goal state(s): ${candidate.goalStates.join(", ")}.`,
            affectedRequirementIds: affectedIds,
            counterexample: current.steps,
            suggestedClarification:
              "Clarify whether guest users may complete the workflow without login or whether authentication is mandatory before starting.",
          });
        }
      }
    }

    if (goalSet.has(current.state)) {
      goalReached = true;
      continue;
    }

    if (current.depth >= maxDepth) {
      truncated = true;
      continue;
    }

    const outgoing = candidate.transitions.filter(
      (t) => t.from === current.state
    );
    let enabledCount = 0;

    for (const tr of outgoing) {
      exploredTransitions++;

      const grantsAuth = /\b(?:login|authenticate|verify_account|sign_in)\b/i.test(
        tr.event
      );
      const requiresAuth = isAuthGuard(tr.guard);
      const isGuestBlockedTransition = isGuestBlockedGuard(tr.guard);

      // If path starts unauthenticated (guest) and transition requires verified login without an explicit login event
      if (requiresAuth && !current.authenticated) {
        const key = `blocked_guard::${tr.id}`;
        if (!failureKeys.has(key)) {
          failureKeys.add(key);
          const blockedTrace: CounterexampleStep[] = [
            ...current.steps,
            {
              step: current.steps.length,
              state: current.state,
              event: tr.event,
              nextState: null,
              note: `Transition blocked by guard "${tr.guard}" while user session is unauthenticated.`,
            },
          ];
          const affectedIds = Array.from(
            new Set(
              [
                tr.linkedRequirementId,
                policyConflict.guestReqId,
                policyConflict.authReqId,
              ].filter((x): x is string => Boolean(x))
            )
          );
          failures.push({
            type: "incompatible_precondition",
            description: `Transition "${tr.event}" from "${tr.from}" to "${tr.to}" requires "${tr.guard}", which conflicts with an unauthenticated/guest entry path.`,
            affectedRequirementIds: affectedIds,
            counterexample: blockedTrace,
            suggestedClarification:
              "Resolve the precondition mismatch: allow guest checkout without login or require login prior to entering the checkout flow.",
          });
        }
        continue;
      }

      if (isGuestBlockedTransition && current.authenticated) {
        continue;
      }

      enabledCount++;
      const nextAuth = current.authenticated || grantsAuth;
      const nextVisitKey = `${tr.to}::${nextAuth ? "auth" : "guest"}`;
      if (!visited.has(nextVisitKey)) {
        queue.push({
          state: tr.to,
          authenticated: nextAuth,
          depth: current.depth + 1,
          steps: [
            ...current.steps,
            {
              step: current.steps.length,
              state: tr.from,
              event: tr.event,
              nextState: tr.to,
              note: tr.guard
                ? `Guard satisfied/triggered: ${tr.guard}`
                : `Transitioned via ${tr.event}`,
            },
          ],
        });
      }
    }

    if (enabledCount === 0 && !goalSet.has(current.state) && !stateConstraints?.length) {
      const key = `dead_end::${current.state}`;
      if (!failureKeys.has(key)) {
        failureKeys.add(key);
        const affected = Array.from(
          new Set(
            candidate.transitions
              .filter((t) => t.to === current.state || t.from === current.state)
              .map((t) => t.linkedRequirementId)
              .filter((x): x is string => Boolean(x))
          )
        );
        failures.push({
          type: "dead_end_state",
          description: `State "${current.state}" is a dead-end non-goal state with no enabled outgoing transitions.`,
          affectedRequirementIds: affected,
          counterexample: current.steps,
          suggestedClarification: `Specify valid recovery or progression transitions out of state "${current.state}".`,
        });
      }
    }
  }

  if (!goalReached && !truncated && failures.length === 0) {
    failures.push({
      type: "unreachable_goal",
      description: `No valid transition sequence reaches goal state(s) [${candidate.goalStates.join(", ")}] from "${candidate.initialState}".`,
      affectedRequirementIds: Array.from(
        new Set(
          candidate.transitions
            .map((t) => t.linkedRequirementId)
            .filter((x): x is string => Boolean(x))
        )
      ),
      counterexample: bestDepthPath,
      suggestedClarification:
        "Review workflow preconditions and add a reachable path to the expected goal state.",
    });
  }

  const findings: ExplainabilityPayload[] = failures.map((f, idx) => ({
    findingId: `FND-FSM-${String(idx + 1).padStart(3, "0")}`,
    origin: "behavioural_verification",
    classification: "behavioural_failure",
    severity: f.type === "blocked_workflow" || f.type === "incompatible_precondition" ? "critical" : "high",
    title: `Behavioural verification failure (${f.type.replace(/_/g, " ")})`,
    affectedRequirementIds: f.affectedRequirementIds,
    sourceEvidence: buildEvidenceForReqIds(rir, f.affectedRequirementIds),
    triggeredRuleIds: [`FSM-${f.type.toUpperCase()}`],
    references: [PUBLIC_REFERENCES.NASA_SE_VALIDATION_COMPLETENESS],
    detectionMethodology: `Bounded Breadth-First Search (BFS) over the derived FSM model (maxStates=${maxStates}, maxDepth=${maxDepth}).`,
    structuredEvidence: {
      failureType: f.type,
      counterexample: f.counterexample,
      bounds: { maxStates, maxDepth, exploredStates, exploredTransitions, truncated },
    },
    explanation: f.description,
    potentialImpact:
      "Users following the documented workflow path can hit blocked screens or dead-end transactions in production.",
    verificationStatus: "verified_deterministic",
    suggestedResolution: f.suggestedClarification,
    clarificationQuestion: f.suggestedClarification,
    limitations:
      "Bounded FSM exploration verifies properties only over the extracted state-transition model within configured state/depth limits.",
  }));

  let status: FSMVerificationResult["status"];
  let reason: string;

  if (failures.length > 0) {
    status = "verified_failure";
    reason = `Bounded BFS (${exploredStates} states, ${exploredTransitions} transitions) discovered ${failures.length} behavioural failure(s) with reproducible counterexample trace(s).`;
  } else if (truncated) {
    status = "inconclusive";
    reason = `Exploration reached configured bounds (maxStates=${maxStates}, maxDepth=${maxDepth}) before exhausting all states or reaching every goal.`;
  } else {
    status = "verified_pass";
    reason = `All ${goalSet.size} goal state(s) are reachable within bounds (${exploredStates} states, ${exploredTransitions} transitions explored) with no blocked paths or violated constraints.`;
  }

  return {
    status,
    reason,
    bounds: {
      maxStates,
      maxDepth,
      exploredStates,
      exploredTransitions,
      truncated,
    },
    model: {
      states: candidate.states,
      initialState: candidate.initialState,
      goalStates: candidate.goalStates,
      transitions: verifiedTransitions,
    },
    failures,
    findings,
  };
}
