"""Gemma 4 AI Coding Mentor & Weakness Analytics for Scribelab."""

from __future__ import annotations

import json
import os
import time
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

GEMMA_MODELS = ("gemma-4-26b-a4b-it", "gemma-4-31b-it")
VALID_MISTAKE_TYPES = {
    "syntax",
    "off-by-one",
    "logic",
    "null-check",
    "scope",
    "recursion",
    "other",
    "none",
}


class DiagnoseRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=30_000)
    language: str = Field(default="python", max_length=32)
    terminal_output: str = Field(default="", max_length=10_000)
    task_id: str = Field(default="", max_length=120)
    task_title: str = Field(default="", max_length=200)
    task_prompt: str = Field(default="", max_length=4_000)
    session_id: str = Field(default="", max_length=120)
    student_id: str = Field(default="guest", max_length=120)


class ChatRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=30_000)
    language: str = Field(default="python", max_length=32)
    terminal_output: str = Field(default="", max_length=10_000)
    question: str = Field(..., min_length=1, max_length=1_500)


class GradeRequest(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    score: int = Field(..., ge=0, le=100)
    feedback: str = Field(default="", max_length=1_000)


class QualityReviewRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=30_000)
    language: str = Field(default="python", max_length=32)
    task_title: str = Field(default="", max_length=200)
    task_prompt: str = Field(default="", max_length=4_000)


class MicroDrillRequest(BaseModel):
    student_id: str = Field(default="guest", max_length=120)
    language: str = Field(default="python", max_length=32)
    weakness: str = Field(default="logic", max_length=64)


class GenerateQuestionRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    language: str = Field(default="python", max_length=32)
    difficulty: str = Field(default="beginner", max_length=32)


class DraftGradeRequest(BaseModel):
    code_text: str = Field(default="", max_length=30_000)
    terminal_output: str = Field(default="", max_length=10_000)
    mistake_type: str = Field(default="none", max_length=64)
    summary: str = Field(default="", max_length=1_000)


class ReteachPlanRequest(BaseModel):
    top_mistake: str = Field(..., min_length=1, max_length=64)
    count: int = Field(default=1, ge=1)
    total: int = Field(default=1, ge=1)


class ProcessSummaryRequest(BaseModel):
    student_id: str = Field(default="", max_length=120)
    task_title: str = Field(default="", max_length=200)
    duration_s: float = Field(default=0, ge=0)
    n_events: int = Field(default=0, ge=0)
    episodes: list[str] = Field(default_factory=list)


def _pg_dsn() -> str:
    return os.environ.get("CARETLAB_PG_DSN", "").strip()


