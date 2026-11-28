# Contributing to iudicatum (frontend)

Thanks for helping. This repository holds the web app. The pipeline and API live in [HackApertus-Zurich/backend](https://github.com/HackApertus-Zurich/backend).

## Ground rules

- Follow the [Contributor Covenant Code of Conduct](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).
- **Never push to `main`.** Every push to `main` deploys to production and syncs back to Lovable. Work on a branch and open a pull request.
- Never rewrite pushed history (no force-push, rebase or amend of pushed commits): it breaks the Lovable project history.
- Do not edit generated files (`src/routeTree.gen.ts`) or anything [`AGENTS.md`](AGENTS.md) marks as Lovable-managed.
- No secrets in the repo, and no model calls from the browser. Model calls go through the backend.
- Report security issues privately through [GitHub security advisories](https://github.com/HackApertus-Zurich/frontend/security/advisories/new).

## Set up

Needs Node.js 22.12 or newer and the backend on port 8000 (see its README; `LLM_MOCK=1` works offline).

```bash
npm ci
npm run dev -- --host localhost --port 5175
```

## Before you open a pull request

```bash
npm test
npm run lint
npm run build
```

- Add or update a Vitest test in `src/test/` when you change behaviour.
- Routes are file-based (`src/routes/`, see its README). Keep navigation in `src/components/Toolbar.tsx` consistent.
- For UI changes, add a before and after screenshot to the pull request.
