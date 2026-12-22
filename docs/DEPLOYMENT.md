# BriefReady Deployment & Persistence Guide (`docs/DEPLOYMENT.md`)

BriefReady is built on **Next.js 15 (App Router)** with stateless Route Handlers so it deploys cleanly to **Vercel Serverless** and runs reliably with **zero external credentials** when API keys or database connections are absent.

---

## 1. Zero-Credential Compatibility Mode

Out of the box (with no `.env` variables configured):
- **AI Extraction:** Falls back transparently to `DeterministicProvider` (`deterministic-heuristic-v1`), clearly labeled in the UI as **Limited Deterministic Mode**.
- **Persistence:** Client state persists across browser reloads in `localStorage` (`briefready_projects_v1`, `briefready_session_id_v1`, `briefready_active_project_id_v1` in `src/lib/persistence/localStore.ts`).
- **No Local Server Filesystem State:** Route handlers never call `fs.writeFile` for user projects, avoiding ephemeral serverless data loss on Vercel.

---

## 2. Optional Supabase Cloud Persistence Setup

When configured, BriefReady allows users who explicitly check **Optional Cloud Sync** (`cloudStorageConsent = true`) to store and reload projects in PostgreSQL while remaining anonymous (no sign-in required).

### Step 1: Apply SQL Migration
Run `supabase/migrations/001_initial_schema.sql` in your Supabase SQL Editor (or via `supabase db push` if using Supabase CLI):

- Creates `public.projects` (`id`, `owner_session_hash`, `name`, `domain`, `readiness_score`, `risk_count`, `requirement_count`, `payload jsonb`, `created_at`, `updated_at`).
- Creates indexes on `(owner_session_hash)` and `(owner_session_hash, updated_at DESC)`.
- Enables **Row-Level Security (RLS)**, revokes direct `anon` and `authenticated` privileges (`REVOKE ALL ON projects FROM anon, authenticated`), and applies `CREATE POLICY deny_direct_anon ON projects FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`.

### Step 2: Session Isolation Model
- Browser clients generate an anonymous session token (`br_sess_<uuid>`) stored in `localStorage` and send it in the `x-briefready-session` header.
- Server handlers (`src/lib/persistence/projectRepository.ts`) hash the header using `SHA-256` (`owner_session_hash`) and authenticate to Supabase strictly server-side using `SUPABASE_SERVICE_ROLE_KEY`.
- Every query filters by `owner_session_hash`, and cross-session ID collisions or missing ownership return `404 NOT_FOUND`.
- `SUPABASE_SERVICE_ROLE_KEY` is never exposed to the browser or `/api/health`.

### Step 3: Set Environment Variables
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

---

## 3. Vercel Serverless Deployment

### Build Configuration
`next.config.ts` sets `typescript: { ignoreBuildErrors: false }`, ensuring production builds fail on any TypeScript error.

### Environment Variables on Vercel
Configure the desired keys from `.env.example` in **Vercel Project Settings → Environment Variables** (`Production` / `Preview`):
- **LLM (Optional):** `LLM_PROVIDER` (`groq` or `gemini`), `GROQ_API_KEY`, `GROQ_MODEL` (`openai/gpt-oss-120b`), `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-2.5-flash`), `ENABLE_LLM_FALLBACK=true`, `ENABLE_RULE_BASED_FALLBACK=true`, `LLM_MAX_RETRIES=1`, `LLM_TIMEOUT_MS=20000`.
- **Supabase (Optional):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

### Deploy Steps (Developer Workstation)
1. Push repository to GitHub/GitLab/Bitbucket and import into Vercel, **or** deploy via Vercel CLI:
   ```bash
   npx vercel --prod
   ```
2. Verify `GET https://<your-deployment>/api/health` returns `200 OK` with expected `groqConfigured`, `geminiConfigured`, and `supabaseConfigured` booleans.
3. Run a smoke test in the browser with Demo Scenario A and verify `POST /api/analyze` completes within Vercel serverless function timeout limits (default `LLM_TIMEOUT_MS=20000`).

---

## 4. Current Environment Status & Honest Blockers

In the current build/verification shell (`node v22.22.3`, `npm 10.9.8`):
- **Uninstalled Global CLIs:** `vercel` and `supabase` CLIs are **not installed** in the host shell.
- **Unset Credentials:** `GROQ_API_KEY`, `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `VERCEL_TOKEN` are **unset** in the host shell.
- **Deployment Status:** Local production builds (`npm run build`) and automated tests run in zero-credential deterministic mode; live Vercel deployment and live cloud Supabase/Groq/Gemini verification have **not** been executed in this shell due to missing credentials and CLIs.
