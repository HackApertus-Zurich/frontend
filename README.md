# iudicatum · Frontend

**The web app where Suva's lawyers review the Federal Supreme Court rulings that Apertus flagged, and approve their German and French summaries.**

Hack Apertus Zurich 2026 · Challenge partner: **Suva** · *Identification of relevant Federal Court judgements and preparation of a legal summary*

[Live app](https://iudicatum.whiteisland-2c7c3ee1.switzerlandnorth.azurecontainerapps.io) · [Backend repo](https://github.com/HackApertus-Zurich/backend) · [Technical report](https://github.com/HackApertus-Zurich/backend/blob/main/technical_report.md)

![Dashboard](docs/screenshots/dashboard.jpg)

iudicatum (internal name: *Urteilsradar*) crawls every ruling the Federal Supreme Court decided in a quarter, scores each for relevance to Suva with Apertus, and drafts DE and FR summaries. The pipeline and API live in the [backend repo](https://github.com/HackApertus-Zurich/backend). This repository is the interface: a TanStack Start (React) app that lists, explains and lets lawyers correct and approve what the pipeline produced.

---

## Contents

- [Why](#why)
- [Features](#features)
- [Screenshots](#screenshots)
- [Results the app shows](#results-the-app-shows)
- [Architecture](#architecture)
- [Models and AI tools used](#models-and-ai-tools-used)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Deployment and CI/CD](#deployment-and-cicd)
- [Project structure](#project-structure)
- [License](#license)

---

## Why

Each quarter the Federal Supreme Court decides about 2,000 rulings; for Q2 2026 it was **2,096**. Only a few dozen matter for accident insurance. The backend ranks them and writes draft summaries, but a lawyer still decides. The app is built for that decision: see the score, see why, read the summary side by side in German and French, fix it, approve it, and have a colleague confirm.

## Features

| Page | Route | What you do there |
| --- | --- | --- |
| **Dashboard** | `/` | New rulings, what needs human attention, a judgment calendar, latest rulings and recent team activity. |
| **On the go** | `/go` | Swipe through ranked rulings one card at a time: score, dates and the reason. Mark as read or save to study. |
| **Triage** | `/list` | The quarter's hit list. Counts per tier (high, moderate, low), edge cases and review status, filters by quarter, dates and topics, sorted by score. Expand a row for the reason. |
| **Summary** | `/study` | One ruling: relevance score with confidence, DE/FR reason, scoring signals (model, rules, similarity), the original text, and the DE and FR summaries side by side. Edit, approve, write missing summaries, download an audit file. |
| **Evaluation** | `/evaluation` | KPIs for the quarter and the backtest against Suva's own list (recall, precision, F2), with how it improved across prompt versions. |
| **Settings** | `/settings` | Background, daily update schedule, relevance weights and cutoffs with a live backtest preview, model instructions, change history. |
| **Intake** | `/intake` | Add rulings by case number. |

Every lawyer enters their name, and every edit, approval, re-tiering and review is logged with who, when and why. A ruling is *checked* after one approval and *double-checked* after two different people agree. Personal review state and notebook drafts stay in the browser (localStorage); team edits, approvals and settings are stored by the backend.

## Screenshots

All screenshots show the real Q2 2026 data snapshot from the backend.

| Triage: the Q2 2026 hit list | Summary: score, reason and DE/FR side by side |
| --- | --- |
| ![Triage](docs/screenshots/triage.jpg) | ![Summary](docs/screenshots/summary.jpg) |
| **On the go** | **Evaluation** |
| ![On the go](docs/screenshots/go.jpg) | ![Evaluation](docs/screenshots/evaluation.jpg) |
| **Relevance weights with live backtest** | **Daily update settings** |
| ![Relevance settings](docs/screenshots/relevance-settings.jpg) | ![Settings](docs/screenshots/settings.jpg) |

## Results the app shows

| | |
| --- | --- |
| Rulings decided in Q2 2026 | 2,096 |
| Hit list (score ≥ 64) | about 80 to 84 (82 by decision date, 84 by publication date) |
| Rulings with DE + FR summaries | 43 |
| Held-out F2 (fit on one quarter, tested on the other) | 0.64 |
| Q3 2025 holdout recall | 0.74 at cutoff 64, 0.87 at cutoff 54 |
| Summary style score (Apertus judge vs Suva's references, 8 rulings) | 3.5 / 5 in DE and in FR |

The score blends Apertus 70B (65%) with transparent rules (25%) and similarity to Suva's summaries (10%). A rules gate in front lets every disability-insurance ruling through to the model. The summary judge is Apertus grading its own model family's output on a small sample, so treat those scores as indicative. Method, intervals and caveats are in the backend's [technical report](https://github.com/HackApertus-Zurich/backend/blob/main/technical_report.md) and [model card](https://github.com/HackApertus-Zurich/backend/blob/main/docs/MODEL_CARD.md).

## Architecture

```
Browser ──► iudicatum (Node server, TanStack Start SSR) ──/api/*──► Urteilsradar API (FastAPI) ──► Apertus v1.5
                     │                                                    │
             localStorage (personal                                 SQLite (rulings, scores,
             review state, drafts)                                  summaries, review log)
```

- The Node server renders the app and forwards every `/api/*` request to the backend given in `URTEILSRADAR_API_URL` (read at runtime, see `src/server.ts`). The browser never talks to the model directly.
- In development, Vite proxies `/api` to `http://localhost:8000`.
- The **Reference data set / Web dataset** switch toggles between Suva's historical examples bundled in `src/data/` and the live rulings from the API.

## Models and AI tools used

| Model or tool | Where | Used for |
| --- | --- | --- |
| [Apertus v1.5 70B](https://huggingface.co/swiss-ai/Apertus-v1.5-70B) | Runtime, via the backend | Relevance scores and reasons, DE and FR summaries, the summary judge. |
| [Apertus v1.5 8B](https://huggingface.co/swiss-ai/Apertus-v1.5-8B) | Runtime, optional, via the backend | Cheaper bulk triage. Not evaluated. |
| Lovable | Development only | AI app builder used to scaffold and iterate on the UI. This repo stays connected to it. |
| Claude Code (Anthropic) | Development only | Coding assistant used to write code and docs. |

No model is called from this repository at runtime. All model calls go through the backend, which only talks to an Apertus endpoint.

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | [TanStack Start](https://tanstack.com/start) (React 19, SSR) with TanStack Router (file-based routes) and TanStack Query |
| Language | TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS 4, shadcn/ui on Radix primitives, lucide icons |
| Charts | Recharts |
| Forms and validation | React Hook Form, Zod |
| Tests | Vitest, Testing Library |
| Runtime | Node.js 22 (`node-server` preset) |
| Hosting | Docker, Azure Container Apps (Switzerland North), Azure Container Registry |

## Run it locally

Needs Node.js 22.12 or newer and the [backend](https://github.com/HackApertus-Zurich/backend) running on port 8000.

**Everything with Docker (easiest).** The backend repo contains a copy of this app and starts both:

```bash
git clone https://github.com/HackApertus-Zurich/backend.git && cd backend
cp .env.example .env            # add LLM_API_KEY, or leave it empty to browse the bundled data
docker compose up --build       # web app on http://localhost:3000, API on http://localhost:8000/docs
```

**This repo in development mode.**

```bash
# 1. backend, from the sibling backend repository (LLM_MOCK=1 works offline)
cd ../backend
PYTHONPATH=src .venv/bin/python -m urteilsradar serve --host localhost --port 8000

# 2. frontend, from this directory
npm ci
npm run dev -- --host localhost --port 5175     # http://localhost:5175
```

**The production image.**

```bash
docker build -t urteilsradar-web .
docker run -p 3000:3000 -e URTEILSRADAR_API_URL=http://host.docker.internal:8000 urteilsradar-web
```

## Configuration

| Variable | Where | Meaning |
| --- | --- | --- |
| `URTEILSRADAR_API_URL` | Server, runtime | Backend address the Node server (or the Vite dev server) forwards `/api/*` to. Default in dev: `http://localhost:8000`. Without it in production, `/api` is not proxied. |
| `VITE_APERTUS_URL` | Build time, optional | Enables live revision suggestions in the notebook editor; otherwise suggestions are labelled as demo. |
| `PORT`, `HOST` | Server, runtime | Set to `3000` and `0.0.0.0` in the Docker image. |

No secrets belong in this repository. The model key lives only in the backend.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build |
| `npm run preview` | Serve the production build |
| `npm test` | Vitest suite (routing, API client, scoring explanation, notebook, evidence) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## Deployment and CI/CD

Production is the container app **`iudicatum`** on Azure Container Apps, Switzerland North:
**https://iudicatum.whiteisland-2c7c3ee1.switzerlandnorth.azurecontainerapps.io**

[`deploy.yml`](.github/workflows/deploy.yml) runs on every push to `main`:

1. **Check:** `npm ci`, `npm test`, `npm run build`.
2. **Build:** the `Dockerfile` image is built in Azure Container Registry, tagged with the commit SHA.
3. **Roll out:** the container app is created if missing and pointed at the new image. It pulls from ACR with its own managed identity.
4. **Smoke test:** the page loads and the `/api` proxy reaches the backend.

Azure login is OIDC (a federated credential for this repo's `main` branch), so no password is stored in GitHub. The backend has its own pipeline, which reseeds the database when a new data snapshot is pushed and checks that the Q2 list is served (see the [backend README](https://github.com/HackApertus-Zurich/backend#deployment-and-cicd)).

> **`main` deploys to production on every push**, and commits on it also sync back to Lovable. Work on a branch, open a pull request, and do not rewrite pushed history.

## Project structure

```
.
├── src/
│   ├── routes/          # file-based routes: index (Dashboard), go, list (Triage), study (Summary),
│   │                    # evaluation, settings, intake, search; __root.tsx is the app shell
│   ├── components/      # Toolbar, CasePane, StudySummary, RelevanceGauge, ... and ui/ (shadcn)
│   ├── team/            # team workspace: daily update, reviewer views, API client
│   ├── lib/             # notebook state (localStorage), page metadata, evidence, search helpers
│   ├── data/            # Suva's historical reference cases
│   ├── test/            # Vitest tests
│   └── server.ts        # Node entry: SSR and the /api proxy
├── public/
├── docs/screenshots/    # images used in this README
├── Dockerfile
├── AGENTS.md            # rules for coding agents (Lovable-managed parts)
└── package.json
```

## License

This repository has no LICENSE file yet; the [backend](https://github.com/HackApertus-Zurich/backend/blob/main/LICENSE) is under the Apache License 2.0. All Hack Apertus projects are open source, see section 6 of the [terms and conditions](https://hackapertus.ch/terms-and-conditions).
