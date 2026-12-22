"use client";

import React, { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AlertTriangle, GitBranch, HelpCircle, Layers } from "lucide-react";
import { useBriefReady } from "@/hooks/useBriefReady";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

export function DependencyGraphView() {
  const { activeProject, setActiveDestination, openFindingExplanation } =
    useBriefReady();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const graph = activeProject?.verification.dependencyGraph;
  const findings = activeProject?.verification.findings ?? [];

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!graph) return { flowNodes: [] as Node[], flowEdges: [] as Edge[] };

    const cols = 3;
    const nodes: Node[] = graph.nodes.map((n, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);

      const borderColor = n.inCycle
        ? "#dc2626"
        : n.isMissingTarget
        ? "#d97706"
        : n.isHighRisk
        ? "#ea580c"
        : "#2563eb";
      const bgColor = n.inCycle
        ? "#fef2f2"
        : n.isMissingTarget
        ? "#fffbeb"
        : n.isHighRisk
        ? "#fff7ed"
        : "#ffffff";

      return {
        id: n.id,
        position: { x: col * 270 + 30, y: row * 140 + 30 },
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-slate-900">
                  {n.id}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  {n.priority}
                </span>
              </div>
              <div className="mt-1 line-clamp-2 text-[11px] font-medium text-slate-700">
                {n.label}
              </div>
              {(n.inCycle || n.isMissingTarget || n.isHighRisk) && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {n.inCycle && (
                    <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">
                      CYCLE
                    </span>
                  )}
                  {n.isMissingTarget && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-800">
                      MISSING TARGET
                    </span>
                  )}
                  {n.isHighRisk && (
                    <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[9px] font-semibold text-orange-800">
                      HIGH RISK
                    </span>
                  )}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 220,
          borderRadius: 12,
          border: `2px solid ${borderColor}`,
          background: bgColor,
          padding: 10,
          boxShadow:
            selectedNodeId === n.id
              ? "0 0 0 3px rgba(37, 99, 235, 0.25)"
              : "0 1px 3px rgba(15, 23, 42, 0.08)",
        },
      };
    });

    const edges: Edge[] = graph.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: e.isCyclic,
      label: e.isCyclic ? "cycle" : e.isMissingTarget ? "missing" : "depends on",
      style: {
        stroke: e.isCyclic
          ? "#dc2626"
          : e.isMissingTarget
          ? "#d97706"
          : "#64748b",
        strokeWidth: e.isCyclic ? 2.5 : 1.75,
        strokeDasharray: e.isMissingTarget ? "6 4" : undefined,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: e.isCyclic
          ? "#dc2626"
          : e.isMissingTarget
          ? "#d97706"
          : "#64748b",
      },
    }));

    return { flowNodes: nodes, flowEdges: edges };
  }, [graph, selectedNodeId]);

  if (!activeProject || !graph) {
    return (
      <EmptyState
        title="No Dependency Graph Available"
        description="Run an analysis first to inspect requirement dependencies, cycle detection, and transitive change impact."
        action={
          <Button onClick={() => setActiveDestination("new-analysis")}>
            Start New Analysis
          </Button>
        }
      />
    );
  }

  const activeNode =
    graph.nodes.find((n) => n.id === selectedNodeId) ?? graph.nodes[0] ?? null;
  const activeImpact = activeNode ? graph.impactMap[activeNode.id] ?? [] : [];
  const activeOutgoing = activeNode
    ? graph.edges.filter((e) => e.source === activeNode.id)
    : [];
  const activeFindings = activeNode
    ? findings.filter((f) => f.affectedRequirementIds.includes(activeNode.id))
    : [];
  const graphFindings = findings.filter(
    (f) =>
      f.classification === "dependency_cycle" ||
      f.classification === "missing_dependency"
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Requirement Dependency Graph
          </h1>
          <p className="text-xs text-slate-500">
            3-color DFS cycle detection, missing-target validation, topological
            sort, and transitive impact analysis.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={graph.cycles.length > 0 ? "red" : "green"}>
            {graph.cycles.length} Cycle(s)
          </Badge>
          <Badge
            tone={graph.missingDependencies.length > 0 ? "amber" : "green"}
          >
            {graph.missingDependencies.length} Missing Target(s)
          </Badge>
          <Badge tone="blue">{graph.nodes.length} Node(s)</Badge>
        </div>
      </div>

      {/* Cycle Alert */}
      {graph.cycles.length > 0 && (
        <Alert
          tone="error"
          title="Circular Requirement Dependency Detected"
          action={
            graphFindings[0] ? (
              <Button
                variant="outline"
                size="xs"
                onClick={() => openFindingExplanation(graphFindings[0]!)}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Why was this flagged?</span>
              </Button>
            ) : undefined
          }
        >
          Topological build order is blocked until cycles are resolved:{" "}
          <span className="font-mono font-semibold">
            {graph.cycles.map((c) => c.join(" → ")).join(" | ")}
          </span>
        </Alert>
      )}

      {/* Graph + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8 overflow-hidden">
          <CardHeader className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Interactive Dependency Topology (Click a node to inspect)
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                  Cycle
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Missing Target
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                  Normal
                </span>
              </div>
            </div>
          </CardHeader>
          <div className="h-[480px] w-full bg-slate-50">
            {graph.nodes.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No requirement nodes in this project yet.
              </div>
            ) : (
              <ReactFlow
                nodes={flowNodes}
                edges={flowEdges}
                onNodeClick={(_, node) => setSelectedNodeId(node.id)}
                fitView
                proOptions={{ hideAttribution: true }}
              >
                <Background gap={18} color="#cbd5e1" />
                <Controls />
                <MiniMap
                  nodeStrokeWidth={2}
                  zoomable
                  pannable
                  className="bg-white/90"
                />
              </ReactFlow>
            )}
          </div>
        </Card>

        {/* Node Inspector */}
        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <GitBranch className="h-4 w-4 text-blue-600" />
                <span>Node Inspector</span>
              </CardTitle>
              <CardDescription className="text-xs">
                {activeNode
                  ? `Inspecting ${activeNode.id}`
                  : "Click any node in the graph"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {!activeNode ? (
                <p className="text-slate-500">No node selected.</p>
              ) : (
                <>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-slate-900">
                        {activeNode.id}
                      </span>
                      <Badge
                        tone={
                          activeNode.inCycle
                            ? "red"
                            : activeNode.isMissingTarget
                            ? "amber"
                            : "blue"
                        }
                      >
                        {activeNode.status}
                      </Badge>
                    </div>
                    <p className="mt-1 font-medium text-slate-800">
                      {activeNode.label}
                    </p>
                  </div>

                  <div className="border-t border-slate-100 pt-2.5">
                    <p className="font-semibold text-slate-700">
                      Direct Dependencies ({activeOutgoing.length})
                    </p>
                    {activeOutgoing.length === 0 ? (
                      <p className="mt-1 text-slate-500">
                        No outgoing dependencies.
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {activeOutgoing.map((e) => (
                          <li
                            key={e.id}
                            className="flex items-center justify-between font-mono"
                          >
                            <span>→ {e.target}</span>
                            {e.isCyclic && <Badge tone="red">cycle</Badge>}
                            {e.isMissingTarget && (
                              <Badge tone="amber">missing</Badge>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5">
                    <p className="font-semibold text-slate-700">
                      Transitive Reverse Impact ({activeImpact.length})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Requirements affected if {activeNode.id} changes:
                    </p>
                    {activeImpact.length === 0 ? (
                      <p className="mt-1 text-slate-500">None detected.</p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {activeImpact.map((id) => (
                          <span
                            key={id}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800"
                          >
                            {id}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {activeFindings.length > 0 && (
                    <div className="border-t border-slate-100 pt-2.5 space-y-1.5">
                      <p className="font-semibold text-slate-700">
                        Linked Findings
                      </p>
                      {activeFindings.slice(0, 3).map((f) => (
                        <button
                          key={f.findingId}
                          type="button"
                          onClick={() => openFindingExplanation(f)}
                          className="flex w-full items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-left hover:bg-slate-50"
                        >
                          <span className="truncate font-medium text-slate-800">
                            {f.findingId}: {f.title}
                          </span>
                          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Layers className="h-4 w-4 text-teal-600" />
                <span>Topological Build Order</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs">
              {graph.topologicalOrder === null ? (
                <div className="flex items-start gap-2 text-red-700">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Cannot compute a valid topological order while cyclic
                    dependencies exist.
                  </span>
                </div>
              ) : graph.topologicalOrder.length === 0 ? (
                <p className="text-slate-500">No nodes to order.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {graph.topologicalOrder.map((id, idx) => (
                    <span
                      key={id}
                      className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-800"
                    >
                      {idx + 1}. {id}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
