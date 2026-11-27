# Suva Case Law Notebook

Frontend for the Hack Apertus Zürich Suva challenge. The Dashboard, Go queue and historical notebook run locally. Team triage, team judgment details, intake, evaluation and settings use the Urteilsradar API.

## Local development

Use Node.js 22.12 or newer. Start the backend from the sibling backend repository with its Python dependencies installed.

```sh
cd ../backend
PYTHONPATH=src .venv/bin/python -m urteilsradar serve --host localhost --port 8000
```

Use `LLM_MOCK=1` for offline development, or configure the Apertus endpoint as described in the backend. Start the frontend from this directory.

```sh
npm ci
npm run dev -- --host localhost --port 5175
```

Vite proxies `/api` to `http://localhost:8000`. Set `URTEILSRADAR_API_URL` before starting Vite to use another backend. In deployment, serve the frontend and route `/api` to Urteilsradar on the same origin.

Personal review state and notebook drafts are browser-local. Team edits, approvals, reviewer history and settings are stored by the backend.
