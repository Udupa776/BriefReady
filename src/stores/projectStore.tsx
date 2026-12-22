"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ApiErrorResponse,
  AppliedResolutionDecision,
  ApprovalStatus,
  ClarificationAnswerInput,
  ClosedLoopStepTrace,
  ContradictionDetail,
  ExplainabilityPayload,
  HealthResponse,
  ProjectRecord,
  ProjectSummary,
  ProposedRequirementChange,
  RequirementItem,
  RequirementOrigin,
  RIRDocument,
  RiskItem,
  RiskResolutionStatus,
} from "@/types";
import { createRevisionSnapshot, generateBrief } from "@/core";
import { redactSensitiveText } from "@/lib/security/redactor";
import { useLocalProjects } from "@/hooks/useLocalProjects";
import type { ToastMessage } from "@/components/ui/Toast";

export interface ResolutionDeltaSummary {
  beforeVersion: number;
  afterVersion: number;
  beforeReadiness: number;
  afterReadiness: number;
  beforeRiskCount: number;
  afterRiskCount: number;
  beforeOpenRiskCount: number;
  afterOpenRiskCount: number;
  beforeOpenClarifications: number;
  afterOpenClarifications: number;
  resolvedRiskTitles: string[];
  changedRisks: Array<{
    title: string;
    beforeScore: number;
    afterScore: number;
    beforeStatus: string;
    afterStatus: string;
  }>;
  newlyAddedRiskTitles: string[];
  stillOpenCount: number;
  rationaleSummary: string;
}

export type NavDestination =
  | "overview"
  | "new-analysis"
  | "requirements"
  | "verification"
  | "dependency-graph"
  | "behavioural-models"
  | "risk-center"
  | "clarification-center"
  | "project-history"
  | "final-brief";

export type ExplanationTarget =
  | { kind: "finding"; finding: ExplainabilityPayload }
  | { kind: "risk"; risk: RiskItem; linkedFindings: ExplainabilityPayload[] }
  | {
      kind: "requirement";
      requirement: RequirementItem;
      linkedFindings: ExplainabilityPayload[];
    }
  | {
      kind: "contradiction";
      contradiction: ContradictionDetail;
      linkedFinding: ExplainabilityPayload | null;
    }
  | null;

interface BriefReadyContextValue {
  // Navigation & UI
  activeDestination: NavDestination;
  setActiveDestination: (dest: NavDestination) => void;
  explanationTarget: ExplanationTarget;
  openFindingExplanation: (finding: ExplainabilityPayload) => void;
  openRiskExplanation: (risk: RiskItem) => void;
  openRequirementExplanation: (req: RequirementItem) => void;
  openContradictionExplanation: (c: ContradictionDetail) => void;
  closeExplanation: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;

  // Health & Config
  health: HealthResponse | null;
  refreshHealth: () => Promise<void>;

  // Draft & Consent
  draftRawText: string;
  setDraftRawText: (text: string) => void;
  draftProjectName: string;
  setDraftProjectName: (name: string) => void;
  externalAiConsent: boolean;
  setExternalAiConsent: (val: boolean) => void;
  redactSensitiveData: boolean;
  setRedactSensitiveData: (val: boolean) => void;
  cloudStorageConsent: boolean;
  setCloudStorageConsent: (val: boolean) => void;

  // Projects
  hydrated: boolean;
  projects: ProjectRecord[];
  activeProject: ProjectRecord | null;
  cloudSummaries: ProjectSummary[];
  sessionId: string;
  selectProject: (projectId: string) => void;
  deleteProject: (projectId: string) => Promise<void>;
  renameProject: (projectId: string, newName: string) => void;
  createManualProject: (name: string, rawText?: string) => ProjectRecord;
  syncProjectToCloud: (project?: ProjectRecord) => Promise<boolean>;
  loadCloudProject: (projectId: string) => Promise<void>;
  refreshCloudProjects: () => Promise<void>;

  // Async pipeline operations & locks
  isSubmitting: boolean;
  activeRunLabel: string | null;
  isReverifying: boolean;
  isResolving: boolean;
  lastError: string | null;
  lastFailedRequestId: string | null;
  clearError: () => void;
  runAnalysis: (overrideText?: string, overrideName?: string) => Promise<boolean>;
  reverifyActiveProject: () => Promise<boolean>;
  submitClarificationAnswers: (
    answers: ClarificationAnswerInput[]
  ) => Promise<ProposedRequirementChange[] | null>;
  applyClarificationDecisions: (
    decisions: AppliedResolutionDecision[],
    pendingChanges?: ProposedRequirementChange[]
  ) => Promise<{ ok: boolean; approvalOverrideRequired?: boolean; trace?: ClosedLoopStepTrace; message?: string }>;
  discardPendingChanges: () => void;
  lastClosedLoopTrace: ClosedLoopStepTrace | null;
  lastResolutionSummary: ResolutionDeltaSummary | null;

