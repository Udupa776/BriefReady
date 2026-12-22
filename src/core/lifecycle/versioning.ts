import type {
  ModifiedRequirementDiff,
  RequirementItem,
  RevisionSnapshot,
  RIRDocument,
  VersionDiff,
} from "@/types";

function cloneRIR(rir: RIRDocument): RIRDocument {
  return JSON.parse(JSON.stringify(rir)) as RIRDocument;
}

/**
 * Creates an immutable revision snapshot of the RIR alongside readiness and risk counts.
 */
export function createRevisionSnapshot(
  rir: RIRDocument,
  readinessScore: number,
  riskCount: number,
  options?: { version?: number; label?: string; author?: string }
): RevisionSnapshot {
  const maxReqVersion = rir.requirements.reduce(
    (max, r) => Math.max(max, r.version),
    1
  );
  const version = options?.version ?? maxReqVersion;
  return {
    version,
    label: options?.label ?? `Revision v${version}`,
    createdAt: new Date().toISOString(),
    author: options?.author ?? "BriefReady User",
    rirSnapshot: cloneRIR(rir),
    readinessScore: Math.max(0, Math.min(100, Math.round(readinessScore))),
    riskCount: Math.max(0, Math.round(riskCount)),
  };
}

const COMPARABLE_FIELDS: (keyof RequirementItem)[] = [
  "title",
  "description",
  "category",
  "type",
  "status",
  "origin",
  "approvalStatus",
  "priority",
  "actor",
  "action",
  "object",
  "preconditions",
  "postconditions",
  "conditions",
  "constraints",
  "dependencies",
  "sourceQuote",
  "acceptanceCriteria",
  "ambiguityDetails",
  "stakeholderOwner",
  "businessObjectiveIds",
];

/**
 * Computes added, removed, and field-level modified requirements between two RevisionSnapshots.
 */
export function diffRevisions(
  from: RevisionSnapshot,
  to: RevisionSnapshot
): VersionDiff {
  const fromMap = new Map<string, RequirementItem>();
  const toMap = new Map<string, RequirementItem>();

  for (const r of from.rirSnapshot.requirements) fromMap.set(r.id, r);
  for (const r of to.rirSnapshot.requirements) toMap.set(r.id, r);

  const added: RequirementItem[] = [];
  const removed: RequirementItem[] = [];
  const modified: ModifiedRequirementDiff[] = [];

  for (const [id, toReq] of toMap.entries()) {
    const fromReq = fromMap.get(id);
    if (!fromReq) {
      added.push(toReq);
      continue;
    }

    const changedFields: string[] = [];
    const beforePatch: Partial<RequirementItem> = {};
    const afterPatch: Partial<RequirementItem> = {};

    for (const field of COMPARABLE_FIELDS) {
      const prevJson = JSON.stringify(fromReq[field]);
      const nextJson = JSON.stringify(toReq[field]);
      if (prevJson !== nextJson) {
        changedFields.push(field);
        (beforePatch as Record<string, unknown>)[field] = fromReq[field];
        (afterPatch as Record<string, unknown>)[field] = toReq[field];
      }
    }

    if (changedFields.length > 0) {
      modified.push({
        requirementId: id,
        changedFields,
        before: beforePatch,
        after: afterPatch,
      });
    }
  }

  for (const [id, fromReq] of fromMap.entries()) {
    if (!toMap.has(id)) {
      removed.push(fromReq);
    }
  }

  return {
    fromVersion: from.version,
    toVersion: to.version,
    added,
    removed,
    modified,
  };
}