def ensure_schema(db) -> None:
    dsn = _pg_dsn()
    if dsn:
        try:
            import psycopg
            with psycopg.connect(dsn) as conn:
                conn.execute(
                    """
                    CREATE TABLE IF NOT EXISTS ai_checks (
                        id TEXT PRIMARY KEY,
                        student_id TEXT NOT NULL,
                        session_id TEXT NOT NULL,
                        task_id TEXT NOT NULL,
                        language TEXT NOT NULL,
                        code_text TEXT NOT NULL DEFAULT '',
                        terminal_output TEXT NOT NULL DEFAULT '',
                        mistake_type TEXT NOT NULL,
                        error_line_id INTEGER,
                        summary TEXT NOT NULL,
                        score INTEGER,
                        teacher_feedback TEXT NOT NULL DEFAULT '',
                        created_at DOUBLE PRECISION NOT NULL
                    )
                    """
                )
                for col in (
                    "ALTER TABLE ai_checks ADD COLUMN IF NOT EXISTS code_text TEXT NOT NULL DEFAULT ''",
                    "ALTER TABLE ai_checks ADD COLUMN IF NOT EXISTS terminal_output TEXT NOT NULL DEFAULT ''",
                    "ALTER TABLE ai_checks ADD COLUMN IF NOT EXISTS score INTEGER",
                    "ALTER TABLE ai_checks ADD COLUMN IF NOT EXISTS teacher_feedback TEXT NOT NULL DEFAULT ''",
                ):
                    conn.execute(col)
                conn.commit()
        except Exception:
            pass
    with db.connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_checks (
                id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL,
                session_id TEXT NOT NULL,
                task_id TEXT NOT NULL,
                language TEXT NOT NULL,
                code_text TEXT NOT NULL DEFAULT '',
                terminal_output TEXT NOT NULL DEFAULT '',
                mistake_type TEXT NOT NULL,
                error_line_id INTEGER,
                summary TEXT NOT NULL,
                score INTEGER,
                teacher_feedback TEXT NOT NULL DEFAULT '',
                created_at REAL NOT NULL
            )
            """
        )
        for col in (
            "ALTER TABLE ai_checks ADD COLUMN code_text TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE ai_checks ADD COLUMN terminal_output TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE ai_checks ADD COLUMN score INTEGER",
            "ALTER TABLE ai_checks ADD COLUMN teacher_feedback TEXT NOT NULL DEFAULT ''",
        ):
            try:
                conn.execute(col)
            except Exception:
                pass
        conn.commit()


def _number_lines(code: str) -> str:
    return "\n".join(f"{i + 1}: {line}" for i, line in enumerate(code.splitlines()))


def _extract_json_object(raw: str) -> str:
    start = raw.find("{")
    if start == -1:
        raise ValueError("No JSON object in model response")
    depth = 0
    in_string = False
    escaped = False
    for i in range(start, len(raw)):
        ch = raw[i]
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return raw[start : i + 1]
    raise ValueError("Unterminated JSON object in model response")


def _call_gemma(prompt: str, json_mode: bool) -> tuple[str, str, int]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(500, "GEMINI_API_KEY is not configured on the server.")

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    started = time.time()

    def _invoke(model: str, structured: bool) -> str:
        cfg_kwargs: dict = {"temperature": 0}
        if structured:
            if json_mode:
                cfg_kwargs["response_mime_type"] = "application/json"
            cfg_kwargs["thinking_config"] = types.ThinkingConfig(
                thinking_level=types.ThinkingLevel.MINIMAL
            )
        resp = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(**cfg_kwargs),
        )
        if not resp.text:
            raise RuntimeError(f"Empty response from {model}")
        return resp.text

    def _try_model(model: str) -> str:
        try:
            return _invoke(model, True)
        except Exception as exc:
            msg = str(exc)
            if "400" in msg or "INVALID_ARGUMENT" in msg:
                return _invoke(model, False)
            raise

    active = GEMMA_MODELS[0]
    try:
        text = _try_model(active)
    except Exception:
        time.sleep(0.9)
        active = GEMMA_MODELS[1]
        try:
            text = _try_model(active)
        except Exception:
            time.sleep(1.2)
            active = GEMMA_MODELS[0]
            text = _try_model(active)

    ms = int((time.time() - started) * 1000)
    return text, active, ms


def router(db, auth) -> APIRouter:
    r = APIRouter(prefix="/api/ai", tags=["ai"])

    @r.get("/health")
    def ai_health() -> dict:
        key_ok = bool(os.environ.get("GEMINI_API_KEY", "").strip())
        pg_ok = False
        dsn = _pg_dsn()
        if dsn:
            try:
                import psycopg
                with psycopg.connect(dsn, connect_timeout=2) as conn:
                    conn.execute("SELECT 1")
                pg_ok = True
            except Exception:
                pg_ok = False
        return {
            "ok": True,
            "models": list(GEMMA_MODELS),
            "keyConfigured": key_ok,
            "postgresDocker": pg_ok,
        }

    @r.post("/diagnose")
    def ai_diagnose(req: DiagnoseRequest, request: Request) -> dict:
        numbered = _number_lines(req.code)
        prob_block = (
            f"\nProblem ({req.task_title}):\n{req.task_prompt[:1500]}\n"
            if req.task_prompt.strip()
            else ""
        )
        term_block = (
            f"\nTerminal output:\n{req.terminal_output[:2000]}\n"
            if req.terminal_output.strip()
            else ""
        )

        prompt = f"""You are a patient coding mentor checking a student's {req.language} code.
