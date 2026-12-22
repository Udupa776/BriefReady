"use client";

import React from "react";
import { BriefReadyProvider } from "@/stores/projectStore";
import { useBriefReady } from "@/hooks/useBriefReady";
import { AppShell } from "@/components/layout/AppShell";
import { ExplanationDrawer } from "@/components/explainability/ExplanationDrawer";
import { OverviewView } from "@/components/views/OverviewView";
import { NewAnalysisView } from "@/components/views/NewAnalysisView";
import { RequirementsView } from "@/components/views/RequirementsView";
import { VerificationView } from "@/components/views/VerificationView";
import { DependencyGraphView } from "@/components/views/DependencyGraphView";
import { BehaviouralModelsView } from "@/components/views/BehaviouralModelsView";
import { RiskCenterView } from "@/components/views/RiskCenterView";
import { ClarificationCenterView } from "@/components/views/ClarificationCenterView";
import { ProjectHistoryView } from "@/components/views/ProjectHistoryView";
import { FinalBriefView } from "@/components/views/FinalBriefView";

function ActiveDestinationRouter() {
  const { activeDestination } = useBriefReady();

  switch (activeDestination) {
    case "overview":
      return <OverviewView />;
    case "new-analysis":
      return <NewAnalysisView />;
    case "requirements":
      return <RequirementsView />;
    case "verification":
      return <VerificationView />;
    case "dependency-graph":
      return <DependencyGraphView />;
    case "behavioural-models":
      return <BehaviouralModelsView />;
    case "risk-center":
      return <RiskCenterView />;
    case "clarification-center":
      return <ClarificationCenterView />;
    case "project-history":
      return <ProjectHistoryView />;
    case "final-brief":
      return <FinalBriefView />;
  }
}

export default function HomePage() {
  return (
    <BriefReadyProvider>
      <AppShell>
        <ActiveDestinationRouter />
      </AppShell>
      <ExplanationDrawer />
    </BriefReadyProvider>
  );
}
