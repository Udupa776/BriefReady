import { PUBLIC_REFERENCES } from "@/knowledge";
import type {
  DependencyEdge,
  DependencyGraphResult,
  DependencyNode,
  ExplainabilityPayload,
  MissingDependency,
  RequirementItem,
  RIRDocument,
} from "@/types";

function canonicalizeCycle(rawCycle: string[]): string[] {
  if (rawCycle.length <= 1) return rawCycle;
  const body =
    rawCycle[0] === rawCycle[rawCycle.length - 1]
      ? rawCycle.slice(0, -1)
      : [...rawCycle];
  if (body.length === 0) return rawCycle;

  let minIdx = 0;
  for (let i = 1; i < body.length; i++) {
    const curr = body[i];
    const minVal = body[minIdx];
    if (curr !== undefined && minVal !== undefined && curr < minVal) {
      minIdx = i;
    }
  }
  const rotated = [...body.slice(minIdx), ...body.slice(0, minIdx)];
  const first = rotated[0];
  if (first !== undefined) {
    rotated.push(first);
  }
  return rotated;
}

/**
 * Analyzes directed requirement dependencies (`A -> B` means `A` depends on `B`)
 * using 3-color DFS cycle detection, missing-target checking, topological sort,
 * and reverse transitive impact calculation.
 */