Find the FIRST line (1-indexed) that has a syntax error, runtime bug, or logic mistake.
Do NOT rewrite the whole program. Give 3 progressive Socratic hints:
1) Where to look (without giving the fix)
2) The programming concept or rule that was broken
3) A clear conceptual step or pseudocode description of how to fix that line (do NOT output copy-pasteable code)
If the code is correct and has no bugs, errorLineId is null, mistakeType is "none", and hints is [].
mistakeType must be one of: "syntax", "off-by-one", "logic", "null-check", "scope", "recursion", "other", "none".
{prob_block}{term_block}
Student code:
{numbered}

Return only JSON:
{{"errorLineId":3,"mistakeType":"off-by-one","hints":["...","...","..."],"summary":"one short sentence"}}"""

        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                503, f"Gemma 4 is temporarily busy. Please try again. ({exc})"
            ) from exc

        line_count = len(req.code.splitlines())
        raw_err = data.get("errorLineId")
        err_line: Optional[int] = (
            int(raw_err)
            if isinstance(raw_err, int) and 1 <= raw_err <= line_count
            else None
        )
        raw_type = str(data.get("mistakeType", "other")).lower()
        if err_line is None:
            mistake_type = "none"
        elif raw_type in VALID_MISTAKE_TYPES and raw_type != "none":
            mistake_type = raw_type
        else:
            mistake_type = "other"

        raw_hints = data.get("hints") if isinstance(data.get("hints"), list) else []
        hints = [str(h) for h in raw_hints[:3]] if err_line is not None else []
        summary = str(data.get("summary", "Checked your code."))

        user = auth.current(request)
        student_id = (user or {}).get("student_id") or req.student_id or "guest"

        rec_id = str(uuid.uuid4())
        now_ts = time.time()
        dsn = _pg_dsn()
        if dsn:
            try:
                import psycopg
                with psycopg.connect(dsn) as conn:
                    conn.execute(
                        """
                        INSERT INTO ai_checks (
                            id, student_id, session_id, task_id, language,
                            code_text, terminal_output, mistake_type, error_line_id,
                            summary, created_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            rec_id,
                            student_id,
                            req.session_id,
                            req.task_id,
                            req.language,
                            req.code,
                            req.terminal_output,
                            mistake_type,
                            err_line,
                            summary,
                            now_ts,
                        ),
                    )
                    conn.commit()
            except Exception:
                pass

        try:
            with db.connect() as conn:
                conn.execute(
                    """
                    INSERT INTO ai_checks (
                        id, student_id, session_id, task_id, language,
                        code_text, terminal_output, mistake_type, error_line_id,
                        summary, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        rec_id,
                        student_id,
                        req.session_id,
                        req.task_id,
                        req.language,
                        req.code,
                        req.terminal_output,
                        mistake_type,
                        err_line,
                        summary,
                        now_ts,
                    ),
                )
                conn.commit()
        except Exception:
            pass

        return {
            "errorLineId": err_line,
            "mistakeType": mistake_type,
            "hints": hints,
            "summary": summary,
            "model": model,
            "ms": ms,
        }

    @r.post("/chat")
    def ai_chat(req: ChatRequest) -> dict:
        numbered = _number_lines(req.code)
        term_block = (
            f"\nTerminal output:\n{req.terminal_output[:2000]}\n"
            if req.terminal_output.strip()
            else ""
        )
        prompt = f"""You are Gemma, a Socratic coding mentor inside a student's IDE.
Answer concisely in 2-4 helpful sentences. Reference line numbers when useful and guide them conceptually.
NEVER output complete copy-pasteable code blocks or full solutions, even if the student asks for them—explain the logic or syntax rule so they write the code themselves.

Language: {req.language}{term_block}
Student code:
{numbered}

Student question:
{req.question}"""

        try:
            reply, model, ms = _call_gemma(prompt, json_mode=False)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                503, f"Gemma 4 is temporarily busy. Please try again. ({exc})"
            ) from exc

        return {"reply": reply.strip(), "model": model, "ms": ms}

    @r.get("/weaknesses")
    def ai_weaknesses() -> dict:
        with db.connect() as conn:
            rows = conn.execute(
                """
                SELECT id, student_id, session_id, task_id, language,
                       code_text, terminal_output, mistake_type, error_line_id,
                       summary, score, teacher_feedback, created_at
                FROM ai_checks
                ORDER BY created_at DESC
                LIMIT 200
                """
            ).fetchall()

        total = len(rows)
        with_mistake = 0
        by_type: dict[str, int] = {}
        by_task: dict[str, dict] = {}
        by_student: dict[str, dict] = {}
        recent = []

        for row in rows:
            m = row["mistake_type"]
            sid = row["student_id"]
            tid = row["task_id"] or "free"
            if m != "none":
                with_mistake += 1
                by_type[m] = by_type.get(m, 0) + 1

            tk = by_task.setdefault(tid, {"taskId": tid, "total": 0, "withMistake": 0, "mistakes": {}})
            tk["total"] += 1
            if m != "none":
                tk["withMistake"] += 1
                tk["mistakes"][m] = tk["mistakes"].get(m, 0) + 1

            st = by_student.setdefault(
                sid,
                {"studentId": sid, "total": 0, "clean": 0, "withMistake": 0, "scoreSum": 0, "graded": 0, "mistakes": {}},
            )
            st["total"] += 1
            if m == "none":
                st["clean"] += 1
            else:
                st["withMistake"] += 1
                st["mistakes"][m] = st["mistakes"].get(m, 0) + 1
            if row["score"] is not None:
                st["scoreSum"] += row["score"]
                st["graded"] += 1

            if len(recent) < 50:
                recent.append(
                    {
                        "id": row["id"],
                        "studentId": sid,
                        "taskId": tid,
                        "language": row["language"],
                        "codeText": row["code_text"] or "",
                        "terminalOutput": row["terminal_output"] or "",
                        "mistakeType": m,
                        "errorLineId": row["error_line_id"],
                        "summary": row["summary"],
                        "score": row["score"],
                        "teacherFeedback": row["teacher_feedback"] or "",
                        "createdAt": row["created_at"],
                    }
                )

        sorted_types = [
            {"type": k, "count": v}
            for k, v in sorted(by_type.items(), key=lambda item: -item[1])
        ]
        task_rows = []
        for tk in sorted(by_task.values(), key=lambda x: -x["withMistake"]):
            top_m = max(tk["mistakes"].items(), key=lambda kv: kv[1])[0] if tk["mistakes"] else "none"
            task_rows.append(
                {"taskId": tk["taskId"], "total": tk["total"], "withMistake": tk["withMistake"], "topMistake": top_m}
            )

        student_rows = []
        for st in by_student.values():
            top_m = (
                max(st["mistakes"].items(), key=lambda item: item[1])[0]
                if st["mistakes"]
                else "none"
            )
            avg_score = round(st["scoreSum"] / st["graded"]) if st["graded"] > 0 else None
            struggling = st["withMistake"] >= 3 and st["clean"] == 0
            student_rows.append(
                {
                    "studentId": st["studentId"],
                    "total": st["total"],
                    "clean": st["clean"],
                    "withMistake": st["withMistake"],
                    "topMistake": top_m,
                    "avgScore": avg_score,
                    "struggling": struggling,
                }
            )

        return {
            "total": total,
            "withMistake": with_mistake,
            "byType": sorted_types,
            "byTask": task_rows,
            "byStudent": student_rows,
            "recent": recent,
        }

    @r.post("/grade")
    def ai_grade(req: GradeRequest) -> dict:
        dsn = _pg_dsn()
        if dsn:
            try:
                import psycopg
                with psycopg.connect(dsn) as conn:
                    conn.execute(
                        "UPDATE ai_checks SET score = %s, teacher_feedback = %s WHERE id = %s",
                        (req.score, req.feedback.strip(), req.id),
                    )
                    conn.commit()
            except Exception:
                pass
        with db.connect() as conn:
            cur = conn.execute(
                "UPDATE ai_checks SET score = ?, teacher_feedback = ? WHERE id = ?",
                (req.score, req.feedback.strip(), req.id),
            )
            conn.commit()
            if cur.rowcount == 0:
                raise HTTPException(404, "Submission not found.")
        return {"ok": True}

    @r.get("/progress/{student_id}")
    def student_progress(student_id: str) -> dict:
        with db.connect() as conn:
            rows = conn.execute(
                """
                SELECT id, student_id, session_id, task_id, language,
                       mistake_type, error_line_id, summary, created_at
                FROM ai_checks
                WHERE UPPER(student_id) = UPPER(?)
                ORDER BY created_at DESC
                LIMIT 100
                """,
                (student_id,),
            ).fetchall()

        total = len(rows)
        clean = 0
        with_mistake = 0
        by_type: dict[str, int] = {}
        by_lang: dict[str, dict] = {}
        recent = []

        for row in rows:
            m = row["mistake_type"]
            lang = row["language"] or "python"
            lg = by_lang.setdefault(lang, {"language": lang, "checks": 0, "clean": 0})
            lg["checks"] += 1
            if m == "none":
                clean += 1
                lg["clean"] += 1
            else:
                with_mistake += 1
                by_type[m] = by_type.get(m, 0) + 1

            if len(recent) < 12:
                recent.append(
                    {
                        "id": row["id"],
                        "taskId": row["task_id"],
                        "language": lang,
                        "mistakeType": m,
                        "errorLineId": row["error_line_id"],
                        "summary": row["summary"],
                        "createdAt": row["created_at"],
                    }
                )

        sorted_types = [
            {"type": k, "count": v}
            for k, v in sorted(by_type.items(), key=lambda item: -item[1])
        ]
        top_weakness = sorted_types[0]["type"] if sorted_types else "none"
        accuracy = round((clean / total) * 100) if total > 0 else 100

        return {
            "totalChecks": total,
            "cleanSolves": clean,
            "withMistake": with_mistake,
            "accuracyPct": accuracy,
            "topWeakness": top_weakness,
            "byType": sorted_types,
            "byLanguage": list(by_lang.values()),
            "recent": recent,
        }

    @r.post("/review-quality")
    def ai_review_quality(req: QualityReviewRequest) -> dict:
        prompt = f"""You are a senior engineer reviewing a student's {req.language} code for quality and efficiency.
Do NOT output full rewritten code blocks. Give:
- timeComplexity (e.g. "O(n)")
- spaceComplexity (e.g. "O(1)")
- suggestions: 2 or 3 short conceptual tips on readability, edge cases, or efficiency.

Task: {req.task_title}
Code:
{_number_lines(req.code)}

Return only JSON:
{{"timeComplexity":"O(...)","spaceComplexity":"O(...)","suggestions":["...","..."]}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        return {
            "timeComplexity": str(data.get("timeComplexity", "O(n)")),
            "spaceComplexity": str(data.get("spaceComplexity", "O(1)")),
            "suggestions": [str(s) for s in (data.get("suggestions") or [])[:3]],
            "model": model,
            "ms": ms,
        }

    @r.post("/micro-drill")
    def ai_micro_drill(req: MicroDrillRequest) -> dict:
        weakness = req.weakness if req.weakness and req.weakness != "none" else "edge-case logic"
        prompt = f"""Create a focused 5-minute {req.language} coding micro-drill for a student whose top weakness is "{weakness}".
Keep it short, clear, and practical. Include starterCode with a small TODO or intentional bug to fix.
Return only JSON:
{{"title":"short title","prompt":"2-3 sentence exercise description with expected output","starterCode":"...","sampleInput":"","hint":"1 conceptual tip"}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        return {
            "id": f"drill-{uuid.uuid4().hex[:8]}",
            "title": str(data.get("title", f"{weakness.title()} Micro-Drill")),
            "prompt": str(data.get("prompt", "")),
            "starterCode": str(data.get("starterCode", "")),
            "sampleInput": str(data.get("sampleInput", "")),
            "hint": str(data.get("hint", "")),
            "language": req.language,
            "model": model,
            "ms": ms,
        }

    @r.post("/generate-lab-question")
    def ai_generate_lab_question(req: GenerateQuestionRequest) -> dict:
        prompt = f"""Generate a {req.difficulty} {req.language} lab question about "{req.topic}".
Include:
- title (short, 2-5 words)
- prompt (clear problem statement with input/output format)
- starter_code (minimal skeleton in {req.language})
- sample_input (one example stdin)
- tests (2 items, each with "input" and "expected" stdout)
Return only JSON:
{{"title":"...","prompt":"...","starter_code":"...","sample_input":"...","tests":[{{"input":"...","expected":"..."}}]}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        raw_tests = data.get("tests") if isinstance(data.get("tests"), list) else []
        tests = [
            {"input": str(t.get("input", "")), "expected": str(t.get("expected", ""))}
            for t in raw_tests[:3]
            if isinstance(t, dict)
        ]
        return {
            "title": str(data.get("title", req.topic[:40])),
            "prompt": str(data.get("prompt", "")),
            "starter_code": str(data.get("starter_code", "")),
            "sample_input": str(data.get("sample_input", "")),
            "tests": tests,
            "model": model,
            "ms": ms,
        }

    @r.post("/draft-grade")
    def ai_draft_grade(req: DraftGradeRequest) -> dict:
        prompt = f"""You are assisting a programming teacher grading a student's submission.
Based on the code, terminal output, and Gemma diagnosis, suggest a fair score (0-100) and a constructive 1-2 sentence teacher feedback note.
Mistake type: {req.mistake_type}
Diagnosis: {req.summary}
Terminal output: {req.terminal_output[:1000]}
Code:
{req.code_text[:4000]}

Return only JSON:
{{"suggestedScore":85,"feedback":"..."}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        score = max(0, min(100, int(data.get("suggestedScore", 80))))
        return {
            "suggestedScore": score,
            "feedback": str(data.get("feedback", "")),
            "model": model,
            "ms": ms,
        }

    @r.post("/reteach-plan")
    def ai_reteach_plan(req: ReteachPlanRequest) -> dict:
        prompt = f"""A coding class is struggling with "{req.top_mistake}" bugs ({req.count} out of {req.total} AI checks flagged).
Create a concise 5-minute mini-lecture for the teacher to present on screen:
- title: short slide title
- explanation: 2 sentences explaining why this bug happens
- exampleBefore: short buggy 2-3 line snippet
- exampleAfter: short fixed 2-3 line snippet
- takeaway: 1-sentence rule of thumb for students
Return only JSON:
{{"title":"...","explanation":"...","exampleBefore":"...","exampleAfter":"...","takeaway":"..."}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        return {
            "title": str(data.get("title", f"Fixing {req.top_mistake} bugs")),
            "explanation": str(data.get("explanation", "")),
            "exampleBefore": str(data.get("exampleBefore", "")),
            "exampleAfter": str(data.get("exampleAfter", "")),
            "takeaway": str(data.get("takeaway", "")),
            "model": model,
            "ms": ms,
        }

    @r.post("/process-summary")
    def ai_process_summary(req: ProcessSummaryRequest) -> dict:
        ep = ", ".join(req.episodes) if req.episodes else "no unusual process alarms"
        prompt = f"""Summarize this student's coding session for a teacher in 2 clear sentences.
Student: {req.student_id}
Task: {req.task_title}
Duration: {int(req.duration_s)} seconds
Keystroke/edit events: {req.n_events}
Process signals: {ep}
Return only JSON:
{{"narrative":"..."}}"""
        try:
            raw_text, model, ms = _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        return {"narrative": str(data.get("narrative", "")), "model": model, "ms": ms}

    return r
