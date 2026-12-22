import type {
  RIRDocument,
  ScopeImpactReport,
  VerificationReport,
} from "@/types";
import { analyzeDependencyGraph } from "../verification/dependencyGraph";

/**
 * Analyzes direct and transitive dependency, deliverable, and business-objective
 * impact when one or more requirement IDs change.
 */
export function analyzeScopeImpact(
  rir: RIRDocument,
  changedRequirementIds: string[],
  verification?: VerificationReport
): ScopeImpactReport {
  const uniqueChanged = Array.from(new Set(changedRequirementIds));
  const depGraph = verification?.dependencyGraph ?? analyzeDependencyGraph(rir);

  // Direct dependents: requirements whose `dependencies` directly include any changed ID
  const directSet = new Set<string>();
  for (const req of rir.requirements) {
    if (
      !uniqueChanged.includes(req.id) &&
      req.dependencies.some((d) => uniqueChanged.includes(d))
    ) {
      directSet.add(req.id);
    }
  }

  // Transitive dependents via impactMap
  const transitiveSet = new Set<string>();
  for (const changedId of uniqueChanged) {
    const impacted = depGraph.impactMap[changedId] ?? [];
    for (const id of impacted) {
      if (!uniqueChanged.includes(id)) {
        transitiveSet.add(id);
      }
    }
  }

  const allAffectedSet = new Set([...uniqueChanged, ...transitiveSet]);

  const impactedDeliverables = rir.deliverables
    .filter((d) => d.linkedRequirementIds.some((id) => allAffectedSet.has(id)))
    .map((d) => `${d.id}: ${d.title}`);

  const impactedObjectives = rir.businessObjectives
    .filter((o) => o.linkedRequirementIds.some((id) => allAffectedSet.has(id)))
    .map((o) => `${o.id}: ${o.statement}`);

  const changedReqs = rir.requirements.filter((r) =>
    uniqueChanged.includes(r.id)
  );
  const unresolvedChanged = changedReqs.filter(
    (r) => r.status === "ambiguous" || r.status === "conflicting"
  ).length;
  const readinessDeltaEstimate =
    uniqueChanged.length === 0
      ? 0
      : Math.max(
          -20,
          Math.min(
            15,
            unresolvedChanged * 5 - transitiveSet.size * 2
          )
        );

  const directlyImpactedIds = Array.from(directSet).sort();
  const transitivelyImpactedIds = Array.from(transitiveSet).sort();

  const summary =
    uniqueChanged.length === 0
      ? "No requirements selected for scope impact analysis."
      : `Modifying ${uniqueChanged.join(", ")} directly affects ${directlyImpactedIds.length} requirement(s), transitively impacts ${transitivelyImpactedIds.length} requirement(s), spans ${impactedDeliverables.length} deliverable(s), and touches ${impactedObjectives.length} business objective(s).`;

  return {
    changedRequirementIds: uniqueChanged,
    directlyImpactedIds,
    transitivelyImpactedIds,
    impactedDeliverables,
    impactedObjectives,
    readinessDeltaEstimate,
    summary,
  };
}
