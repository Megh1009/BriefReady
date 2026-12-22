
import json
import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="BriefReady API", version="0.3.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://briefready-frontend-iota.vercel.app",
    ],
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


KeyField = Literal[
    "Project type",
    "Target audience",
    "Features and functionality",
    "Pages or deliverables",
    "Design preferences",
    "Content responsibility",
    "Deadline",
    "Technical requirements"
]


class KeyDetail(BaseModel):
    name: KeyField
    status: Status
    evidence: str = ""
    explanation: str = ""


class AnalysisResult(BaseModel):
    confirmed: list[Requirement] = Field(default_factory=list)
    unclear: list[Requirement] = Field(default_factory=list)
    missing: list[Requirement] = Field(default_factory=list)
    questions: list[str] = Field(default_factory=list)
    choice_cards: list[ChoiceCard] = Field(default_factory=list)
    key_details: list[KeyDetail] = Field(default_factory=list)
    brief: str = ""
    checklist: list[str] = Field(default_factory=list)
    confirmed_key_details: int = 0
    total_key_details: int = 8


class ClarifyRequest(BaseModel):
    original_request: str = Field(min_length=10, max_length=12000)
    previous_analysis: AnalysisResult
    client_answers: dict[str, str]


class ClarifyResult(AnalysisResult):
    updated: bool = True


class AnalyzeRequest(BaseModel):
    request_text: str = Field(min_length=10, max_length=12000)


SYSTEM_PROMPT = """
You are BriefReady, a careful project-requirements analyst.
Analyse one informal client project request.

Return a structured AnalysisResult.

RULES:

1. Never invent facts, dates, features, budgets,
   pages, platforms, or responsibilities.

2. Confirmed means explicitly stated and sufficiently specific.

3. Unclear means mentioned but vague, subjective,
   or underspecified.

4. Missing means not stated at all.
   Do not fabricate evidence for missing items.

5. Evidence for confirmed and unclear must be copied
   verbatim as a contiguous substring from the source.
   Keep it short.

6. Consider project goal, users, deliverables, features,
   platform, content/data, design, constraints, budget,
   deadline, and acceptance criteria.

7. Ask concise, useful questions, prioritised by impact
   on scope, cost, timeline, or deliverables.

8. Choice cards are suggestions only.
   They are never approved requirements.

9. Readiness counts only explicitly confirmed key details,
   out of 8.

10. Return exactly 8 key_details, one for each field.
    Never omit or duplicate a field.

11. Use only these exact field names:
    - Project type
    - Target audience
    - Features and functionality
    - Pages or deliverables
    - Design preferences
    - Content responsibility
    - Deadline
    - Technical requirements

12. Classify every field as confirmed, unclear, or missing.

13. Confirmed and unclear must have exact evidence
    from the source.

14. Missing must have empty evidence.

15. Only confirmed key_details count towards readiness.

16. total_key_details must always be 8.

17. The brief must use only explicitly confirmed information.
    Mark unresolved fields as "To be confirmed".

18. Format the brief as a professional, client-ready document using
    clear section headings and blank lines. Use this structure:
    PROJECT OVERVIEW
    OBJECTIVES
    SCOPE AND DELIVERABLES
    DESIGN AND USER EXPERIENCE
    CONTENT AND RESPONSIBILITIES
    TECHNICAL REQUIREMENTS
    TIMELINE
    OPEN ITEMS
    Include only relevant facts under each heading. Use concise sentences
    and bullets where helpful. Do not invent objectives or details.
    Under OPEN ITEMS, list unresolved details as "To be confirmed".

19. Checklist items must be grounded in the source.
    Unresolved items must say "To be confirmed".
"""


def get_gemini_client():
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is missing. Add it to backend/.env."
        )

    return genai.Client(api_key=api_key)


def generate_analysis(prompt: str) -> AnalysisResult:
    client = get_gemini_client()

    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=AnalysisResult,
            temperature=0.1,
        ),
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response.")

    return AnalysisResult.model_validate_json(response.text)


