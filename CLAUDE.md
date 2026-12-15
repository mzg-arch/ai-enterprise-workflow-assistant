# CLAUDE.md

Guidance for AI coding assistants (and humans) working in this repository.

## Project goals

Build the **AI Enterprise Workflow Assistant**, a modular enterprise AI
application that demonstrates, in order: LLM integration, structured AI outputs,
function/tool calling, document processing, embeddings and vector search, RAG,
business workflow automation, AI agents, and AI evaluation/monitoring.

This is also a **learning project**. The owner is an experienced full-stack
developer (Next.js, NestJS) moving into Python-based AI engineering. Therefore:

- Explain *why* when making non-obvious decisions (code comments for local
  reasoning, `docs/architecture.md` for cross-cutting decisions).
- Prefer explicit, readable code over clever code.
- Relate Python/FastAPI concepts to NestJS equivalents when helpful.

## Hard constraints

### Cost: $0 API budget

- The project must be fully developable and testable with **no paid API
  usage**: no paid subscriptions, paid models, purchased credits, or automatic
  billing.
- Planned providers, all used on free tiers only:
  1. **Groq**: primary hosted provider.
  2. **Gemini**: secondary hosted provider.
  3. **OpenRouter**: only models explicitly marked free (`:free` model IDs).
  4. **Ollama**: local development and fallback.
- Embeddings (from the retrieval phase onward): **local Sentence Transformers**,
  not a hosted embedding API.
- **Never fall back to a paid model.** Only models in the free-model allowlist
  may ever be called; a failure is preferable to a charge. See
  `docs/architecture.md` §8.
- Automated tests must never call real providers. They use mocked/fake
  provider responses and must pass with no API keys present.

### Data protection

- **Do not send confidential documents to external providers** (Groq, Gemini,
  OpenRouter) without explicit authorization. Without it, confidential content
  may only be processed locally (Ollama, local embeddings).
- Fallback must respect this. A local-only request that cannot be served
  locally fails; it is never rerouted to an external provider.
- Free tiers of hosted providers may allow the provider to retain or use
  submitted data. Verify each provider's current terms before sending anything
  non-public.

### Secrets

- `.env`, `.env.local`, and any `.env.*` except `.env.example` are git-ignored.
- Example files contain only non-secret placeholders.
- AI provider keys go in `backend/.env` only, never in frontend env files.

## Repository architecture

- **Simple Git monorepo** with two **independent, independently deployable**
  applications:
  - `frontend/`: Next.js App Router + TypeScript + Tailwind (pnpm)
  - `backend/`: FastAPI + Pydantic (uv), structured as a **modular monolith**
  - `docs/`: centralized architecture documentation (`architecture.md`, `progress.md`)
- The apps share **no code and no build tooling**. They integrate only over
  HTTP via the versioned API (`/api/v1`). Each has its own dependencies,
  lockfile, env file, and build/run commands.
- **Do not introduce** Turborepo, Nx, Kubernetes, or microservices without a
  documented, justified requirement (record it in `docs/architecture.md`
  first). Reasons are in `docs/architecture.md` §7.

## Phase boundaries

Work proceeds **one phase at a time**. Do not implement features from a later
phase, and do not add placeholder "enterprise" features (fake dashboards, stub
auth, empty modules, unused config variables).

| Phase | Scope                                       | Status      |
| ----- | ------------------------------------------- | ----------- |
| 1     | Project foundation (this scaffold)          | Done        |
| 2+    | Defined when started; see `docs/progress.md` | Not started |

Currently **out of scope** until explicitly started: AI provider integration,
provider fallback, embeddings, authentication, Supabase/database, RAG, agents,
workflow automation.

Do not `git commit` or `git push` unless asked.

## Architecture principles

1. Prefer simple, maintainable architecture. Avoid unnecessary abstractions.
2. Separate HTTP handling (routers) from application logic (services).
3. Use typed request and response contracts (Pydantic models / TS types).
4. Validate all external data: env vars, request bodies, API responses, LLM output.
5. Introduce dependencies only when required, and document why.
6. Never expose AI provider credentials to the frontend. All provider calls go
   through the backend.
7. Business rules and authorization live in the backend, never only in the UI.
8. Use direct provider SDKs before introducing AI frameworks (e.g. LangChain).
9. AI features depend on provider-independent internal contracts, never on a
   specific provider's SDK types.

## Backend conventions (`backend/`): modular monolith

- Package manager: **uv**. Add deps with `uv add <pkg>` / `uv add --dev <pkg>`;
  never edit `uv.lock` by hand. Run tools with `uv run ...`.
- Layout:
  - `app/main.py`: `create_app()` factory: middleware, routers, lifespan.
  - `app/core/`: truly cross-cutting infrastructure only (config, logging).
  - `app/api/router.py`: composes module routers under `/api/v1`.
  - `app/api/dependencies.py`: shared FastAPI dependencies (e.g. `SettingsDep`).
  - `app/modules/<module>/`: one package per business capability:
    - `router.py`: thin HTTP handlers
    - `schemas.py`: Pydantic contracts
    - `service.py`: application logic (no FastAPI imports)
    - `__init__.py`: the module's **public interface** (`__all__`)
- Module rules:
  - Import another module only through its `__init__.py` public interface,
    never its internal files.
  - No circular dependencies between modules.
  - Create a module only when the phase that needs it starts. No empty modules.
- All routes are mounted under `/api/v1`. Every route declares a `response_model`.
- Settings come only from `app.core.config.Settings`; never read `os.environ`
  directly. Inside requests, get settings via `SettingsDep`.
- Logging: `logger = logging.getLogger(__name__)`; no `print`.
- Tests: pytest + FastAPI `TestClient` in `backend/tests/`. Build apps with
  `create_app(Settings(_env_file=None, ...))` so a local `.env` never affects tests.
- Lint/format: Ruff (`uv run ruff check .`, `uv run ruff format .`). Line length 100.
- Type hints on all function signatures.

## Frontend conventions (`frontend/`)

- Package manager: **pnpm** (never npm/yarn; don't create `package-lock.json`).
- App Router under `src/app/`. Server Components by default; add `"use client"`
  only for interactivity or browser APIs.
- `src/lib/config.ts`: the only place that reads `process.env.NEXT_PUBLIC_*`.
- `src/lib/api/`: typed API client functions. Validate response bodies at
  runtime before trusting them; return typed results instead of throwing to UI code.
- `src/components/`: React components (kebab-case filenames, named exports).
- Styling: Tailwind utility classes. No component library yet.
- Never place secrets in `NEXT_PUBLIC_*` variables.

## API contracts

Backend Pydantic models are the source of truth. When a response model changes,
update the mirrored TypeScript type and its runtime validator in
`frontend/src/lib/api/`. (Generating TS types from OpenAPI is a candidate for a
later phase once there are several endpoints.)

## Verification before declaring work done

```bash
cd backend  && uv run pytest && uv run ruff check . && uv run ruff format --check .
cd frontend && pnpm lint && pnpm typecheck && pnpm build
```

Update `docs/progress.md` at the end of each phase, and `docs/architecture.md`
when an architectural decision is made or changed.