  // Inline RIR & Project mutations (sets verification stale on structural changes)
  updateRequirement: (
    requirementId: string,
    patch: Partial<RequirementItem>
  ) => void;
  addRequirement: (
    input: Pick<
      RequirementItem,
      "title" | "description" | "type" | "priority" | "category"
    > & {
      acceptanceCriteria?: string[];
      dependencies?: string[];
      origin?: RequirementOrigin;
    }
  ) => RequirementItem | null;
  deleteRequirement: (requirementId: string) => void;
  setRequirementApproval: (
    requirementId: string,
    newStatus: ApprovalStatus,
    note?: string | null
  ) => void;
  updateRiskResolution: (
    riskId: string,
    status: RiskResolutionStatus,
    mitigationRecommendation?: string
  ) => void;
  updateBriefMetadata: (patch: {
    projectTitle?: string;
    summary?: string;
    customNotes?: string;
  }) => void;
  toggleDeliverable: (deliverableId: string) => void;
  saveManualRevisionSnapshot: (label?: string) => void;
  updateRirStakeholdersAndObjectives: (patch: {
    stakeholders?: RIRDocument["stakeholders"];
    businessObjectives?: RIRDocument["businessObjectives"];
  }) => void;
}

const BriefReadyContext = createContext<BriefReadyContextValue | null>(null);

function extractApiErrorMessage(data: unknown, fallback: string): string {
  if (
    data &&
    typeof data === "object" &&
    "error" in data &&
    data.error &&
    typeof data.error === "object" &&
    "message" in data.error &&
    typeof (data.error as { message: unknown }).message === "string"
  ) {
    return (data.error as { message: string }).message;
  }
  return fallback;
}