def validate_evidence(data: dict, source: str) -> dict:
    """Validate evidence and calculate readiness using eight unique fields."""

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

    fields = [
        "Project type",
        "Target audience",
        "Features and functionality",
        "Pages or deliverables",
        "Design preferences",
        "Content responsibility",
        "Deadline",
        "Technical requirements"
    ]

    received = {
        item["name"]: item
        for item in data.get("key_details", [])
        if item.get("name") in fields
    }

    validated_details = []

    for field in fields:
        item = received.get(field)

        if item is None:
            item = {
                "name": field,
                "status": "missing",
                "evidence": "",
                "explanation": "Not specified in the supplied request."
            }

        status = item.get("status", "missing")
        evidence = item.get("evidence", "")

        if status not in ("confirmed", "unclear", "missing"):
            status = "missing"

        if status in ("confirmed", "unclear"):
            if not evidence or evidence not in source:
                status = "missing"
                evidence = ""

        if status == "missing":
            evidence = ""

        item["status"] = status
        item["evidence"] = evidence

        validated_details.append(item)

    data["key_details"] = validated_details

    data["confirmed_key_details"] = sum(
        1
        for item in validated_details
        if item["status"] == "confirmed"
    )

    data["total_key_details"] = 8

    return data


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "BriefReady API"
    }


@app.post("/api/analyze", response_model=AnalysisResult)
def analyze(payload: AnalyzeRequest):

    try:
        prompt = f"""
{SYSTEM_PROMPT}

Analyse the following client project request.

<client_request>
{payload.request_text}
</client_request>
"""

        result = generate_analysis(prompt)

        validated_data = validate_evidence(
            result.model_dump(),
            payload.request_text
        )

        return AnalysisResult.model_validate(validated_data)

    except HTTPException:
        raise

    except Exception as exc:
        print(f"Gemini analysis error: {type(exc).__name__}: {exc}")

        raise HTTPException(
            status_code=502,
            detail="Gemini analysis failed. Check API configuration and try again."
        )


@app.post("/api/clarify", response_model=ClarifyResult)
def clarify(payload: ClarifyRequest):

    try:
        previous = payload.previous_analysis.model_dump()

        # Evidence may only come from the original request or actual client answers.
        combined_source = (
            payload.original_request
            + "\\n"
            + "\\n".join(payload.client_answers.values())
        )

        prompt = f"""
{SYSTEM_PROMPT}

You are updating an existing BriefReady analysis.

ORIGINAL CLIENT REQUEST:
{payload.original_request}

PREVIOUS ANALYSIS:
{json.dumps(previous, ensure_ascii=False)}

CLIENT ANSWERS:
{json.dumps(payload.client_answers, ensure_ascii=False)}

TASK:
Update the previous analysis using the client's new answers.

CLARIFICATION RULES:
1. Preserve every previously confirmed requirement unless explicitly corrected.
2. Treat supplied answer text as new information from the client.
3. Use answers to resolve relevant unclear and missing fields.
4. Do not treat the wording of a question as evidence. Only the original request
   and actual client answer text are valid evidence.
5. For every newly confirmed or unclear detail, copy a short exact substring
   from the original request or one of the client's answer values.
6. Never invent details or infer additional requirements beyond what the client said.
7. Return exactly eight unique key_details using the required field names.
8. Recalculate confirmed_key_details based only on confirmed key_details.
9. Update the brief and checklist using the newly provided information. Keep the brief in the professional multi-section format required by the system instructions.
10. Keep unanswered or still-ambiguous fields marked "To be confirmed".
11. Generate only useful remaining clarification questions.
12. Choice cards must address genuine ambiguity, not facts already clear in the request.

Return the complete updated AnalysisResult.
"""

        updated = generate_analysis(prompt)

        data = validate_evidence(
            updated.model_dump(),
            combined_source
        )

        result = AnalysisResult.model_validate(data)

        return ClarifyResult(
            **result.model_dump(),
            updated=True
        )

    except HTTPException:
        raise

    except Exception as exc:
        print(f"Gemini clarification error: {type(exc).__name__}: {exc}")

        raise HTTPException(
            status_code=502,
            detail="Clarification failed. Check Gemini configuration and try again."
        )