export function analyzeDependencyGraph(
  rir: RIRDocument
): DependencyGraphResult & { findings: ExplainabilityPayload[] } {
  const reqMap = new Map<string, RequirementItem>();
  for (const req of rir.requirements) {
    reqMap.set(req.id, req);
  }

  const adj = new Map<string, string[]>();
  const reverseAdj = new Map<string, string[]>();
  const missingDependencies: MissingDependency[] = [];
  const missingTargetsSet = new Set<string>();
  const edges: DependencyEdge[] = [];

  for (const req of rir.requirements) {
    adj.set(req.id, []);
    if (!reverseAdj.has(req.id)) reverseAdj.set(req.id, []);
  }

  for (const req of rir.requirements) {
    const uniqueDeps = Array.from(new Set(req.dependencies));
    for (const targetId of uniqueDeps) {
      const targetExists = reqMap.has(targetId);
      if (!targetExists) {
        missingDependencies.push({
          sourceId: req.id,
          missingTargetId: targetId,
        });
        missingTargetsSet.add(targetId);
        edges.push({
          id: `${req.id}->${targetId}`,
          source: req.id,
          target: targetId,
          isCyclic: false,
          isMissingTarget: true,
        });
      } else {
        adj.get(req.id)?.push(targetId);
        const rev = reverseAdj.get(targetId) ?? [];
        rev.push(req.id);
        reverseAdj.set(targetId, rev);
        edges.push({
          id: `${req.id}->${targetId}`,
          source: req.id,
          target: targetId,
          isCyclic: false,
          isMissingTarget: false,
        });
      }
    }
  }

  // 3-color DFS cycle detection: 0 = unvisited, 1 = visiting, 2 = visited
  const color = new Map<string, 0 | 1 | 2>();
  for (const req of rir.requirements) {
    color.set(req.id, 0);
  }

  const stack: string[] = [];
  const cycleKeySet = new Set<string>();
  const cycles: string[][] = [];

  function dfs(nodeId: string): void {
    color.set(nodeId, 1);
    stack.push(nodeId);

    const neighbors = adj.get(nodeId) ?? [];
    for (const neighbor of neighbors) {
      const neighborColor = color.get(neighbor) ?? 0;
      if (neighborColor === 1) {
        const idx = stack.indexOf(neighbor);
        if (idx !== -1) {
          const rawCycle = [...stack.slice(idx), neighbor];
          const canonical = canonicalizeCycle(rawCycle);
          const key = canonical.join("->");
          if (!cycleKeySet.has(key)) {
            cycleKeySet.add(key);
            cycles.push(canonical);
          }
        }
      } else if (neighborColor === 0) {
        dfs(neighbor);
      }
    }

    stack.pop();
    color.set(nodeId, 2);
  }

  for (const req of rir.requirements) {
    if (color.get(req.id) === 0) {
      dfs(req.id);
    }
  }

  const cyclicNodeSet = new Set<string>();
  const cyclicEdgeSet = new Set<string>();
  for (const cycle of cycles) {
    for (let i = 0; i < cycle.length - 1; i++) {
      const u = cycle[i];
      const v = cycle[i + 1];
      if (u && v) {
        cyclicNodeSet.add(u);
        cyclicNodeSet.add(v);
        cyclicEdgeSet.add(`${u}->${v}`);
      }
    }
  }

  for (const edge of edges) {
    if (cyclicEdgeSet.has(`${edge.source}->${edge.target}`)) {
      edge.isCyclic = true;
    }
  }

  // Topological order (prerequisites before dependents) when DAG is acyclic
  let topologicalOrder: string[] | null = null;
  if (cycles.length === 0) {
    const visited = new Set<string>();
    const order: string[] = [];

    const visitTopo = (nodeId: string): void => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      const deps = adj.get(nodeId) ?? [];
      for (const dep of deps) {
        visitTopo(dep);
      }
      order.push(nodeId);
    };

    for (const req of rir.requirements) {
      visitTopo(req.id);
    }
    topologicalOrder = order;
  }

  // Reverse transitive impact map: if X changes, who depends on X?
  const impactMap: Record<string, string[]> = {};
  for (const req of rir.requirements) {
    const impacted = new Set<string>();
    const queue: string[] = [...(reverseAdj.get(req.id) ?? [])];
    while (queue.length > 0) {
      const curr = queue.shift();
      if (!curr || curr === req.id || impacted.has(curr)) continue;
      impacted.add(curr);
      const nextDependents = reverseAdj.get(curr) ?? [];
      for (const dep of nextDependents) {
        if (!impacted.has(dep) && dep !== req.id) {
          queue.push(dep);
        }
      }
    }
    impactMap[req.id] = Array.from(impacted).sort();
  }

  const nodes: DependencyNode[] = rir.requirements.map((req) => {
    const inCycle = cyclicNodeSet.has(req.id);
    const impactCount = impactMap[req.id]?.length ?? 0;
    const isHighRisk =
      inCycle ||
      req.status === "conflicting" ||
      req.priority === "critical" ||
      impactCount >= 2;
    return {
      id: req.id,
      label: req.title,
      status: req.status,
      priority: req.priority,
      inCycle,
      isMissingTarget: false,
      isHighRisk,
      impactCount,
    };
  });

  for (const missingId of missingTargetsSet) {
    nodes.push({
      id: missingId,
      label: `Missing target (${missingId})`,
      status: "missing",
      priority: "high",
      inCycle: false,
      isMissingTarget: true,
      isHighRisk: true,
      impactCount: 0,
    });
  }

  const findings: ExplainabilityPayload[] = [];
  let fndSeq = 1;

  for (const cycle of cycles) {
    const uniqueReqs = Array.from(new Set(cycle));
    const sourceEvidence = uniqueReqs
      .map((id) => reqMap.get(id))
      .filter((r): r is RequirementItem => Boolean(r))
      .map((r) => ({
        requirementId: r.id,
        quote: r.sourceQuote,
        startOffset: r.sourceStartOffset,
        endOffset: r.sourceEndOffset,
        isExactMatch:
          r.sourceStartOffset !== null && r.sourceEndOffset !== null,
      }));

    findings.push({
      findingId: `FND-DEP-${String(fndSeq++).padStart(3, "0")}`,
      origin: "graph_analysis",
      classification: "dependency_cycle",
      severity: "critical",
      title: `Circular requirement dependency detected (${cycle.join(" → ")})`,
      affectedRequirementIds: uniqueReqs,
      sourceEvidence,
      triggeredRuleIds: ["DEP-CYCLE-001"],
      references: [PUBLIC_REFERENCES.NASA_SE_DEPENDENCY_CONSISTENCY],
      detectionMethodology:
        "Deterministic 3-color Depth-First Search (DFS) over the directed requirement dependency graph.",
      structuredEvidence: {
        cyclePath: cycle,
        edgeCount: cycle.length - 1,
      },
      explanation: `A circular dependency cycle (${cycle.join(" → ")}) prevents establishing a valid implementation or verification order.`,
      potentialImpact:
        "Teams cannot sequence delivery or complete initialization without breaking or decoupling at least one dependency edge.",
      verificationStatus: "verified_deterministic",
      suggestedResolution:
        "Break the cycle by introducing an intermediate interface/default state or inverting one dependency direction.",
      clarificationQuestion: `Which dependency in ${cycle.join(" → ")} should execute independently or be decoupled first?`,
      limitations:
        "Graph analysis evaluates explicit dependency links recorded in RIR; implicit prose dependencies not linked in dependencies[] are not included.",
    });
  }

  for (const missing of missingDependencies) {
    const srcReq = reqMap.get(missing.sourceId);
    findings.push({
      findingId: `FND-DEP-${String(fndSeq++).padStart(3, "0")}`,
      origin: "graph_analysis",
      classification: "missing_dependency",
      severity: "high",
      title: `Missing dependency target ${missing.missingTargetId} referenced by ${missing.sourceId}`,
      affectedRequirementIds: [missing.sourceId],
      sourceEvidence: srcReq
        ? [
            {
              requirementId: srcReq.id,
              quote: srcReq.sourceQuote,
              startOffset: srcReq.sourceStartOffset,
              endOffset: srcReq.sourceEndOffset,
              isExactMatch:
                srcReq.sourceStartOffset !== null &&
                srcReq.sourceEndOffset !== null,
            },
          ]
        : [],
      triggeredRuleIds: ["DEP-MISSING-001"],
      references: [PUBLIC_REFERENCES.NASA_SE_DEPENDENCY_CONSISTENCY],
      detectionMethodology:
        "Deterministic referential integrity check verifying every declared dependency target exists in RIRDocument.requirements.",
      structuredEvidence: {
        sourceId: missing.sourceId,
        missingTargetId: missing.missingTargetId,
      },
      explanation: `Requirement ${missing.sourceId} declares a dependency on "${missing.missingTargetId}", which does not exist in the current requirement set.`,
      potentialImpact:
        "Unresolved prerequisite requirements lead to blocked implementation tasks and incomplete acceptance scope.",
      verificationStatus: "verified_deterministic",
      suggestedResolution: `Define the missing prerequisite requirement "${missing.missingTargetId}" or remove the stale dependency reference from ${missing.sourceId}.`,
      clarificationQuestion: `What specific prerequisite capability is "${missing.missingTargetId}" expected to provide for ${missing.sourceId}?`,
      limitations:
        "Referential checks inspect declared RIR dependency IDs only.",
    });
  }

  return {
    nodes,
    edges,
    cycles,
    topologicalOrder,
    missingDependencies,
    impactMap,
    findings,
  };
}
