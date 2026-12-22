import json
import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="BriefReady API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Status = Literal["confirmed", "unclear", "missing"]

class Requirement(BaseModel):
    requirement: str
    status: Status
    evidence: str = ""
    explanation: str = ""

class ChoiceCard(BaseModel):
    vague_phrase: str
    options: list[str] = Field(default_factory=list)

class AnalysisResult(BaseModel):
    confirmed: list[Requirement] = Field(default_factory=list)
    unclear: list[Requirement] = Field(default_factory=list)
    missing: list[Requirement] = Field(default_factory=list)
    questions: list[str] = Field(default_factory=list)
    choice_cards: list[ChoiceCard] = Field(default_factory=list)
    brief: str = ""
    checklist: list[str] = Field(default_factory=list)
    confirmed_key_details: int = 0
    total_key_details: int = 8

class AnalyzeRequest(BaseModel):
    request_text: str = Field(min_length=10, max_length=12000)

SYSTEM_PROMPT = """You are BriefReady, a careful project-requirements analyst. Analyse one informal client project request.
Return ONLY valid JSON with this exact shape:
{
 "confirmed": [{"requirement":"...","status":"confirmed","evidence":"exact substring from source","explanation":"..."}],
 "unclear": [{"requirement":"...","status":"unclear","evidence":"exact substring from source","explanation":"what is ambiguous"}],
 "missing": [{"requirement":"...","status":"missing","evidence":"","explanation":"why this decision matters"}],
 "questions": ["prioritised client question"],
 "choice_cards": [{"vague_phrase":"exact phrase from source","options":["plain-language option 1","plain-language option 2","Something else"]}],
 "brief": "short draft brief using ONLY explicitly confirmed information; mark unresolved fields To be confirmed",
 "checklist": ["deliverable or decision grounded in the source; unresolved items must say To be confirmed"],
 "confirmed_key_details": 0,
 "total_key_details": 8
}
Rules:
- Never invent facts, dates, features, budgets, pages, platforms, or responsibilities.
- Confirmed means explicitly stated and sufficiently specific.
- Unclear means mentioned but vague, subjective, or underspecified.
- Missing means not stated at all. Do not fabricate evidence for missing items.
- Evidence for confirmed and unclear must be copied verbatim as a contiguous substring from the user's request. Keep it short.
- Consider project goal, users, deliverables/features, platform, content/data, design, constraints/budget, deadline/acceptance criteria.
- Ask concise, useful questions, prioritised by impact on scope, cost, timeline, or deliverables.
- Choice cards are suggestions only, never approved requirements.
- The readiness count should count only explicitly confirmed key details, out of 8.
"""


def demo_analysis(source: str) -> dict:
    """Transparent offline fallback; not represented as LLM analysis."""
    lower = source.lower()
    confirmed, unclear, missing = [], [], []
    known_terms = [
        ("Project type", ["website", "web app", "mobile app", "application", "e-commerce", "ecommerce"]),
        ("Payment functionality", ["payment", "checkout", "pay online"]),
        ("Brand or business context", ["brand", "business", "company", "portfolio"]),
        ("Audience", ["customers", "students", "users", "clients"]),
    ]
    for label, terms in known_terms:
        found = next((t for t in terms if t in lower), None)
        if found:
            start = lower.find(found)
            evidence = source[start:start + len(found)]
            confirmed.append({"requirement": label, "status": "confirmed", "evidence": evidence, "explanation": "Explicitly mentioned in the request."})
    vague_terms = ["modern", "simple", "premium", "beautiful", "user-friendly", "quickly", "asap", "soon", "all necessary features"]
    for term in vague_terms:
        if term in lower:
            start = lower.find(term)
            evidence = source[start:start + len(term)]
            unclear.append({"requirement": f"Clarify '{evidence}'", "status": "unclear", "evidence": evidence, "explanation": "This expression can have multiple interpretations."})
    missing_labels = ["Number of pages or screens", "Content and data responsibility", "Acceptance criteria", "Specific deadline"]
    for label in missing_labels:
        if label == "Specific deadline" and any(x in lower for x in ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "2026", "2027"]):
            continue
        missing.append({"requirement": label, "status": "missing", "evidence": "", "explanation": "Not specified in the supplied request."})
    questions = [
        "What are the essential pages or screens and features for the first release?",
        "Who will provide the text, images, and other content?",
        "What date or time window should the project target?",
        "How will you decide that the project is complete and acceptable?",
    ]
    cards = [{"vague_phrase": x["evidence"], "options": ["Describe a specific preference", "Share an example or reference", "Something else"]} for x in unclear[:3]]
    total = 8
    count = min(len(confirmed), total)
    brief = "Project: " + (", ".join(x["requirement"] for x in confirmed) if confirmed else "To be confirmed") + ".\nUnresolved scope, design, content, and delivery details: To be confirmed."
    return {"confirmed": confirmed, "unclear": unclear, "missing": missing, "questions": questions, "choice_cards": cards, "brief": brief, "checklist": [x["requirement"] for x in confirmed] + ["Confirm unresolved requirements before estimating or starting development."], "confirmed_key_details": count, "total_key_details": total}


def validate_evidence(data: dict, source: str) -> dict:
    """Remove any confirmed/unclear item whose evidence is not literally present."""
    for bucket in ("confirmed", "unclear"):
        valid = []
        for item in data.get(bucket, []):
            evidence = item.get("evidence", "")
            if evidence and evidence in source:
                item["status"] = bucket
                valid.append(item)
        data[bucket] = valid
    for item in data.get("missing", []):
        item["status"] = "missing"
        item["evidence"] = ""
    data["confirmed_key_details"] = min(len(data.get("confirmed", [])), 8)
    data["total_key_details"] = 8
    return data

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "BriefReady API"}

@app.post("/api/analyze", response_model=AnalysisResult)
def analyze(payload: AnalyzeRequest):
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        # Demo fallback allows the team to test the full UI before configuring an LLM key.
        return demo_analysis(payload.request_text)
    try:
        client = OpenAI(
            api_key=api_key,
            base_url=os.getenv("OPENAI_BASE_URL") or None,
        )
        response = client.chat.completions.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": payload.request_text},
            ],
            temperature=0.1,
        )
        raw = response.choices[0].message.content or "{}"
        data = validate_evidence(json.loads(raw), payload.request_text)
        return AnalysisResult.model_validate(data)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"AI analysis failed. Check API configuration and try again. ({type(exc).__name__})") from exc
