# BriefReady

**Turn informal client requests into reviewable project requirements.**

BriefReady helps freelancers and small development teams turn an initial client message into an evidence-linked project brief. It separates confirmed, unclear, and missing information, proposes clarification choices for human review, tracks eight core brief fields, and produces an editable brief and deliverables checklist.

## Live demo

- Frontend: https://briefready-frontend-iota.vercel.app
- Backend API: https://briefready-1-jowm.onrender.com
- API documentation: https://briefready-1-jowm.onrender.com/docs

The Render free service may take some time to wake after inactivity.

## Features

- AI-assisted extraction of project requirements from natural-language requests.
- Evidence-linked Confirmed / Unclear / Missing classification.
- Eight-field readiness indicator: project type, target audience, features, pages/deliverables, design preferences, content responsibility, deadline, and technical requirements.
- Prioritised clarification questions and optional interpretation cards.
- Client-answer update workflow that preserves previously confirmed details.
- Editable professional project brief and deliverables checklist.
- Copy and plain-text export.
- Backend/API failure and empty-input feedback.

Suggestions and readiness scores are drafts for human review; they do not represent client approval. BriefReady should not invent requirements when information is absent.

## Tech stack

- Frontend: React, Vite, CSS
- Backend: Python, FastAPI, Pydantic
- AI integration: Google Gemini through the `google-genai` SDK
- Deployment: Vercel (frontend) and Render (backend)

## Project structure

```text
BriefReady_MVP/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env                 # create locally; do not commit
└── frontend/
    ├── index.html
    ├── package.json
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── style.css
```

## Run locally

### 1. Backend

```bash
cd backend
python -m venv .venv
```

Activate the environment:

- Windows PowerShell: `.venv\Scripts\Activate.ps1`
- macOS/Linux: `source .venv/bin/activate`

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` and add your Gemini configuration (never commit the key):

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=your_supported_gemini_model
```

Start the API:

```bash
uvicorn main:app --reload
```

Backend health check: http://127.0.0.1:8000/api/health

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173.

For local development, the frontend defaults to `http://localhost:8000`. To use another backend, set `VITE_API_URL` in a frontend `.env` file and restart Vite.

## API endpoints

- `GET /api/health` — service health check.
- `POST /api/analyze` — analyse the original project request.
- `POST /api/clarify` — update the analysis using client answers and the previous analysis.

Interactive API documentation is available at `/docs` when the backend is running.

## Testing performed

Manual MVP checks performed during development:

- Clear and vague project requests.
- Multi-round client clarification and preservation of prior answers.
- Empty-input validation.
- Long project request handling.
- Backend unavailable / failed-fetch behaviour.
- Brief generation and plain-text export.

These are manual development checks, not a formal independent QA or user study. Re-run them against the exact release build before submission.

## Privacy and security notes

- Keep the Gemini API key in the backend environment only.
- Do not commit `.env` files or share API keys.
- Avoid entering passwords, payment details, or other sensitive personal information in project requests.
- Review generated requirements and client-facing briefs before sharing.

## Team

**Tech Trails** — Megh Parikh and Anushka Nayak.

## License

Add the license selected by the team before public distribution. Until then, no reuse license is granted by this README.
