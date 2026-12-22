"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProjectRecord } from "@/types";
import {
  deleteLocalProject,
  getOrCreateSessionId,
  loadActiveProjectId,
  loadLocalProjects,
  saveActiveProjectId,
  saveLocalProject,
} from "@/lib/persistence/localStore";

export function useLocalProjects() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectIdState] = useState<string | null>(
    null
  );
  const [sessionId, setSessionId] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadLocalProjects();
    const savedActive = loadActiveProjectId();
    const sid = getOrCreateSessionId();
    setProjects(loaded);
    setSessionId(sid);
    if (savedActive && loaded.some((p) => p.id === savedActive)) {
      setActiveProjectIdState(savedActive);
    } else if (loaded.length > 0 && loaded[0]) {
      setActiveProjectIdState(loaded[0].id);
      saveActiveProjectId(loaded[0].id);
    }
    setHydrated(true);
  }, []);

  const persistProject = useCallback((project: ProjectRecord) => {
    const next = saveLocalProject(project);
    setProjects(next);
    setActiveProjectIdState(project.id);
    saveActiveProjectId(project.id);
    return next;
  }, []);

  const removeProject = useCallback(
    (projectId: string) => {
      const next = deleteLocalProject(projectId);
      setProjects(next);
      if (activeProjectId === projectId) {
        const fallbackId = next[0]?.id ?? null;
        setActiveProjectIdState(fallbackId);
        saveActiveProjectId(fallbackId);
      }
      return next;
    },
    [activeProjectId]
  );

  const selectActiveProject = useCallback((projectId: string | null) => {
    setActiveProjectIdState(projectId);
    saveActiveProjectId(projectId);
  }, []);

  return {
    projects,
    activeProjectId,
    sessionId,
    hydrated,
    persistProject,
    removeProject,
    selectActiveProject,
  };
}