export function BriefReadyProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    projects,
    activeProjectId,
    sessionId,
    hydrated,
    persistProject,
    removeProject,
    selectActiveProject,
  } = useLocalProjects();

  const [activeDestination, setActiveDestination] =
    useState<NavDestination>("new-analysis");
  const [explanationTarget, setExplanationTarget] =
    useState<ExplanationTarget>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [cloudSummaries, setCloudSummaries] = useState<ProjectSummary[]>([]);

  // Draft & consent state
  const [draftRawText, setDraftRawText] = useState("");
  const [draftProjectName, setDraftProjectName] = useState("");
  const [externalAiConsent, setExternalAiConsent] = useState(false);
  const [redactSensitiveData, setRedactSensitiveData] = useState(false);
  const [cloudStorageConsent, setCloudStorageConsent] = useState(false);

  // Loading & error state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeRunLabel, setActiveRunLabel] = useState<string | null>(null);
  const [isReverifying, setIsReverifying] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastFailedRequestId, setLastFailedRequestId] = useState<string | null>(null);
  const [lastClosedLoopTrace, setLastClosedLoopTrace] =
    useState<ClosedLoopStepTrace | null>(null);
  const [lastResolutionSummary, setLastResolutionSummary] =
    useState<ResolutionDeltaSummary | null>(null);

  const inFlightAnalyzeRef = useRef(false);
  const runSeqRef = useRef(0);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  // When hydrated with an existing project, switch initial view to overview only once
  const initialNavDoneRef = useRef(false);
  useEffect(() => {
    if (hydrated && !initialNavDoneRef.current) {
      initialNavDoneRef.current = true;
      if (activeProject) {
        setActiveDestination("overview");
      } else {
        setActiveDestination("new-analysis");
      }
    }
  }, [hydrated, activeProject]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as HealthResponse;
        setHealth(data);
      }
    } catch {
      // ignore transient network check failures
    }
  }, []);

  const refreshCloudProjects = useCallback(async () => {
    if (!sessionId || !health?.persistence.supabaseConfigured) return;
    try {
      const res = await fetch("/api/projects", {
        headers: { "x-briefready-session": sessionId },
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { projects?: ProjectSummary[] };
        if (Array.isArray(data.projects)) {
          setCloudSummaries(data.projects);
        }
      }
    } catch {
      // ignore
    }
  }, [sessionId, health?.persistence.supabaseConfigured]);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (health?.persistence.supabaseConfigured && sessionId) {
      void refreshCloudProjects();
    }
  }, [health?.persistence.supabaseConfigured, sessionId, refreshCloudProjects]);

  const commitProjectMutation = useCallback(
    (updater: (prev: ProjectRecord) => ProjectRecord) => {
      if (!activeProject) return;
      const updated = updater(activeProject);
      persistProject(updated);
    },
    [activeProject, persistProject]
  );

  const openFindingExplanation = useCallback(
    (finding: ExplainabilityPayload) => {
      setExplanationTarget({ kind: "finding", finding });
    },
    []
  );

  const openRiskExplanation = useCallback(
    (risk: RiskItem) => {
      const findings = activeProject?.verification.findings ?? [];
      const linked = findings.filter(
        (f) =>
          risk.scoringExplanation.triggeredRuleIds.some((rid) =>
            f.triggeredRuleIds.includes(rid)
          ) ||
          f.affectedRequirementIds.some((reqId) =>
            risk.affectedRequirements.includes(reqId)
          )
      );
      setExplanationTarget({ kind: "risk", risk, linkedFindings: linked });
    },
    [activeProject]
  );

  const openRequirementExplanation = useCallback(
    (requirement: RequirementItem) => {
      const findings = activeProject?.verification.findings ?? [];
      const linked = findings.filter((f) =>
        f.affectedRequirementIds.includes(requirement.id)
      );
      setExplanationTarget({
        kind: "requirement",
        requirement,
        linkedFindings: linked,
      });
    },
    [activeProject]
  );

  const openContradictionExplanation = useCallback(
    (contradiction: ContradictionDetail) => {
      const findings = activeProject?.verification.findings ?? [];
      const linkedFinding =
        findings.find((f) => f.findingId === contradiction.findingId) ?? null;
      setExplanationTarget({
        kind: "contradiction",
        contradiction,
        linkedFinding,
      });
    },
    [activeProject]
  );

  const closeExplanation = useCallback(() => {
    setExplanationTarget(null);
  }, []);

  const syncProjectToCloud = useCallback(
    async (projectArg?: ProjectRecord): Promise<boolean> => {
      const target = projectArg ?? activeProject;
      if (!target) return false;
      if (!cloudStorageConsent) {
        pushToast({
          tone: "error",
          title: "Cloud storage consent required",
          description:
            "Enable Cloud Storage Consent before syncing to Supabase.",
        });
        return false;
      }
      try {
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-briefready-session": sessionId,
          },
          body: JSON.stringify({
            project: target,
            cloudStorageConsent: true,
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as ApiErrorResponse | null;
          pushToast({
            tone: "error",
            title: "Cloud sync failed",
            description: extractApiErrorMessage(err, `HTTP ${res.status}`),
          });
          return false;
        }
        await refreshCloudProjects();
        pushToast({
          tone: "success",
          title: "Synced to Supabase",
          description: `"${target.name}" saved with session isolation.`,
        });
        return true;
      } catch (e) {
        pushToast({
          tone: "error",
          title: "Cloud sync failed",
          description: e instanceof Error ? e.message : "Network error",
        });
        return false;
      }
    },
    [
      activeProject,
      cloudStorageConsent,
      sessionId,
      refreshCloudProjects,
      pushToast,
    ]
  );

  const runAnalysis = useCallback(
    async (overrideText?: string, overrideName?: string): Promise<boolean> => {
      if (inFlightAnalyzeRef.current) return false;

      // Prevent startup hydration redirect from hijacking a user-initiated Run.
      initialNavDoneRef.current = true;

      const textToAnalyze = (overrideText ?? draftRawText).trim();
      const targetLabel = (overrideName ?? draftProjectName).trim() || "Custom Brief";
      if (!textToAnalyze) {
        setLastError(
          "Please paste a client request or load one of the Demo Scenarios before analyzing."
        );
        return false;
      }
      if (textToAnalyze.length > 50000) {
        setLastError(
          `Request exceeds the 50,000-character safety limit (${textToAnalyze.length.toLocaleString()} characters).`
        );
        return false;
      }

      const seq = ++runSeqRef.current;
      inFlightAnalyzeRef.current = true;
      setIsSubmitting(true);
      setActiveRunLabel(targetLabel);
      setLastError(null);
      setLastFailedRequestId(null);

      const clientRequestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const outboundText = redactSensitiveData
        ? redactSensitiveText(textToAnalyze).redactedText
        : textToAnalyze;

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-request-id": clientRequestId,
            ...(sessionId ? { "x-briefready-session": sessionId } : {}),
          },
          body: JSON.stringify({
            rawText: outboundText,
            projectName: (overrideName ?? draftProjectName).trim() || undefined,
            redactSensitiveData,
            externalAiConsent,
          }),
        });

        // Ignore stale response if a newer run superseded this one.
        if (seq !== runSeqRef.current) {
          return false;
        }

        const echoedRequestId =
          res.headers.get("x-request-id") ?? clientRequestId;
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const msg = extractApiErrorMessage(
            data,
            `Analysis failed with HTTP ${res.status}.`
          );
          setLastError(msg);
          setLastFailedRequestId(echoedRequestId);
          pushToast({
            tone: "error",
            title: "Analysis failed",
            description: `${msg} (Ref: ${echoedRequestId})`,
          });
          return false;
        }

        const parsed = data as { project: ProjectRecord };
        persistProject(parsed.project);
        setLastClosedLoopTrace(null);
        setLastResolutionSummary(null);
        setActiveDestination("overview");

        pushToast({
          tone: "success",
          title: "Analysis complete",
          description:
            parsed.project.lastAnalysisMeta.providerUsed === "groq"
              ? "BriefReady analyzed this brief using Groq + deterministic rules."
              : parsed.project.lastAnalysisMeta.providerUsed === "gemini"
                ? "BriefReady analyzed this brief using Gemini + deterministic rules."
                : "BriefReady analyzed this brief on its server using deterministic rules. No external AI provider was called.",
        });

        if (cloudStorageConsent && health?.persistence.supabaseConfigured) {
          void syncProjectToCloud(parsed.project);
        }
        return true;
      } catch (e) {
        if (seq !== runSeqRef.current) return false;
        const msg =
          e instanceof Error
            ? e.message
            : "Unexpected network error during analysis.";
        setLastError(msg);
        pushToast({
          tone: "error",
          title: "Analysis error",
          description: msg,
        });
        return false;
      } finally {
        if (seq === runSeqRef.current) {
          inFlightAnalyzeRef.current = false;
          setIsSubmitting(false);
          setActiveRunLabel(null);
        }
      }
    },
    [
      draftRawText,
      draftProjectName,
      redactSensitiveData,
      externalAiConsent,
      persistProject,
      pushToast,
      cloudStorageConsent,
      health?.persistence.supabaseConfigured,
      syncProjectToCloud,
      sessionId,
    ]
  );

  const reverifyActiveProject = useCallback(async (): Promise<boolean> => {
    if (!activeProject || isReverifying) return false;
    setIsReverifying(true);
    setLastError(null);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rir: activeProject.rir,
          clarifications: activeProject.clarifications,
          existingRisks: activeProject.risks,
          lastAnalysisMeta: activeProject.lastAnalysisMeta,
          customNotes: activeProject.brief.customNotes,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = extractApiErrorMessage(data, `Reverification failed (${res.status})`);
        setLastError(msg);
        pushToast({ tone: "error", title: "Reverification failed", description: msg });
        return false;
      }

      const verified = data as {
        verification: ProjectRecord["verification"];
        risks: ProjectRecord["risks"];
        readiness: ProjectRecord["readiness"];
        brief: ProjectRecord["brief"];
      };

      const now = new Date().toISOString();
      const nextSnapshot = createRevisionSnapshot(
        activeProject.rir,
        verified.readiness.totalScore,
        verified.risks.length,
        {
          version: (activeProject.revisions[activeProject.revisions.length - 1]?.version ?? 0) + 1,
          label: "Manual edit reverification",
          author: "Human reviewer",
        }
      );

      const updated: ProjectRecord = {
        ...activeProject,
        verification: {
          ...verified.verification,
          isVerificationStale: false,
          staleReason: null,
        },
        risks: verified.risks,
        readiness: verified.readiness,
        brief: {
          ...verified.brief,
          metadata: {
            ...verified.brief.metadata,
            isVerificationStale: false,
          },
        },
        revisions: [...activeProject.revisions, nextSnapshot],
        updatedAt: now,
      };
      persistProject(updated);
      pushToast({
        tone: "success",
        title: "Verification refreshed",
        description: `Readiness score is now ${verified.readiness.totalScore}/100.`,
      });
      return true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error";
      setLastError(msg);
      pushToast({ tone: "error", title: "Reverification error", description: msg });
      return false;
    } finally {
      setIsReverifying(false);
    }
  }, [activeProject, isReverifying, persistProject, pushToast]);

  const submitClarificationAnswers = useCallback(
    async (
      answers: ClarificationAnswerInput[]
    ): Promise<ProposedRequirementChange[] | null> => {
      if (!activeProject || isResolving) return null;
      setIsResolving(true);
      setLastError(null);
      try {
        const res = await fetch("/api/resolve", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(sessionId ? { "x-briefready-session": sessionId } : {}),
          },
          body: JSON.stringify({
            project: activeProject,
            answers,
            externalAiConsent,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const msg = extractApiErrorMessage(data, `Resolve failed (${res.status})`);
          setLastError(msg);
          pushToast({ tone: "error", title: "Could not draft updates", description: msg });
          return null;
        }
        const payload = data as {
          project: ProjectRecord;
          proposedChanges?: ProposedRequirementChange[];
        };
        persistProject(payload.project);
        const changes =
          payload.proposedChanges ?? payload.project.pendingProposedChanges;
        pushToast({
          tone: "success",
          title: "Proposed updates ready",
          description: `${changes.length} proposed change(s) generated for review.`,
        });
        return changes;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Network error";
        setLastError(msg);
        pushToast({ tone: "error", title: "Resolution error", description: msg });
        return null;
      } finally {
        setIsResolving(false);
      }
    },
    [activeProject, isResolving, externalAiConsent, persistProject, pushToast, sessionId]
  );

  const discardPendingChanges = useCallback(() => {
    if (!activeProject) return;
    persistProject({
      ...activeProject,
      pendingProposedChanges: [],
      updatedAt: new Date().toISOString(),
    });
    pushToast({
      tone: "info",
      title: "Draft changes discarded",
      description: "Active requirements, findings, risks, and scores remain unchanged.",
    });
  }, [activeProject, persistProject, pushToast]);

  const applyClarificationDecisions = useCallback(
    async (
      decisions: AppliedResolutionDecision[],
      pendingChanges?: ProposedRequirementChange[]
    ) => {
      if (!activeProject || isResolving) {
        return { ok: false, message: "No active project or resolution in flight." };
      }
      const beforeProject = activeProject;
      setIsResolving(true);
      setLastError(null);
      try {
        const res = await fetch("/api/resolve", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(sessionId ? { "x-briefready-session": sessionId } : {}),
          },
          body: JSON.stringify({
            project: activeProject,
            applyDecisions: decisions,
            pendingChanges: pendingChanges ?? activeProject.pendingProposedChanges,
            externalAiConsent,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const errCode =
            data &&
            typeof data === "object" &&
            "error" in data &&
            data.error &&
            typeof data.error === "object" &&
            "code" in data.error
              ? (data.error as { code: string }).code
              : null;
          const msg = extractApiErrorMessage(data, `Apply failed (${res.status})`);
          if (errCode === "APPROVAL_OVERRIDE_REQUIRED") {
            return {
              ok: false,
              approvalOverrideRequired: true,
              message: msg,
            };
          }
          setLastError(msg);
          pushToast({ tone: "error", title: "Resolution failed", description: msg });
          return { ok: false, message: msg };
        }
        const payload = data as {
          project: ProjectRecord;
          closedLoopTrace?: ClosedLoopStepTrace;
        };
        const afterProject = payload.project;
        const beforeRiskMap = new Map(
          beforeProject.risks.map((r) => [r.riskKey, r])
        );
        const afterRiskMap = new Map(
          afterProject.risks.map((r) => [r.riskKey, r])
        );
        const resolvedRiskTitles: string[] = [];
        const changedRisks: ResolutionDeltaSummary["changedRisks"] = [];
        const newlyAddedRiskTitles: string[] = [];

        for (const [key, bRisk] of beforeRiskMap.entries()) {
          const aRisk = afterRiskMap.get(key);
          if (!aRisk) {
            resolvedRiskTitles.push(bRisk.title);
          } else {
            if (
              bRisk.resolutionStatus === "open" &&
              aRisk.resolutionStatus !== "open"
            ) {
              resolvedRiskTitles.push(aRisk.title);
            }
            if (
              bRisk.score !== aRisk.score ||
              bRisk.resolutionStatus !== aRisk.resolutionStatus
            ) {
              changedRisks.push({
                title: aRisk.title,
                beforeScore: bRisk.score,
                afterScore: aRisk.score,
                beforeStatus: bRisk.resolutionStatus,
                afterStatus: aRisk.resolutionStatus,
              });
            }
          }
        }
        for (const [key, aRisk] of afterRiskMap.entries()) {
          if (!beforeRiskMap.has(key)) {
            newlyAddedRiskTitles.push(aRisk.title);
          }
        }

        const beforeOpenRisks = beforeProject.risks.filter(
          (r) => r.resolutionStatus === "open"
        ).length;
        const afterOpenRisks = afterProject.risks.filter(
          (r) => r.resolutionStatus === "open"
        ).length;
        const beforeOpenClq = beforeProject.clarifications.filter(
          (c) => c.status === "open"
        ).length;
        const afterOpenClq = afterProject.clarifications.filter(
          (c) => c.status === "open"
        ).length;
        const deltaReadiness =
          afterProject.readiness.totalScore - beforeProject.readiness.totalScore;
        const rationaleSummary =
          deltaReadiness !== 0 && resolvedRiskTitles.length === 0
            ? `Readiness changed by ${deltaReadiness > 0 ? "+" : ""}${deltaReadiness} due to updated requirement completeness/clarity/acceptance criteria while ${afterOpenRisks} risk(s) remain open.`
            : resolvedRiskTitles.length > 0
              ? `${resolvedRiskTitles.length} risk(s) resolved or cleared; ${afterOpenRisks} risk(s) remain open.`
              : `No net risk count change; ${afterOpenRisks} risk(s) remain open.`;

        setLastResolutionSummary({
          beforeVersion:
            beforeProject.revisions[beforeProject.revisions.length - 1]?.version ?? 1,
          afterVersion:
            afterProject.revisions[afterProject.revisions.length - 1]?.version ?? 1,
          beforeReadiness: beforeProject.readiness.totalScore,
          afterReadiness: afterProject.readiness.totalScore,
          beforeRiskCount: beforeProject.risks.length,
          afterRiskCount: afterProject.risks.length,
          beforeOpenRiskCount: beforeOpenRisks,
          afterOpenRiskCount: afterOpenRisks,
          beforeOpenClarifications: beforeOpenClq,
          afterOpenClarifications: afterOpenClq,
          resolvedRiskTitles,
          changedRisks,
          newlyAddedRiskTitles,
          stillOpenCount: afterOpenRisks,
          rationaleSummary,
        });

        persistProject(afterProject);
        if (payload.closedLoopTrace) {
          setLastClosedLoopTrace(payload.closedLoopTrace);
        }
        pushToast({
          tone: "success",
          title: "Closed-loop resolution applied",
          description: `Readiness ${beforeProject.readiness.totalScore} → ${afterProject.readiness.totalScore}/100 (${afterOpenRisks} open risk(s)).`,
        });
        return { ok: true, trace: payload.closedLoopTrace };
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Network error";
        setLastError(msg);
        pushToast({ tone: "error", title: "Apply error", description: msg });
        return { ok: false, message: msg };
      } finally {
        setIsResolving(false);
      }
    },
    [activeProject, isResolving, externalAiConsent, persistProject, pushToast, sessionId]
  );

  const updateRequirement = useCallback(
    (requirementId: string, patch: Partial<RequirementItem>) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextReqs = prev.rir.requirements.map((req) =>
          req.id === requirementId
            ? {
                ...req,
                ...patch,
                version: req.version + 1,
                updatedAt: now,
              }
            : req
        );
        const nextRir: RIRDocument = {
          ...prev.rir,
          requirements: nextReqs,
          updatedAt: now,
        };
        const nextVerification = {
          ...prev.verification,
          isVerificationStale: true,
          staleReason:
            "Structured requirement fields were manually modified. Reverify to update findings, graph, risks, and readiness.",
        };
        const updatedProject: ProjectRecord = {
          ...prev,
          rir: nextRir,
          verification: nextVerification,
          updatedAt: now,
        };
        return {
          ...updatedProject,
          brief: generateBrief(updatedProject),
        };
      });
    },
    [commitProjectMutation]
  );

  const addRequirement = useCallback(
    (
      input: Pick<
        RequirementItem,
        "title" | "description" | "type" | "priority" | "category"
      > & {
        acceptanceCriteria?: string[];
        dependencies?: string[];
        origin?: RequirementOrigin;
      }
    ): RequirementItem | null => {
      if (!activeProject) return null;
      const now = new Date().toISOString();
      const prefix = input.type === "non_functional" ? "NFR" : "FR";
      const existingNums = activeProject.rir.requirements
        .filter((r) => r.id.startsWith(`${prefix}-`))
        .map((r) => Number.parseInt(r.id.split("-")[1] ?? "0", 10))
        .filter((n) => !Number.isNaN(n));
      const nextNum = (existingNums.length > 0 ? Math.max(...existingNums) : 0) + 1;
      const id = `${prefix}-${String(nextNum).padStart(3, "0")}`;

      const newReq: RequirementItem = {
        id,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category || "General",
        type: input.type,
        status: "confirmed",
        origin: input.origin ?? "human_added_requirement",
        approvalStatus: "unreviewed",
        actor: null,
        action: null,
        object: null,
        preconditions: [],
        postconditions: [],
        conditions: [],
        constraints: [],
        dependencies: input.dependencies ?? [],
        priority: input.priority,
        sourceQuote: null,
        sourceStartOffset: null,
        sourceEndOffset: null,
        acceptanceCriteria: input.acceptanceCriteria ?? [],
        ambiguityDetails: null,
        riskReferences: [],
        clarificationReferences: [],
        stakeholderOwner: null,
        businessObjectiveIds: [],
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      commitProjectMutation((prev) => {
        const nextRir: RIRDocument = {
          ...prev.rir,
          requirements: [...prev.rir.requirements, newReq],
          updatedAt: now,
        };
        const nextProject: ProjectRecord = {
          ...prev,
          rir: nextRir,
          verification: {
            ...prev.verification,
            isVerificationStale: true,
            staleReason: `Added requirement ${id}. Reverify to refresh coverage, graph, and readiness.`,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });

      pushToast({
        tone: "info",
        title: `Added ${id}`,
        description: "Verification marked stale until reverified.",
      });
      return newReq;
    },
    [activeProject, commitProjectMutation, pushToast]
  );

  const deleteRequirement = useCallback(
    (requirementId: string) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextReqs = prev.rir.requirements
          .filter((r) => r.id !== requirementId)
          .map((r) => ({
            ...r,
            dependencies: r.dependencies.filter((d) => d !== requirementId),
          }));
        const nextRir: RIRDocument = {
          ...prev.rir,
          requirements: nextReqs,
          updatedAt: now,
        };
        const nextProject: ProjectRecord = {
          ...prev,
          rir: nextRir,
          verification: {
            ...prev.verification,
            isVerificationStale: true,
            staleReason: `Deleted requirement ${requirementId}. Reverify to refresh dependency graph and readiness.`,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
      pushToast({
        tone: "info",
        title: `Removed ${requirementId}`,
        description: "Verification marked stale until reverified.",
      });
    },
    [commitProjectMutation, pushToast]
  );

  const setRequirementApproval = useCallback(
    (requirementId: string, newStatus: ApprovalStatus, note?: string | null) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const target = prev.rir.requirements.find((r) => r.id === requirementId);
        if (!target) return prev;
        const previousStatus = target.approvalStatus;
        const nextReqs = prev.rir.requirements.map((r) =>
          r.id === requirementId
            ? {
                ...r,
                approvalStatus: newStatus,
                version: r.version + 1,
                updatedAt: now,
              }
            : r
        );
        const approvalEntry = {
          id: `APR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: now,
          requirementId,
          previousStatus,
          newStatus,
          actorLabel: "Human Reviewer",
          note: note ?? null,
        };
        const nextProject: ProjectRecord = {
          ...prev,
          rir: {
            ...prev.rir,
            requirements: nextReqs,
            updatedAt: now,
          },
          verification: {
            ...prev.verification,
            isVerificationStale: true,
            staleReason: `Human approval updated for ${requirementId}. Reverify to update Human Review score.`,
          },
          approvalHistory: [...prev.approvalHistory, approvalEntry],
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
      pushToast({
        tone: "success",
        title: `${requirementId} marked ${newStatus.replace("_", " ")}`,
      });
    },
    [commitProjectMutation, pushToast]
  );

  const updateRiskResolution = useCallback(
    (
      riskId: string,
      status: RiskResolutionStatus,
      mitigationRecommendation?: string
    ) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextRisks = prev.risks.map((r) =>
          r.id === riskId
            ? {
                ...r,
                resolutionStatus: status,
                mitigationRecommendation:
                  mitigationRecommendation ?? r.mitigationRecommendation,
              }
            : r
        );
        const nextProject: ProjectRecord = {
          ...prev,
          risks: nextRisks,
          verification: {
            ...prev.verification,
            isVerificationStale: true,
            staleReason: `Risk ${riskId} status changed to "${status}". Reverify to recalculate readiness.`,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
    },
    [commitProjectMutation]
  );

  const updateBriefMetadata = useCallback(
    (patch: {
      projectTitle?: string;
      summary?: string;
      customNotes?: string;
    }) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextRir: RIRDocument = {
          ...prev.rir,
          projectTitle: patch.projectTitle ?? prev.rir.projectTitle,
          summary: patch.summary ?? prev.rir.summary,
          updatedAt: now,
        };
        const nextProject: ProjectRecord = {
          ...prev,
          name: patch.projectTitle ?? prev.name,
          rir: nextRir,
          brief: {
            ...prev.brief,
            projectTitle: patch.projectTitle ?? prev.brief.projectTitle,
            summary: patch.summary ?? prev.brief.summary,
            customNotes: patch.customNotes ?? prev.brief.customNotes,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
    },
    [commitProjectMutation]
  );

  const toggleDeliverable = useCallback(
    (deliverableId: string) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextDeliverables = prev.rir.deliverables.map((d) =>
          d.id === deliverableId ? { ...d, completed: !d.completed } : d
        );
        const nextProject: ProjectRecord = {
          ...prev,
          rir: {
            ...prev.rir,
            deliverables: nextDeliverables,
            updatedAt: now,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
    },
    [commitProjectMutation]
  );

  const saveManualRevisionSnapshot = useCallback(
    (label?: string) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextVersion =
          (prev.revisions[prev.revisions.length - 1]?.version ?? 0) + 1;
        const snap = createRevisionSnapshot(
          prev.rir,
          prev.readiness.totalScore,
          prev.risks.length,
          {
            version: nextVersion,
            label: label?.trim() || `Manual snapshot v${nextVersion}`,
            author: "Human Reviewer",
          }
        );
        return {
          ...prev,
          revisions: [...prev.revisions, snap],
          updatedAt: now,
        };
      });
      pushToast({
        tone: "success",
        title: "Revision snapshot saved",
      });
    },
    [commitProjectMutation, pushToast]
  );

  const updateRirStakeholdersAndObjectives = useCallback(
    (patch: {
      stakeholders?: RIRDocument["stakeholders"];
      businessObjectives?: RIRDocument["businessObjectives"];
    }) => {
      commitProjectMutation((prev) => {
        const now = new Date().toISOString();
        const nextProject: ProjectRecord = {
          ...prev,
          rir: {
            ...prev.rir,
            stakeholders: patch.stakeholders ?? prev.rir.stakeholders,
            businessObjectives:
              patch.businessObjectives ?? prev.rir.businessObjectives,
            updatedAt: now,
          },
          updatedAt: now,
        };
        return {
          ...nextProject,
          brief: generateBrief(nextProject),
        };
      });
    },
    [commitProjectMutation]
  );

  const selectProject = useCallback(
    (projectId: string) => {
      selectActiveProject(projectId);
      setLastClosedLoopTrace(null);
      setActiveDestination("overview");
    },
    [selectActiveProject]
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      removeProject(projectId);
      if (health?.persistence.supabaseConfigured && sessionId) {
        try {
          await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
            method: "DELETE",
            headers: { "x-briefready-session": sessionId },
          });
          await refreshCloudProjects();
        } catch {
          // ignore if not synced to cloud
        }
      }
      pushToast({ tone: "info", title: "Project deleted" });
    },
    [
      removeProject,
      health?.persistence.supabaseConfigured,
      sessionId,
      refreshCloudProjects,
      pushToast,
    ]
  );

  const renameProject = useCallback(
    (projectId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const target = projects.find((p) => p.id === projectId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: ProjectRecord = {
        ...target,
        name: trimmed,
        rir: {
          ...target.rir,
          projectTitle: trimmed,
          updatedAt: now,
        },
        brief: {
          ...target.brief,
          projectTitle: trimmed,
        },
        updatedAt: now,
      };
      persistProject(updated);
      pushToast({ tone: "success", title: "Project renamed" });
    },
    [projects, persistProject, pushToast]
  );

  const createManualProject = useCallback(
    (name: string, rawText = ""): ProjectRecord => {
      const now = new Date().toISOString();
      const id = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const title = name.trim() || "Untitled Requirement Brief";
      const emptyRir: RIRDocument = {
        rirVersion: "1.0.0",
        projectId: id,
        projectTitle: title,
        summary: "Manually created project workspace.",
        domain: "general_web",
        detectedCapabilities: [],
        businessObjectives: [],
        targetUsers: [],
        stakeholders: [],
        originalRequestText: rawText,
        requirements: [],
        assumptions: [],
        deliverables: [],
        fsmCandidate: null,
        createdAt: now,
        updatedAt: now,
      };

      const emptyVerification: ProjectRecord["verification"] = {
        verifiedAt: now,
        isVerificationStale: true,
        staleReason: "Project created manually. Add requirements and click Reverify Now.",
        evidence: {
          totalChecked: 0,
          validExactMatches: 0,
          offsetMismatches: 0,
          unsupportedClaims: 0,
          items: [],
          methodologyNote: "Textual offset checks verify substring alignment only.",
        },
        contradictions: { deterministic: [], aiSemanticCandidates: [] },
        dependencyGraph: {
          nodes: [],
          edges: [],
          cycles: [],
          topologicalOrder: [],
          missingDependencies: [],
          impactMap: {},
        },
        fsm: {
          status: "unsupported",
          reason: "No FSM state model defined yet.",
          bounds: {
            maxStates: 200,
            maxDepth: 25,
            exploredStates: 0,
            exploredTransitions: 0,
            truncated: false,
          },
          model: null,
          failures: [],
        },
        interpretationSimulation: { isHypothetical: true, scenarios: [] },
        coverage: {
          domain: "general_web",
          detectedCapabilities: [],
          totalCandidateRules: 0,
          applicableCount: 0,
          notApplicableCount: 0,
          unknownApplicabilityCount: 0,
          satisfiedCount: 0,
          missingDecisionCount: 0,
          coveragePercentage: 0,
          buckets: {
            confirmedClientRequirements: [],
            missingDecisionsUnderApplicableRules: [],
            potentiallyMissingRequirements: [],
            optionalCapabilities: [],
            aiInferredAssumptions: [],
            notApplicableRules: [],
            unknownApplicabilityRules: [],
            aiSuggestionsExtra: [],
          },
        },
        findings: [],
      };

      const readiness: ProjectRecord["readiness"] = {
        completenessScore: 0,
        ambiguityContradictionResolutionScore: 100,
        acceptanceCriteriaCoverageScore: 0,
        dependencyHealthScore: 100,
        criticalRiskResolutionScore: 100,
        humanReviewScore: 0,
        rawWeightedScore: 45,
        totalScore: 45,
        capApplied: null,
        status: "not_ready",
        isHeuristicAssessment: true,
        disclaimer:
          "Heuristic engineering readiness assessment based on completeness, clarity, criteria, dependencies, risks, and human review.",
      };

      const meta: ProjectRecord["lastAnalysisMeta"] = {
        providerUsed: "deterministic",
        modelUsed: "manual-workspace",
        analysisMode: "deterministic_fallback",
        fallbackReason: "Manual project creation",
        tokenUsage: null,
        apiRequestCount: 0,
        latencyMs: 0,
        redactedInput: false,
        consentProvided: false,
      };

      const draftRecord: ProjectRecord = {
        id,
        name: title,
        rir: emptyRir,
        verification: emptyVerification,
        risks: [],
        readiness,
        clarifications: [],
        pendingProposedChanges: [],
        brief: {
          projectTitle: title,
          summary: emptyRir.summary,
          businessObjectives: [],
          targetUsers: [],
          originalRequestText: rawText,
          confirmedRequirements: [],
          functionalRequirements: [],
          nonFunctionalRequirements: [],
          ambiguousRequirements: [],
          conflictingRequirements: [],
          missingDecisions: [],
          assumptions: [],
          deliverables: [],
          acceptanceCriteria: [],
          openClarifications: [],
          risks: [],
          readiness,
          customNotes: "",
          metadata: {
            generatedAt: now,
            providerUsed: "deterministic",
            analysisMode: "deterministic_fallback",
            isVerificationStale: true,
            rirVersion: "1.0.0",
          },
        },
        revisions: [createRevisionSnapshot(emptyRir, readiness.totalScore, 0, { version: 1, label: "Manual workspace created", author: "Human Reviewer" })],
        resolutionHistory: [],
        approvalHistory: [],
        lastAnalysisMeta: meta,
        createdAt: now,
        updatedAt: now,
      };

      draftRecord.brief = generateBrief(draftRecord);
      persistProject(draftRecord);
      setActiveDestination("requirements");
      pushToast({ tone: "success", title: `Created project "${title}"` });
      return draftRecord;
    },
    [persistProject, pushToast]
  );

  const loadCloudProject = useCallback(
    async (projectId: string) => {
      if (!sessionId) return;
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
          headers: { "x-briefready-session": sessionId },
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          pushToast({
            tone: "error",
            title: "Failed to load cloud project",
            description: extractApiErrorMessage(data, `HTTP ${res.status}`),
          });
          return;
        }
        const payload = data as { project: ProjectRecord };
        persistProject(payload.project);
        setActiveDestination("overview");
        pushToast({
          tone: "success",
          title: `Loaded "${payload.project.name}" from cloud`,
        });
      } catch (e) {
        pushToast({
          tone: "error",
          title: "Cloud load error",
          description: e instanceof Error ? e.message : "Network error",
        });
      }
    },
    [sessionId, persistProject, pushToast]
  );

  const value: BriefReadyContextValue = {
    activeDestination,
    setActiveDestination,
    explanationTarget,
    openFindingExplanation,
    openRiskExplanation,
    openRequirementExplanation,
    openContradictionExplanation,
    closeExplanation,
    toasts,
    pushToast,
    dismissToast,
    health,
    refreshHealth,
    draftRawText,
    setDraftRawText,
    draftProjectName,
    setDraftProjectName,
    externalAiConsent,
    setExternalAiConsent,
    redactSensitiveData,
    setRedactSensitiveData,
    cloudStorageConsent,
    setCloudStorageConsent,
    hydrated,
    projects,
    activeProject,
    cloudSummaries,
    sessionId,
    selectProject,
    deleteProject,
    renameProject,
    createManualProject,
    syncProjectToCloud,
    loadCloudProject,
    refreshCloudProjects,
    isSubmitting,
    activeRunLabel,
    isReverifying,
    isResolving,
    lastError,
    lastFailedRequestId,
    clearError: () => {
      setLastError(null);
      setLastFailedRequestId(null);
    },
    runAnalysis,
    reverifyActiveProject,
    submitClarificationAnswers,
    applyClarificationDecisions,
    discardPendingChanges,
    lastClosedLoopTrace,
    lastResolutionSummary,
    updateRequirement,
    addRequirement,
    deleteRequirement,
    setRequirementApproval,
    updateRiskResolution,
    updateBriefMetadata,
    toggleDeliverable,
    saveManualRevisionSnapshot,
    updateRirStakeholdersAndObjectives,
  };

  return (
    <BriefReadyContext.Provider value={value}>
      {children}
    </BriefReadyContext.Provider>
  );
}

export function useBriefReadyStore(): BriefReadyContextValue {
  const ctx = useContext(BriefReadyContext);
  if (!ctx) {
    throw new Error("useBriefReadyStore must be used inside BriefReadyProvider");
  }
  return ctx;
}
