# Architecture

_Last updated: Phase 1 (project foundation)._

Sections 1–7 describe what exists. Sections 8–10 record **design decisions
for later phases**; nothing in them is implemented yet.

## 1. System overview

```
┌─────────────────────────────┐         HTTP (JSON)         ┌──────────────────────────────┐
│ Browser                     │  GET /api/v1/health         │ FastAPI backend (Uvicorn)    │
│  Next.js app (React)        │ ──────────────────────────▶ │  http://localhost:8000       │
│  served from :3000          │ ◀────────────────────────── │  modular monolith            │
│                             │  200 HealthResponse + CORS  │  modules/<name>/router→service│
└─────────────────────────────┘                             └──────────────────────────────┘
```

- **frontend/**: Next.js App Router. Renders the UI. Holds **no secrets** and
  **no business rules**; it is a client of the API.
- **backend/**: FastAPI. Owns configuration, business logic, and (in later
  phases) all AI provider calls, data access, data-protection policy, and
  authorization.

For an AI application this split is essential: model API keys, prompts,
retrieval logic, provider fallback, and tool execution must never run in the
browser.

## 2. Repository architecture

**A simple Git monorepo containing two independent applications.**

```
/                 README.md, CLAUDE.md, .gitignore
├── docs/         centralized architecture docs (this file, progress.md)
├── frontend/     Next.js app: own package.json, pnpm-lock.yaml, .env.local
└── backend/      FastAPI app: own pyproject.toml, uv.lock, .env
```

Independent deployability means:

- Each app has its own dependencies, lockfile, env file, and build/run
  commands. Neither imports code from the other.
- The only integration point is the **versioned HTTP API** (`/api/v1`). The
  frontend locates it through `NEXT_PUBLIC_API_BASE_URL`; the backend allows
  the frontend through `CORS_ALLOWED_ORIGINS`.
- Either app can be built, deployed, scaled, or rolled back without touching
  the other, provided the API contract stays compatible.

A monorepo (rather than two repositories) keeps docs, contracts, and changes
that span both apps in a single history and a single review.

## 3. Backend: modular monolith

A **modular monolith** is one deployable process whose code is divided into
**feature modules with explicit boundaries**. It is the same idea as NestJS
modules: one package per business capability, each owning its own HTTP
layer, contracts, and logic.

```
backend/app/
├── __init__.py            __version__
├── main.py                create_app(): settings, logging, CORS, routers, lifespan
├── core/                  cross-cutting infrastructure only
│   ├── config.py          Settings (pydantic-settings) + cached get_settings()
│   └── logging.py         configure_logging(level)
├── api/
│   ├── router.py          composes module routers into the /api/v1 router
│   └── dependencies.py    shared FastAPI dependencies (SettingsDep)
└── modules/
    └── health/            the only module so far
        ├── __init__.py    public interface: router, HealthResponse
        ├── router.py      GET /health (HTTP only)
        ├── schemas.py     HealthResponse (typed contract)
        └── service.py     get_health_status(settings) (logic, no HTTP)
```

### Module rules

1. **One module per business capability.** It contains `router.py`,
   `schemas.py`, `service.py`, plus internal files as it grows.
2. **Public interface via `__init__.py`.** Other modules import only what a
   module exports there, never its internal files. This is the Python
   equivalent of NestJS `exports: [...]`.
3. **Services contain no HTTP code.** They are callable from routers,
   background jobs, agents, and tests alike.
4. **No circular dependencies between modules.** Dependency direction is
   documented when modules are added (see §10).
5. **`core/` holds only truly cross-cutting infrastructure.** It is not a
   dumping ground for shared business logic.
6. **Modules are created when their phase starts.** There are no empty placeholders.

### Mapping to NestJS concepts

| NestJS                                   | This backend                                         |
| ---------------------------------------- | ---------------------------------------------------- |
| `main.ts` + `NestFactory.create()`       | `app/main.py` + `create_app()`                       |
| `@Module()` with `exports`               | `app/modules/<name>/` + its `__init__.py` `__all__`  |
| `@Controller()` class                    | `router.py` (`APIRouter`)                            |
| `@Injectable()` service                  | `service.py` (plain functions/classes)               |
| DTO + `class-validator`                  | Pydantic `BaseModel` in `schemas.py`                 |
| Constructor injection                    | `Depends(...)` parameters (e.g. `SettingsDep`)       |
| `@nestjs/config` + Joi schema            | `pydantic-settings` `BaseSettings`                   |
| `app.enableCors({...})`                  | `CORSMiddleware`                                     |
| `setGlobalPrefix('api/v1')`              | `include_router(api_v1_router, prefix="/api/v1")`    |
| `onModuleInit` / `onApplicationShutdown` | `lifespan` async context manager                     |
| Jest + Supertest                         | Pytest + FastAPI `TestClient`                        |
| ESLint + Prettier                        | Ruff (`ruff check` + `ruff format`)                  |

The difference is that FastAPI has no DI container or module registry.
Boundaries are enforced by package structure and convention, and dependencies
are resolved per function parameter.

## 4. Frontend components

```
frontend/src/
├── app/
│   ├── layout.tsx              root layout + metadata
│   ├── page.tsx                homepage (Server Component)
│   └── globals.css             Tailwind entry
├── components/
│   └── backend-status.tsx      connectivity indicator (Client Component)
└── lib/
    ├── config.ts               reads/validates NEXT_PUBLIC_API_BASE_URL
    └── api/health.ts           typed health client + runtime validation
```

- `page.tsx` is a **Server Component** (the default) that embeds the
  `BackendStatus` client component.
- `backend-status.tsx` is a **Client Component** (`"use client"`), because it
  needs state/effects and must run in the browser to test the real
  browser → API path.
- `lib/api/health.ts` never throws. It returns a discriminated union
  (`online | offline | misconfigured`) so the UI must handle every case.

## 5. Request lifecycle: health indicator

1. **Build time:** Next.js inlines `NEXT_PUBLIC_API_BASE_URL` into the client
   bundle. `lib/config.ts` validates it (present, parseable, http/https) and
   strips trailing slashes.
2. **Page load:** the prerendered HTML for `/` is served. The status card
   shows "Checking backend…" (identical on server and client, so no hydration
   mismatch).
3. **Hydration:** `BackendStatus`'s `useEffect` runs in the browser and calls
   `checkBackendHealth(signal)`.
4. **Fetch:** `GET {API_BASE}/api/v1/health` with
   `Origin: http://localhost:3000`, bounded by a 5 s timeout combined with an
   unmount/abort signal (`AbortSignal.any`).
5. **ASGI:** Uvicorn passes the request through `CORSMiddleware`, which checks
   `Origin` against `CORS_ALLOWED_ORIGINS`.
6. **Routing:** `/api/v1` → `api_v1_router` → `modules/health/router.py`
   `read_health`. FastAPI resolves `SettingsDep` from `request.app.state.settings`.
7. **Service:** `get_health_status(settings)` builds a `HealthResponse`.
8. **Serialization:** FastAPI validates the return value against
   `response_model` and serializes JSON. CORS headers are added for allowed origins.
9. **Browser CORS check:** if the header is missing or does not match, the
   browser blocks the response and `fetch` rejects with a `TypeError`. The UI
   reports "Backend unreachable" (browsers hide whether it was CORS or a
   network failure).
10. **Validation and render:** the frontend checks `response.ok`, parses JSON,
    validates the shape, and renders. It re-checks every 30 s and on demand;
    stale checks are aborted and their results ignored.

## 6. Configuration

- **Backend:** `pydantic-settings` reads, in priority order, real environment
  variables → `backend/.env` → defaults. Values are validated at startup
  (e.g. `ENVIRONMENT` must be `development|test|production`, CORS wildcard is
  rejected), so bad config fails fast at boot.
- **Frontend:** only `NEXT_PUBLIC_*` variables reach browser code, and they
  are frozen at build time.

| Variable                   | App      | Purpose                                     |
| -------------------------- | -------- | ------------------------------------------- |
| `ENVIRONMENT`              | backend  | `development` \| `test` \| `production`     |
| `LOG_LEVEL`                | backend  | Log level for `app.*` loggers               |
| `CORS_ALLOWED_ORIGINS`     | backend  | Comma-separated exact origins; `*` rejected |
| `NEXT_PUBLIC_API_BASE_URL` | frontend | Backend base URL (public, build-time)       |

Provider keys and model settings are **not** defined yet. Adding config
variables before the code that uses them would be a placeholder (see §8 for
the plan).

## 7. Key decisions and trade-offs

### Repository and deployment

| Decision | Reasoning | Revisit when |
| --- | --- | --- |
| **Simple Git monorepo**, two independent apps | One history and review for changes spanning both apps and docs; no shared build coupling. | Never needed so far. |
| **No Turborepo / Nx** | There is a single JS package; the backend is Python and these tools don't manage uv. They would add config, caching layers, and concepts without benefit. | Several JS packages share code (e.g. a generated API client) *and* build times hurt. |
| **Modular monolith, not microservices** | One developer, one domain, shared data. Microservices add network calls, distributed failures, separate deploys, and contract versioning between services, with no scaling or team-boundary need to justify them. Module boundaries keep extraction possible later. | A module has a clearly different scaling/runtime profile (e.g. CPU-heavy embedding or ingestion workers) *and* a background worker in the same codebase is insufficient. |
| **No Kubernetes** | Two small apps run fine on a single host or PaaS. K8s adds significant operational overhead. | Multi-service scaling, self-hosted clusters, or org platform requirements appear. |

### Application

| Decision | Reasoning | Trade-off / revisit when |
| --- | --- | --- |
| Feature modules (`modules/<name>/`) instead of layer folders (`routes/`, `services/`) | Code for one capability lives together; boundaries are visible; matches NestJS modules. | Slightly more files per feature. |
| Browser calls the API directly (with CORS) | Simplest path; exercises real browser→API flow; backend stays the single API. | Revisit with auth (cookies vs. tokens) or if hiding the API origin matters; a Next.js `rewrites` proxy is the alternative. |
| `create_app()` factory + module-level `app` | Tests build isolated apps with explicit settings; `uvicorn app.main:app` still works. | None. |
| Settings on `app.state`, injected via `Depends` | One source of truth per app instance; no global overrides in tests. | Slightly more indirection than a global import. |
| Hand-written TS type + runtime guard (no Zod) | One endpoint doesn't justify a dependency. | Add Zod or OpenAPI-generated types when contracts multiply. |
| Plain `uvicorn` (not `[standard]`) | Fewer dependencies; `--reload` works with the built-in watcher. | Add `uvicorn[standard]` for production performance. |
| `httpx2` test transport | Starlette 1.x `TestClient` deprecates `httpx` in favour of `httpx2`. | n/a |
| uv with `package = false` | The backend is an application, not a library; no build step. | Packaging/CLI entry points needed. |
| CORS: explicit origins, `GET`/`POST`, `Content-Type`, no credentials | Least privilege; wildcard rejected by config validation. | Auth and more HTTP methods arrive. |
| OpenAPI docs disabled in production | Don't advertise the API surface publicly. | Re-enable behind auth if useful. |
| pnpm for the frontend | Strict `node_modules` (no phantom deps), dependency install scripts blocked by default, fast installs. | n/a |

## 8. Planned AI provider architecture (not implemented)

**Status:** design only. Implementation starts in the LLM-integration phase.
Constraint: **$0 API budget**: no paid subscriptions, models, credits, or
automatic billing.

### 8.1 Providers

| Priority | Provider   | Role                                | Cost basis                                   | Data leaves machine? |
| -------- | ---------- | ----------------------------------- | -------------------------------------------- | -------------------- |
| 1        | Groq       | Primary hosted LLM                  | Free tier (rate-limited)                     | Yes                  |
| 2        | Gemini     | Secondary hosted LLM                | Free tier via Google AI Studio key           | Yes                  |
| 3        | OpenRouter | Extra capacity / model variety      | **Only `:free` model IDs**                   | Yes                  |
| local    | Ollama     | Local development, fallback, confidential data | Free (local compute)             | **No**               |
| local    | Sentence Transformers | Embeddings (retrieval phase) | Free (local compute)                       | **No**               |

Free-tier limits, terms, and available model IDs change. Verify them when
implementing, and keep model IDs in configuration rather than in code.
Following principle 8, each provider is integrated with its **direct SDK or
HTTP API** (Groq, OpenRouter, and Ollama all expose OpenAI-compatible
endpoints; Gemini has its own SDK). No LangChain-style framework.

### 8.2 Planned building blocks (future `ai_gateway` module)

| Concern | Planned approach |
| --- | --- |
| **Provider-independent contracts** | Internal Pydantic models (e.g. `ChatRequest`, `ChatResponse`, `Message`, `ToolCall`, `Usage`). Feature modules depend only on these. Each provider has an adapter translating to/from its SDK; no SDK types leak out of the gateway. |
| **Configurable provider/model selection** | Backend settings define the provider order and per-provider model IDs; keys come from `backend/.env`. A request may state *requirements*, not a provider. |
| **Model registry with capabilities** | Each allowed model is declared with capabilities (e.g. structured/JSON output, tool calling, vision, context window, streaming) and `cost_tier`. |
| **Capability-aware fallback** | Walk the configured chain, skipping models that lack a required capability (e.g. tool calling) or are cooling down after rate limits. Stop at the first success; return a typed error if none qualify. |
| **Rate-limit handling** | Treat HTTP 429 as signal: honor `Retry-After`; if the wait exceeds the request's budget, mark the provider as cooling down and move to the next one. |
| **Bounded retries** | Retry only transient errors (timeouts, connection errors, 429, 5xx) with exponential backoff plus jitter, a small maximum attempt count per provider, and an overall deadline per request. Never retry 4xx validation/auth errors. |
| **Request timeouts** | Explicit connect/read timeouts on every provider call, plus a total deadline across retries and fallbacks. |
| **Usage and token tracking** | Record per call: provider, model, input/output tokens (provider-reported, flagged if estimated), latency, attempts, outcome, fallback reason. Structured logs first; persisted once a database phase exists. |
| **Mocked responses for tests** | A fake provider adapter returning scripted responses (including errors, 429s, timeouts) to test fallback/retry logic deterministically. Tests never touch the network and need no keys. |
| **Structured output validation** | Model output parsed into Pydantic models; validation failures handled explicitly (bounded re-ask or typed error), never passed through unchecked. |

### 8.3 Strict prevention of paid-model usage (defence in depth)

1. **Allowlist, not denylist:** only models in the registry with
   `cost_tier = "free"` can ever be selected. Unknown model IDs are rejected.
2. **Startup validation:** settings referencing a non-allowlisted model fail at
   boot. OpenRouter model IDs must end in `:free`, and router/auto-select
   models (which may pick paid models) are forbidden.
3. **Fallback never widens the set:** fallback only iterates allowlisted
   entries. When all are exhausted, it returns an error; there is no
   "last resort" paid model.
4. **Account hygiene (manual):** no payment method or billing enabled on
   the provider accounts/projects used by this app, and zero purchased
   credits on OpenRouter.
5. **Tested invariant:** an automated test asserts that every registry entry
   is free and that fallback cannot select a non-free model.

## 9. Data protection (planned policy)

- **Data classification:** documents will carry a sensitivity level (e.g.
  `public`, `internal`, `confidential`). Unclassified uploads default to
  **confidential** (fail safe).
- **External-provider gate:** content classified `confidential` is sent only to
  local processing (Ollama, local Sentence Transformers) unless an explicit,
  recorded authorization exists. The routing layer, not the UI, enforces this.
- **Fallback respects classification:** a local-only request never falls back
  to a hosted provider. If local processing is unavailable, the request fails.
- **Local embeddings** mean indexing documents does not send their content to
  any third party.
- **Provider terms:** free tiers may permit providers to retain or use
  submitted content. Review current terms before sending any non-public data.
- **Logging:** usage tracking records metadata (tokens, latency, model), not
  prompt or document content, by default.

## 10. Planned module map (indicative, not created)

Modules will be added only when their phase begins; names may change.

```
health        (exists)
ai_gateway    providers, registry, fallback, retries, usage   ← LLM phase
documents     upload, parsing, classification                 ← document phase
retrieval     local embeddings, vector search                 ← retrieval/RAG phase
assistant     RAG question answering                          ← RAG phase
workflows     business workflow automation                    ← automation phase
agents        tool-using agents                               ← agents phase
evaluation    evals, quality monitoring                       ← evaluation phase
```

Expected dependency direction (no cycles): `workflows`/`agents` →
`assistant` → `retrieval` → `documents`; all AI-calling modules →
`ai_gateway`.
