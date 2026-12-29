"""Gemma 4 AI Coding Mentor & Weakness Analytics for CaretLab IDE."""

from __future__ import annotations

import asyncio
import json
import os
import re
import time
import uuid
from collections import defaultdict, deque
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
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

_RATE_LIMIT_WINDOW_S = 60.0
_RATE_LIMIT_MAX_CALLS = 20
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
_genai_client = None
_genai_key: str = ""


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
    session_id: str = Field(default="", max_length=120)
    student_id: str = Field(default="guest", max_length=120)


class GradeRequest(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    score: int = Field(..., ge=0, le=100)
    feedback: str = Field(default="", max_length=1_000)


class QualityReviewRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=30_000)
    language: str = Field(default="python", max_length=32)
    task_title: str = Field(default="", max_length=200)
    task_prompt: str = Field(default="", max_length=4_000)
    session_id: str = Field(default="", max_length=120)
    student_id: str = Field(default="guest", max_length=120)


class MicroDrillRequest(BaseModel):
    student_id: str = Field(..., min_length=1, max_length=120)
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
                        lab_id TEXT,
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
                    "ALTER TABLE ai_checks ADD COLUMN IF NOT EXISTS lab_id TEXT",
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
                lab_id TEXT,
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
            "ALTER TABLE ai_checks ADD COLUMN lab_id TEXT",
            "ALTER TABLE ai_checks ADD COLUMN code_text TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE ai_checks ADD COLUMN terminal_output TEXT NOT NULL DEFAULT ''",
            "ALTER TABLE ai_checks ADD COLUMN score INTEGER",
            "ALTER TABLE ai_checks ADD COLUMN teacher_feedback TEXT NOT NULL DEFAULT ''",
        ):
            try:
                conn.execute(col)
            except Exception:
                pass
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_ai_checks_created ON ai_checks(created_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_ai_checks_student ON ai_checks(student_id, created_at DESC)"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS ai_drills (
                id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL,
                title TEXT NOT NULL,
                prompt TEXT NOT NULL,
                starter_code TEXT NOT NULL,
                sample_input TEXT NOT NULL DEFAULT '',
                language TEXT NOT NULL,
                created_at REAL NOT NULL
            )
            """
        )
        conn.commit()


def get_drill(db, drill_id: str, student_id: str) -> Optional[dict]:
    with db.connect() as conn:
        row = conn.execute(
            "SELECT * FROM ai_drills WHERE id = ? AND student_id = ?",
            (drill_id, student_id),
        ).fetchone()
    return dict(row) if row else None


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


def _get_client(api_key: str):
    global _genai_client, _genai_key
    if _genai_client is None or _genai_key != api_key:
        from google import genai
        from google.genai import types

        _genai_client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=20_000),
        )
        _genai_key = api_key
    return _genai_client


def _is_transient_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return any(tok in msg for tok in ("429", "500", "503", "unavailable", "timeout", "deadline"))


async def _call_gemma(prompt: str, json_mode: bool) -> tuple[str, str, int]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise HTTPException(500, "GEMINI_API_KEY is not configured on the server.")

    from google.genai import types

    client = _get_client(api_key)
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
        text = await asyncio.to_thread(_try_model, active)
    except Exception as exc:
        if not _is_transient_error(exc):
            raise
        await asyncio.sleep(0.8)
        active = GEMMA_MODELS[1]
        try:
            text = await asyncio.to_thread(_try_model, active)
        except Exception as exc2:
            if not _is_transient_error(exc2):
                raise
            await asyncio.sleep(1.0)
            active = GEMMA_MODELS[0]
            text = await asyncio.to_thread(_try_model, active)

    ms = int((time.time() - started) * 1000)
    return text, active, ms


def _check_rate_limit(key: str) -> None:
    now = time.time()
    q = _rate_buckets[key]
    while q and now - q[0] > _RATE_LIMIT_WINDOW_S:
        q.popleft()
    if len(q) >= _RATE_LIMIT_MAX_CALLS:
        raise HTTPException(429, "Too many AI requests. Please wait a moment and try again.")
    q.append(now)


def _is_teacher(auth, request: Request) -> bool:
    return bool(auth.token_ok(request) or auth.previewer(request))


def _resolve_student_and_check_ai_allowed(
    db, auth, request: Request, req_student_id: str, session_id: str
) -> tuple[str, Optional[str], bool]:
    """Resolve authenticated student_id, enforce exam/competition AI lock, and return (sid, lab_id, is_preview)."""
    user = auth.current(request)
    is_teacher = _is_teacher(auth, request)
    if auth.cfg.google and not user and not is_teacher:
        raise HTTPException(401, "Sign in required to use the AI mentor.")

    sid = (user or {}).get("student_id") or req_student_id or "guest"
    if user and user.get("role") == "student" and req_student_id and req_student_id != sid:
        sid = user["student_id"]

    lab_id: Optional[str] = None
    is_preview = False

    with db.connect() as conn:
        if not is_teacher:
            active_exam = conn.execute(
                "SELECT id FROM exam_attempts WHERE student_id = ? AND state = 'in' LIMIT 1",
                (sid,),
            ).fetchone()
            if active_exam:
                raise HTTPException(403, "AI mentor is disabled during Exam Mode.")

        if session_id:
            sess = conn.execute(
                "SELECT lab_id, exam_attempt_id, context FROM sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            if sess:
                lab_id = sess["lab_id"]
                is_preview = sess["context"] == "preview"
                if sess["exam_attempt_id"] and not is_teacher:
                    raise HTTPException(403, "AI mentor is disabled during Exam Mode.")
                if lab_id and not is_teacher:
                    lab = conn.execute(
                        "SELECT kind FROM labs WHERE id = ?", (lab_id,)
                    ).fetchone()
                    if lab and lab["kind"] == "competition":
                        raise HTTPException(403, "AI mentor is disabled during competitions.")

    return sid, lab_id, is_preview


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
    async def ai_diagnose(req: DiagnoseRequest, request: Request) -> dict:
        student_id, lab_id, is_preview = _resolve_student_and_check_ai_allowed(
            db, auth, request, req.student_id, req.session_id
        )
        _check_rate_limit(student_id)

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
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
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
            if isinstance(raw_err, int) and not isinstance(raw_err, bool) and 1 <= raw_err <= line_count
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

        if not is_preview:
            rec_id = str(uuid.uuid4())
            now_ts = time.time()
            with db.connect() as conn:
                conn.execute(
                    """
                    INSERT INTO ai_checks (
                        id, student_id, session_id, lab_id, task_id, language,
                        code_text, terminal_output, mistake_type, error_line_id,
                        summary, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        rec_id,
                        student_id,
                        req.session_id,
                        lab_id,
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
            dsn = _pg_dsn()
            if dsn:
                try:
                    import psycopg
                    with psycopg.connect(dsn) as conn:
                        conn.execute(
                            """
                            INSERT INTO ai_checks (
                                id, student_id, session_id, lab_id, task_id, language,
                                code_text, terminal_output, mistake_type, error_line_id,
                                summary, created_at
                            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                            """,
                            (
                                rec_id,
                                student_id,
                                req.session_id,
                                lab_id,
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
    async def ai_chat(req: ChatRequest, request: Request) -> dict:
        student_id, _, _ = _resolve_student_and_check_ai_allowed(
            db, auth, request, req.student_id, req.session_id
        )
        _check_rate_limit(student_id)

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
            reply, model, ms = await _call_gemma(prompt, json_mode=False)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                503, f"Gemma 4 is temporarily busy. Please try again. ({exc})"
            ) from exc

        return {"reply": reply.strip(), "model": model, "ms": ms}

    @r.get("/weaknesses", dependencies=[Depends(auth.require_teacher)])
    def ai_weaknesses(request: Request) -> dict:
        allowed_labs = auth.lab_ids(request)
        where_sql = ""
        params: tuple = ()
        if allowed_labs is not None:
            if not allowed_labs:
                return {"total": 0, "withMistake": 0, "byType": [], "byTask": [], "byStudent": [], "recent": []}
            marks = ",".join("?" * len(allowed_labs))
            where_sql = f"WHERE (lab_id IN ({marks}) OR lab_id IS NULL)"
            params = tuple(allowed_labs)

        with db.connect() as conn:
            counts = conn.execute(
                f"SELECT COUNT(*) AS total, SUM(CASE WHEN mistake_type != 'none' THEN 1 ELSE 0 END) AS with_m FROM ai_checks {where_sql}",
                params,
            ).fetchone()
            total = int(counts["total"] or 0)
            with_mistake = int(counts["with_m"] or 0)

            type_rows = conn.execute(
                f"""
                SELECT mistake_type AS type, COUNT(*) AS count
                FROM ai_checks {where_sql + (' AND' if where_sql else 'WHERE')} mistake_type != 'none'
                GROUP BY mistake_type ORDER BY count DESC
                """,
                params,
            ).fetchall()
            sorted_types = [{"type": r["type"], "count": int(r["count"])} for r in type_rows]

            tk_rows = conn.execute(
                f"""
                SELECT COALESCE(NULLIF(task_id, ''), 'free') AS tid,
                       COUNT(*) AS total,
                       SUM(CASE WHEN mistake_type != 'none' THEN 1 ELSE 0 END) AS with_m
                FROM ai_checks {where_sql}
                GROUP BY tid ORDER BY with_m DESC
                """,
                params,
            ).fetchall()
            tk_top_rows = conn.execute(
                f"""
                SELECT COALESCE(NULLIF(task_id, ''), 'free') AS tid, mistake_type, COUNT(*) AS c
                FROM ai_checks {where_sql + (' AND' if where_sql else 'WHERE')} mistake_type != 'none'
                GROUP BY tid, mistake_type ORDER BY c DESC
                """,
                params,
            ).fetchall()
            top_by_task: dict[str, str] = {}
            for r_top in tk_top_rows:
                top_by_task.setdefault(r_top["tid"], r_top["mistake_type"])
            task_rows = [
                {
                    "taskId": r_tk["tid"],
                    "total": int(r_tk["total"]),
                    "withMistake": int(r_tk["with_m"] or 0),
                    "topMistake": top_by_task.get(r_tk["tid"], "none"),
                }
                for r_tk in tk_rows
            ]

            st_rows = conn.execute(
                f"""
                SELECT student_id,
                       COUNT(*) AS total,
                       SUM(CASE WHEN mistake_type = 'none' THEN 1 ELSE 0 END) AS clean,
                       SUM(CASE WHEN mistake_type != 'none' THEN 1 ELSE 0 END) AS with_m,
                       AVG(score) AS avg_score
                FROM ai_checks {where_sql}
                GROUP BY student_id ORDER BY with_m DESC
                """,
                params,
            ).fetchall()
            st_top_rows = conn.execute(
                f"""
                SELECT student_id, mistake_type, COUNT(*) AS c
                FROM ai_checks {where_sql + (' AND' if where_sql else 'WHERE')} mistake_type != 'none'
                GROUP BY student_id, mistake_type ORDER BY c DESC
                """,
                params,
            ).fetchall()
            top_by_student: dict[str, str] = {}
            for r_st in st_top_rows:
                top_by_student.setdefault(r_st["student_id"], r_st["mistake_type"])
            student_rows = []
            for r_s in st_rows:
                clean_n = int(r_s["clean"] or 0)
                with_m_n = int(r_s["with_m"] or 0)
                student_rows.append(
                    {
                        "studentId": r_s["student_id"],
                        "total": int(r_s["total"]),
                        "clean": clean_n,
                        "withMistake": with_m_n,
                        "topMistake": top_by_student.get(r_s["student_id"], "none"),
                        "avgScore": round(r_s["avg_score"]) if r_s["avg_score"] is not None else None,
                        "struggling": with_m_n >= 3 and clean_n == 0,
                    }
                )

            recent_rows = conn.execute(
                f"""
                SELECT id, student_id, task_id, language, code_text, terminal_output,
                       mistake_type, error_line_id, summary, score, teacher_feedback, created_at
                FROM ai_checks {where_sql}
                ORDER BY created_at DESC LIMIT 50
                """,
                params,
            ).fetchall()
            recent = [
                {
                    "id": row["id"],
                    "studentId": row["student_id"],
                    "taskId": row["task_id"] or "free",
                    "language": row["language"],
                    "codeText": row["code_text"] or "",
                    "terminalOutput": row["terminal_output"] or "",
                    "mistakeType": row["mistake_type"],
                    "errorLineId": row["error_line_id"],
                    "summary": row["summary"],
                    "score": row["score"],
                    "teacherFeedback": row["teacher_feedback"] or "",
                    "createdAt": row["created_at"],
                }
                for row in recent_rows
            ]

        return {
            "total": total,
            "withMistake": with_mistake,
            "byType": sorted_types,
            "byTask": task_rows,
            "byStudent": student_rows,
            "recent": recent,
        }

    @r.post("/grade", dependencies=[Depends(auth.require_teacher)])
    def ai_grade(req: GradeRequest, request: Request) -> dict:
        with db.connect() as conn:
            row = conn.execute("SELECT lab_id FROM ai_checks WHERE id = ?", (req.id,)).fetchone()
            if row is None:
                raise HTTPException(404, "Submission not found.")
            if row["lab_id"]:
                auth.check_lab(request, row["lab_id"])
            conn.execute(
                "UPDATE ai_checks SET score = ?, teacher_feedback = ? WHERE id = ?",
                (req.score, req.feedback.strip(), req.id),
            )
            conn.commit()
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
        return {"ok": True}

    @r.get("/progress/{student_id}")
    def student_progress(student_id: str, request: Request) -> dict:
        if not _is_teacher(auth, request):
            auth.own_student(request, student_id)
        with db.connect() as conn:
            rows = conn.execute(
                """
                SELECT id, task_id, language, mistake_type, error_line_id, summary, score, teacher_feedback, created_at
                FROM ai_checks
                WHERE student_id = ?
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
                        "score": row["score"],
                        "teacherFeedback": row["teacher_feedback"] or "",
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
    async def ai_review_quality(req: QualityReviewRequest, request: Request) -> dict:
        student_id, _, _ = _resolve_student_and_check_ai_allowed(
            db, auth, request, req.student_id, req.session_id
        )
        _check_rate_limit(student_id)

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
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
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
    async def ai_micro_drill(req: MicroDrillRequest, request: Request) -> dict:
        if not _is_teacher(auth, request):
            auth.own_student(request, req.student_id)
        _check_rate_limit(req.student_id)

        weakness = req.weakness if req.weakness and req.weakness != "none" else "edge-case logic"
        prompt = f"""Create a focused 5-minute {req.language} coding micro-drill for a student whose top weakness is "{weakness}".
Keep it short, clear, and practical. Include starterCode with a small TODO or intentional bug to fix.
Return only JSON:
{{"title":"short title","prompt":"2-3 sentence exercise description with expected output","starterCode":"...","sampleInput":"","hint":"1 conceptual tip"}}"""
        try:
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc

        drill_id = f"drill-{uuid.uuid4().hex[:8]}"
        title = str(data.get("title", f"{weakness.title()} Micro-Drill"))
        hint = str(data.get("hint", ""))
        full_prompt = str(data.get("prompt", "")) + (f"\n\nGemma Hint: {hint}" if hint else "")
        starter_code = str(data.get("starterCode", ""))
        sample_input = str(data.get("sampleInput", ""))

        with db.connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_drills (id, student_id, title, prompt, starter_code, sample_input, language, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (drill_id, req.student_id, title, full_prompt, starter_code, sample_input, req.language, time.time()),
            )
            conn.commit()

        return {
            "id": drill_id,
            "title": title,
            "prompt": full_prompt,
            "starterCode": starter_code,
            "sampleInput": sample_input,
            "hint": hint,
            "language": req.language,
            "model": model,
            "ms": ms,
        }

    @r.post("/generate-lab-question", dependencies=[Depends(auth.require_teacher)])
    async def ai_generate_lab_question(req: GenerateQuestionRequest) -> dict:
        prompt = f"""Generate a {req.difficulty} {req.language} lab question about "{req.topic}".
Include:
- title (short, 2-5 words)
- prompt (clear problem statement with input/output format)
- starter_code (minimal skeleton in {req.language})
- sample_input (one example stdin)
- tests (2 items, each with "stdin" and "expected" stdout)
Return only JSON:
{{"title":"...","prompt":"...","starter_code":"...","sample_input":"...","tests":[{{"stdin":"...","expected":"..."}}]}}"""
        try:
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        raw_tests = data.get("tests") if isinstance(data.get("tests"), list) else []
        tests = [
            {
                "name": str(t.get("name") or f"Test {idx + 1}"),
                "stdin": str(t.get("stdin") if t.get("stdin") is not None else t.get("input", "")),
                "expected": str(t.get("expected", "")),
                "hidden": False,
                "compare": "text",
            }
            for idx, t in enumerate(raw_tests[:3])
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

    @r.post("/draft-grade", dependencies=[Depends(auth.require_teacher)])
    async def ai_draft_grade(req: DraftGradeRequest) -> dict:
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
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        raw_score = data.get("suggestedScore", 80)
        m_score = re.search(r"\d+", str(raw_score))
        score = max(0, min(100, int(m_score.group()) if m_score else 80))
        return {
            "suggestedScore": score,
            "feedback": str(data.get("feedback", "")),
            "model": model,
            "ms": ms,
        }

    @r.post("/reteach-plan", dependencies=[Depends(auth.require_teacher)])
    async def ai_reteach_plan(req: ReteachPlanRequest) -> dict:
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
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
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

    @r.post("/process-summary", dependencies=[Depends(auth.require_teacher)])
    async def ai_process_summary(req: ProcessSummaryRequest) -> dict:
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
            raw_text, model, ms = await _call_gemma(prompt, json_mode=True)
            data = json.loads(_extract_json_object(raw_text))
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(503, f"Gemma 4 is temporarily busy. ({exc})") from exc
        return {"narrative": str(data.get("narrative", "")), "model": model, "ms": ms}

    return r
