# BriefReady

**From vague client requests to decision-ready project briefs.**

BriefReady is an AI-assisted requirements analysis tool for freelancers and small development teams. It turns an informal client message into a structured, reviewable brief by separating **Confirmed**, **Unclear**, and **Missing** information.

The goal is to make uncertainty visible before development begins, while keeping the user in control of every clarification and final decision.

## Live project

- **Frontend:** https://briefready-frontend-iota.vercel.app/
- **Backend API:** https://briefready-1-jowm.onrender.com
- **Backend health:** https://briefready-1-jowm.onrender.com/api/health
- **API documentation:** https://briefready-1-jowm.onrender.com/docs
- **GitHub repository:** https://github.com/Megh1009/BriefReady

> The backend is hosted on Render. Depending on the hosting plan and recent activity, the service may need time to wake after inactivity.

## Features

### Requirement analysis
- Analyse informal client requests using Google Gemini.
- Organise extracted details into Confirmed, Unclear, and Missing categories.
- Show supporting source wording for relevant findings.
- Surface absent or ambiguous information instead of silently inventing requirements.

### Clarification workflow
- Generate prioritised questions for unresolved details.
- Show “Did you mean...?” choice cards for vague phrases.
- Keep suggested interpretations under user control.
- Accept client replies and update the analysis while retaining previously confirmed information.

### Eight-field readiness indicator
The readiness score counts only explicitly confirmed details across these eight fields:

1. Project type
2. Target audience
3. Features / functionality
4. Pages / deliverables
5. Design preferences
6. Content responsibility
7. Deadline
8. Technical requirements

The score is a review aid. It does not guarantee completeness, implementation readiness, or client approval.

### Editable project brief
- Generate an editable professional project brief.
- Provide an editable deliverables checklist.
- Copy the brief.
- Export a formatted PDF containing the original request, requirements overview, brief, checklist, and clarification questions.

### Saved project history
- Save project records to Neon PostgreSQL.
- View saved projects and reopen them.
- Update and delete saved records.
- Retrieve saved work after refreshing the browser.

## How it works

1. Paste the client's original request.
2. Analyse the request.
3. Review Confirmed, Unclear, and Missing details.
4. Answer clarification questions or select a suggested interpretation.
5. Update the analysis with the client's answers.
6. Review and edit the project brief and checklist.
7. Save the project or export the PDF.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, CSS, Motion for React |
| Backend | Python, FastAPI |
| Validation | Pydantic |
| AI | Google Gemini through `google-genai` |
| Database | Neon PostgreSQL |
| Database access | SQLAlchemy, psycopg |
| PDF generation | jsPDF |
| Frontend hosting | Vercel |
| Backend hosting | Render |

## Architecture

```text
User
 |
 v
React + Vite frontend
 |  VITE_API_URL
 v
FastAPI backend
 |-------------------------|
 |                         |
 v                         v
Google Gemini          Neon PostgreSQL
(requirement analysis) (saved project history)
```

The frontend handles request input, review, clarification, project history, editing, and PDF export. The backend handles analysis, clarification, validation, and database operations.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Backend health check |
| POST | `/api/analyze` | Analyse an initial project request |
| POST | `/api/clarify` | Process clarification answers and update the analysis |
| POST | `/api/projects` | Create a saved project |
| GET | `/api/projects` | List saved projects |
| GET | `/api/projects/{project_id}` | Retrieve a saved project |
| PUT | `/api/projects/{project_id}` | Update a saved project |
| DELETE | `/api/projects/{project_id}` | Delete a saved project |

Full interactive documentation: https://briefready-1-jowm.onrender.com/docs

## Run locally

### Prerequisites

- Python 3.10 or later
- Node.js and npm
- A Google Gemini API key
- A PostgreSQL database (Neon can be used)

### 1. Clone the repository

```bash
git clone https://github.com/Megh1009/BriefReady.git
cd BriefReady
```

### 2. Set up the backend

Create a virtual environment:

```bash
cd backend
python -m venv .venv
```

Activate it:

**Windows PowerShell**
```powershell
.venv\\Scripts\\Activate.ps1
```

**macOS / Linux**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env` with these values:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_URL=your_postgresql_connection_string
```

The model value above matches the backend's current default. A deployment can override it through its environment configuration. Use the model configured for your own Gemini project if it differs.

Start the backend:

```bash
uvicorn main:app --reload
```

The API should be available at `http://localhost:8000`.

### 3. Set up the frontend

Open a second terminal from the repository root:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

Restart the Vite development server after changing frontend environment variables.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Backend | Authenticates requests to Google Gemini |
| `GEMINI_MODEL` | Backend | Selects the Gemini model |
| `DATABASE_URL` | Backend | PostgreSQL connection string |
| `VITE_API_URL` | Frontend | Backend base URL |

Keep secrets in local `.env` files or the hosting provider's environment settings. Never add real API keys or database credentials to frontend source code or Git commits.

## Testing

The team performed manual development checks and live functional testing of the main application flows, including:

- Initial requirement analysis and Confirmed / Unclear / Missing classification.
- Clarification answers and brief updates.
- Saving a project, refreshing, and reopening it from project history.
- PDF export.
- Editing the original request after analysis to ensure old results are cleared.
- Input validation and API error-state handling.
- Checking the interface at a mobile viewport.

These are manual functional checks, not an independent formal QA study or user research.

## Limitations and responsible use

- AI-generated analysis may need human correction and is not guaranteed to be complete.
- Gemini availability can be affected by provider quotas, rate limits, or temporary service outages.
- Saved project access currently uses a random `owner_key` stored in browser `localStorage`. This is lightweight prototype ownership, not full account-based authentication.
- No external project-management or client-messaging integrations are included.
- The readiness score is a review aid, not proof of client approval or project completeness.

Users should confirm unresolved decisions with the client before treating them as agreed project requirements.

## Future improvements

- Add proper user authentication and stronger project-level access controls.
- Expand automated tests for API validation, database operations, and edge cases.
- Improve monitoring and recovery guidance for AI-provider failures.
- Explore collaboration, controlled project sharing, and additional export formats.

## Team

**Tech Trails — Code Warriors India 2026**

- **Megh Parikh** — Team leader
- **Anushka Nayak** — Team member

## Build and tool disclosure

The project uses Google Gemini, Neon PostgreSQL, Vercel, and Render. AI tools, templates, external services, and reused code should be disclosed according to the requirements of the event.
