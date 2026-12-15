# AI Enterprise Workflow Assistant

A modular enterprise AI application, built incrementally as a hands-on path into
applied AI engineering: LLM integration, structured outputs, tool calling,
document processing, embeddings and vector search, RAG, workflow automation,
agents, and AI evaluation/monitoring.

**Current status: Phase 1 (project foundation).** No AI features yet. See
[docs/progress.md](docs/progress.md).

| Directory   | Stack                                                       |
| ----------- | ----------------------------------------------------------- |
| `frontend/` | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, ESLint, pnpm |
| `backend/`  | Python 3.12, FastAPI, Pydantic, Pydantic Settings, Uvicorn, uv, Pytest, Ruff |
| `docs/`     | Architecture notes and progress log                         |

## Project constraints

- **$0 API budget.** Only free tiers: Groq (primary), Gemini (secondary),
  OpenRouter (`:free` models only), and Ollama (local). Embeddings will use
  local Sentence Transformers. Paid models must never be called, including as
  a fallback.
- **Confidential documents** are never sent to external providers without
  explicit authorization.
- **Architecture:** simple Git monorepo; two independently deployable apps;
  modular-monolith backend; no Turborepo/Nx/Kubernetes/microservices.

Details: [CLAUDE.md](CLAUDE.md) and [docs/architecture.md](docs/architecture.md).
No AI provider is integrated yet (Phase 1).

## Prerequisites

| Tool    | Version used | Install                                             |
| ------- | ------------ | --------------------------------------------------- |
| Node.js | 24.x         | https://nodejs.org                                  |
| pnpm    | 11.x         | `npm install -g pnpm` (or `corepack enable`)        |
| Python  | 3.12+        | uv can install it: `uv python install 3.12`         |
| uv      | 0.11+        | https://docs.astral.sh/uv/getting-started/installation/ |

## First-time setup

```bash
# Backend
cd backend
cp .env.example .env          # then edit if needed
uv sync                       # creates backend/.venv and installs all deps (incl. dev)

# Frontend
cd ../frontend
cp .env.example .env.local    # then edit if needed
pnpm install
```

## Run locally (two terminals)

```bash
# Terminal 1: API on http://localhost:8000
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

```bash
# Terminal 2: web app on http://localhost:3000
cd frontend
pnpm dev
```

Open http://localhost:3000. The **API connectivity** card shows whether the
browser can reach the backend.

Useful backend URLs (development only; disabled when `ENVIRONMENT=production`):

- Health: http://localhost:8000/api/v1/health
- Interactive API docs (Swagger UI): http://localhost:8000/docs

## Quality checks

```bash
# Backend (run from backend/)
uv run pytest                 # tests
uv run ruff check .           # lint
uv run ruff format --check .  # formatting (use `uv run ruff format .` to fix)

# Frontend (run from frontend/)
pnpm lint                     # ESLint
pnpm typecheck                # route type generation + tsc --noEmit
pnpm build                    # production build
```

## Configuration

| Variable                   | Where                 | Default                 | Purpose                                         |
| -------------------------- | --------------------- | ----------------------- | ----------------------------------------------- |
| `ENVIRONMENT`              | `backend/.env`        | `development`           | `development` \| `test` \| `production`         |
| `LOG_LEVEL`                | `backend/.env`        | `INFO`                  | Python log level for `app.*` loggers            |
| `CORS_ALLOWED_ORIGINS`     | `backend/.env`        | `http://localhost:3000` | Comma-separated exact origins; `*` is rejected  |
| `NEXT_PUBLIC_API_BASE_URL` | `frontend/.env.local` | none (required)         | Backend base URL, inlined into the browser bundle at build time |

`.env` / `.env.local` are git-ignored. Only `*.env.example` templates are committed.
**Never put secrets in `NEXT_PUBLIC_*` variables**: they are shipped to the browser.

## Documentation

- [CLAUDE.md](CLAUDE.md): goals, conventions, architecture principles, phase boundaries
- [docs/architecture.md](docs/architecture.md): components, request lifecycle, decisions
- [docs/progress.md](docs/progress.md): phase log and next steps
