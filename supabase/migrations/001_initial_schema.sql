-- BriefReady Initial Schema & Strict Row-Level Security
-- Team CodeMantra — CodeWarriors India 2026 Round 2

CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  owner_session_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  readiness_score NUMERIC(5, 2) NOT NULL DEFAULT 0,
  risk_count INTEGER NOT NULL DEFAULT 0,
  requirement_count INTEGER NOT NULL DEFAULT 0,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_owner_session_hash
  ON public.projects (owner_session_hash);

CREATE INDEX IF NOT EXISTS idx_projects_owner_updated_at
  ON public.projects (owner_session_hash, updated_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Deny all direct browser anon/authenticated access.
-- BriefReady server route handlers authenticate with SUPABASE_SERVICE_ROLE_KEY
-- and filter every query by SHA-256(x-briefready-session).
REVOKE ALL ON public.projects FROM anon, authenticated;

DROP POLICY IF EXISTS deny_direct_anon ON public.projects;
CREATE POLICY deny_direct_anon
  ON public.projects
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
