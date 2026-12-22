# BriefReady — MVP starter

A React + FastAPI prototype for turning an informal project request into an evidence-linked draft brief.

## Important competition note
Only use/build this project during the official permitted development window. The event problem statement says work completed before that window will not count and substantial prior development may lead to disqualification. Disclose AI assistance, external services, templates, and reused code as required by the organisers. Review this scaffold and make sure the team understands and owns every part.

## Requirements
- Python 3.10+
- Node.js LTS + npm
- Git

## Run the backend (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn main:app --reload
```
Backend health check: http://localhost:8000/api/health
Interactive API docs: http://localhost:8000/docs

The backend has a transparent heuristic demo fallback when `OPENAI_API_KEY` is blank. To enable LLM analysis, put your own API key in `backend/.env`, set `OPENAI_MODEL` to a model available to your account, and restart the backend. Never commit `.env` or expose API keys in frontend code.

The AI integration uses the OpenAI Python SDK's chat-completions interface and JSON response mode. `OPENAI_BASE_URL` is optional for compatible providers. Check your provider's current API compatibility and pricing before use.

## Run the frontend
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173).

## Current MVP features
- Paste a request and call `POST /api/analyze`.
- Confirmed / unclear / missing requirement panels.
- Literal evidence checks for confirmed and unclear items.
- Clarification questions and suggested choice cards.
- Editable brief, checklist, copy and TXT export.
- Responsive interface.

## API
`POST /api/analyze`
```json
{"request_text":"Build a modern website for my clothing brand."}
```
`GET /api/health`

## Known limitations to address before judging
- The no-key fallback is heuristic demo mode, not an LLM. Clearly disclose which mode is being used.
- Evidence validation checks literal substrings, but does not prove that a classification is semantically correct. Add tests and human review.
- Readiness currently counts extracted confirmed items up to eight; refine the eight-field rubric and avoid treating this as a validated performance metric.
- Choice-card selections are currently local draft selections; they are not yet sent back to the backend or recorded as client-approved decisions.
- Client reply updates/version history, authentication, persistence, accessibility audit and deployment configuration are not implemented.
- Add unit/integration tests, rate limiting, request size controls and robust API error handling before public deployment.

## Suggested team ownership
- Backend/AI: `backend/main.py`, prompt quality, schema/evidence validation, tests and API docs.
- Frontend: `frontend/src/App.jsx`, `frontend/src/style.css`, responsive UI and usability checks.
- Shared: integration, test scenarios, repository history, demo and final documentation.
