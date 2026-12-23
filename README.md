# BriefReady

**Turn informal client requests into clear, reviewable project requirements.**

BriefReady is an AI-powered requirements analysis tool for freelancers, small development teams, and agencies. It transforms informal client messages into structured project briefs by identifying confirmed information, highlighting ambiguity, and exposing missing requirements before development begins.

**Live Demo:** https://briefready-frontend-iota.vercel.app/

**GitHub Repository:** https://github.com/Megh1009/BriefReady

**Backend API:** https://briefready-1-jowm.onrender.com

**API Documentation:** https://briefready-1-jowm.onrender.com/docs

> Note: The backend uses Render's free service and may take some time to wake after inactivity.

---

## 1. Problem

Client requests are often incomplete, informal, and ambiguous. Missing details about features, target audience, deliverables, deadlines, and technical requirements can lead to misunderstandings, scope changes, delays, and rework.

## 2. Solution

BriefReady analyses the client's original message and converts it into an evidence-linked requirements overview.

It helps users identify what is confirmed, understand ambiguous statements, detect missing information, and prepare a structured project brief before development begins.

## 3. Key Features

- **AI-assisted requirement extraction:** Extracts project information from natural-language requests.
- **Evidence-linked classification:** Organises requirements into Confirmed, Unclear, and Missing categories.
- **Eight-field readiness score:** Tracks project type, audience, features, pages or deliverables, design, content responsibility, deadline, and technical requirements.
- **Clarification questions:** Generates prioritised questions to resolve uncertainties.
- **Did you mean...? suggestions:** Offers possible interpretations that require human selection.
- **Client clarification workflow:** Updates analysis using client answers while preserving previously confirmed information.
- **Editable project brief:** Generates a structured brief and deliverables checklist.
- **Copy and export:** Supports copying and exporting the generated brief as a text file.
- **Error handling:** Provides feedback for empty requests and backend failures.

## 4. How It Works

1. Submit the client's original project request.
2. Analyse and classify requirements as Confirmed, Unclear, or Missing.
3. Review evidence, suggested interpretations, and clarification questions.
4. Enter client responses to update the analysis.
5. Review and edit the generated project brief.
6. Copy or export the final draft.

## 5. Readiness Indicator

BriefReady evaluates eight core requirement fields:

| Field | Description |
|---|---|
| Project type | Type of project |
| Target audience | Intended users or customers |
| Features | Required functionality |
| Pages or deliverables | Expected project outputs |
| Design preferences | Visual and UX expectations |
| Content responsibility | Who provides content and assets |
| Deadline | Expected delivery timeline |
| Technical requirements | Technologies and constraints |

The readiness score counts only explicitly confirmed fields. Unclear and missing fields do not contribute to the score. A higher score indicates that more core information has been established, but does not guarantee project approval or implementation readiness.

## 6. AI Workflow and Architecture

BriefReady uses Google Gemini to assist with understanding informal requests, extracting requirements, and identifying ambiguities.

The backend processes the AI-assisted analysis, validates and structures the results, and returns them to the frontend. Client clarification answers can then be used to update the existing analysis.

```text
Client Request
      |
      v
React Frontend
      |
      v
FastAPI Backend
      |
      v
Google Gemini
      |
      v
Backend Validation
      |
      v
Confirmed / Unclear / Missing
      |
      v
Clarification Workflow
      |
      v
Project Brief + Checklist
      |
      v
Copy / Export
```

AI-generated interpretations remain suggestions until reviewed or confirmed by the user.

## 7. Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, CSS |
| Animations | Motion for React |
| Backend | Python, FastAPI, Pydantic |
| AI Integration | Google Gemini, Google Gen AI Python SDK |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |

## 8. Project Structure

```text
BriefReady/
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env
│
└── frontend/
    ├── index.html
    ├── package.json
    ├── package-lock.json
    └── src/
        ├── App.jsx
        ├── main.jsx
        └── style.css
```

The `.env` file is created locally and must not be committed to GitHub.

## 9. Run Locally

**Prerequisites:** Python 3.10+, Node.js, npm, and a Google Gemini API key.

### Backend

```bash
git clone https://github.com/Megh1009/BriefReady.git
cd BriefReady/backend

python -m venv .venv
```

Activate the virtual environment:

**Windows PowerShell:**
```powershell
.venv\Scripts\Activate.ps1
```

**macOS/Linux:**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create `backend/.env`:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=your_supported_gemini_model
```

Start the backend:

```bash
uvicorn main:app --reload
```

### Frontend

Open a second terminal:

```bash
cd BriefReady/frontend
npm install
npm run dev
```

Open the Vite URL, usually:

http://localhost:5173

The frontend uses `http://localhost:8000` as its default local backend URL. To configure another backend, create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Restart Vite after changing environment variables.

## 10. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Checks backend availability |
| POST | `/api/analyze` | Analyses the original client request |
| POST | `/api/clarify` | Updates analysis using client answers |

Full interactive documentation: https://briefready-1-jowm.onrender.com/docs

## 11. Testing

The following manual development checks were performed:

- Detailed and vague project requests.
- Missing and ambiguous requirement detection.
- Multi-round clarification updates.
- Empty input validation.
- Long request processing.
- Backend failure handling.
- Professional brief generation.
- Copy and text export functionality.
- Mobile responsiveness using browser device emulation.

These were manual development checks, not a formal independent QA process or user study.

## 12. Privacy and Security

- Gemini API credentials are stored on the backend.
- Secret environment files must never be committed to GitHub.
- Avoid entering passwords, payment information, or sensitive personal data.
- AI-generated requirements and briefs should be reviewed by a human before use.

## 13. Team

**Team Name: Tech Trails**

| Member | Role | Contributions |
|---|---|---|
| **Megh Parikh** | Team Leader | Project development, backend implementation, AI integration, requirements analysis workflow, deployment, testing, and repository management. |
| **Anushka Nayak** | Team Member | Frontend development, UI implementation, styling, animations, feature integration, and interface testing. |

Both members collaborated on developing and improving the BriefReady MVP.

## 14. Future Improvements

- PDF export and improved document formatting.
- Additional project templates.
- More granular requirement validation.
- Secure project history and user accounts.
- Improved collaboration and client approval workflows.

## License

No reuse license has been selected. Unless a license is added to the repository, no permission for reuse is granted by this README.