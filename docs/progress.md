# Progress

## Phase 1: Project foundation ✅ (2026-12-15)

### Delivered

- Repository layout: `frontend/`, `backend/`, `docs/`, root `README.md`,
  `CLAUDE.md`, `.gitignore`.
- **Backend (FastAPI):**
  - `create_app()` factory with lifespan logging, explicit CORS origins, `/api/v1` prefix.
  - Environment-based configuration via `pydantic-settings` (`ENVIRONMENT`,
    `LOG_LEVEL`, `CORS_ALLOWED_ORIGINS`) with validation (wildcard CORS rejected).
  - `GET /api/v1/health` returning a typed `HealthResponse`
    (`status`, `service`, `version`, `environment`, `timestamp`).
  - Modular-monolith layout: `app/modules/health/` (router → service → schemas),
    composed by `app/api/router.py`.
  - Basic stdout logging for `app.*` loggers.
  - 10 pytest tests (health contract, CORS allow/deny/preflight, 404, config parsing/validation).
  - Ruff lint + format configured.
- **Frontend (Next.js 16):**
  - Minimal homepage with project name.
  - `BackendStatus` client component: checks health on load, every 30 s, and on
    demand; handles timeout, network/CORS failure, HTTP errors, invalid JSON,
    contract mismatch, and missing/invalid `NEXT_PUBLIC_API_BASE_URL`.
  - `pnpm typecheck` script added.
- `.env.example` files for both apps; real env files are git-ignored.
- Documented project constraints (CLAUDE.md, docs/architecture.md):
  $0 API budget, planned free-tier providers (Groq, Gemini, OpenRouter `:free`,
  Ollama), local Sentence Transformers embeddings, paid-model prevention,
  confidential-data policy, monorepo/modular-monolith decisions, and the
  rationale for not using Turborepo, Nx, Kubernetes, or microservices.

### Verification

| Check                              | Result                       |
| ---------------------------------- | ---------------------------- |
| `uv run pytest`                    | 10 passed                    |
| `uv run ruff check .`              | All checks passed            |
| `uv run ruff format --check .`     | 17 files already formatted   |
| `pnpm lint`                        | No errors or warnings        |
| `pnpm typecheck`                   | No errors                    |
| `pnpm build`                       | Success (`/` static)         |
| Manual smoke (curl)                | Health 200; CORS header present for `localhost:3000`, absent for other origins |

### Known limitations

- `NEXT_PUBLIC_API_BASE_URL` is baked in at build time; a single build can't be
  promoted across environments without rebuilding.
- The health check is a liveness check only: it doesn't verify downstream
  dependencies (there are none yet).
- No frontend automated tests yet (a single small component; deferred until
  there is meaningful UI logic).
- TS response types are mirrored by hand from Pydantic models.
- No containerization/CI configuration yet.

## Next: Phase 2 (proposed, not started)

**Provider-independent LLM integration with structured output** at $0 cost
(design in `docs/architecture.md` §8):

- New `ai_gateway` module: internal request/response contracts, a free-model
  registry, and a **Groq** adapter (direct SDK/API) as the first provider.
- A fake provider for tests: no network, no keys required.
- Request timeouts, bounded retries with backoff, 429 handling, and usage/token
  logging.
- Startup validation that rejects any non-free model.
- One endpoint (e.g. classify or summarize non-confidential text) returning a
  validated Pydantic structure, plus a minimal frontend form.
- Fallback across Gemini / OpenRouter / Ollama can follow in a later phase,
  once the single-provider path is solid.
