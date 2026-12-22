import { ProjectRecord } from "@/types";

const PROJECTS_STORAGE_KEY = "briefready_projects_v1";
const SESSION_STORAGE_KEY = "briefready_session_id_v1";
const ACTIVE_PROJECT_KEY = "briefready_active_project_id_v1";

function isBrowserStorageAvailable(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

function generateClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `br_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateSessionId(): string {
  if (!isBrowserStorageAvailable()) {
    return "server-render-session";
  }
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.trim().length > 0) {
      return existing;
    }
    const created = `br_sess_${generateClientId()}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    return `br_sess_${generateClientId()}`;
  }
}

export function loadLocalProjects(): ProjectRecord[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ProjectRecord[];
  } catch {
    return [];
  }
}

export function saveLocalProject(project: ProjectRecord): ProjectRecord[] {
  const existing = loadLocalProjects();
  const idx = existing.findIndex((p) => p.id === project.id);
  const next =
    idx >= 0
      ? existing.map((p, i) => (i === idx ? project : p))
      : [project, ...existing];

  next.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return next;
}

export function deleteLocalProject(projectId: string): ProjectRecord[] {
  const existing = loadLocalProjects();
  const next = existing.filter((p) => p.id !== projectId);
  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(next));
      const activeId = loadActiveProjectId();
      if (activeId === projectId) {
        saveActiveProjectId(next[0]?.id ?? null);
      }
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return next;
}

export function loadActiveProjectId(): string | null {
  if (!isBrowserStorageAvailable()) return null;
  try {
    const value = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
    return value && value.trim().length > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveActiveProjectId(projectId: string | null): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    if (projectId === null || projectId.trim() === "") {
      window.localStorage.removeItem(ACTIVE_PROJECT_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_PROJECT_KEY, projectId);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}
