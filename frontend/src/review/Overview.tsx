import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  Code2,
  MessageCircleQuestion,
  Search,
  Sparkles,
  Terminal,
  UserCheck,
} from "lucide-react";
import { Badge, Button, Card, Page, PageHeader, cn } from "../ui";
import { AuthError, get, type LabSessionRow, type SessionSummary, type StudentRow } from "./api";
import { ChannelTag, CountUp, Skeleton, Spark } from "./bits";
import { clock, dayKey, dayTime, span, TASKS } from "./format";
import { href } from "../routes";

interface WeaknessType {
  type: string;
  count: number;
}

interface WeaknessTask {
  taskId: string;
  total: number;
  withMistake: number;
  topMistake: string;
}

interface WeaknessStudent {
  studentId: string;
  total: number;
  clean: number;
  withMistake: number;
  topMistake: string;
  avgScore: number | null;
  struggling: boolean;
}

interface RecentCheck {
  id: string;
  studentId: string;
  taskId: string;
  language: string;
  codeText: string;
  terminalOutput: string;
  mistakeType: string;
  errorLineId: number | null;
  summary: string;
  score: number | null;
  teacherFeedback: string;
  createdAt: number;
}

interface WeaknessesPayload {
  total: number;
  withMistake: number;
  byType: WeaknessType[];
  byTask: WeaknessTask[];
  byStudent: WeaknessStudent[];
  recent: RecentCheck[];
}

export function Overview({ labId, day, onAuthLost }: { labId?: string; day?: string; onAuthLost: () => void }) {
  const [rows, setRows] = useState<SessionSummary[] | null>(null);
  const [students, setStudents] = useState<StudentRow[] | null>(null);
  const [lab, setLab] = useState<LabSessionRow | null>(null);
  const [weaknesses, setWeaknesses] = useState<WeaknessesPayload | null>(null);
  const [student, setStudent] = useState<string>("all");
  const [filter, setFilter] = useState<"all" | "flagged">("all");
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Teacher AI-assisted code review & grading state
  const [rosterFilter, setRosterFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gradeScore, setGradeScore] = useState<string>("100");
  const [gradeFeedback, setGradeFeedback] = useState<string>("");
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeNotice, setGradeNotice] = useState<string | null>(null);
  const [draftingGrade, setDraftingGrade] = useState(false);
  const [reteachPlan, setReteachPlan] = useState<{
    title: string;
    explanation: string;
    exampleBefore: string;
    exampleAfter: string;
    takeaway: string;
  } | null>(null);
  const [loadingReteach, setLoadingReteach] = useState(false);

  const loadWeaknesses = useCallback(() => {
    fetch("/api/ai/weaknesses")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: WeaknessesPayload | null) => {
        if (!d) return;
        setWeaknesses(d);
        setSelectedId((prev) => {
          if (prev && d.recent.some((item) => item.id === prev)) return prev;
          return d.recent[0]?.id ?? null;
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setRows(null);
    setLab(null);
    setError(null);
    const base = labId ? `/sessions?lab=${encodeURIComponent(labId)}` : "/sessions";
    const calls: Promise<unknown>[] = [
      get<SessionSummary[]>(base).then(setRows),
      get<StudentRow[]>("/students").then(setStudents),
    ];
    if (labId) {
      calls.push(get<LabSessionRow[]>("/labs").then((ls) => setLab(ls.find((l) => l.id === labId) ?? null)));
    }
    loadWeaknesses();
    Promise.all(calls).catch((e) => {
      if (e instanceof AuthError) onAuthLost();
      else setError(e instanceof Error ? e.message : String(e));
    });
  }, [labId, onAuthLost, loadWeaknesses]);

  const studentIds = useMemo(() => {
    const ids = new Set(rows?.map((r) => r.student_id) ?? []);
    return [...ids].sort();
  }, [rows]);

  const filtered = useMemo(() => {
    if (!rows) return null;
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (day && dayKey(r.started_at) !== day) return false;
      if (student !== "all" && r.student_id !== student) return false;
      if (filter === "flagged" && r.episodes.length === 0) return false;
      if (needle) {
        const hay = `${r.student_id} ${r.task_title ?? TASKS[r.task_id] ?? r.task_id}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, student, filter, q, labId, day]);

  const assessed = rows?.filter((r) => r.phase === "assessed") ?? [];
  const withMoments = assessed.filter((r) => r.episodes.length > 0);
  const synthetic = rows?.some((r) => r.synthetic);

  const lastMeta = lab && (day && rows?.length
    ? span(Math.min(...rows.map((r) => r.started_at)), Math.max(...rows.map((r) => r.started_at + r.duration_s)), [rows[0].started_at])
    : span(lab.started_at, lab.ended_at, lab.sittings_at));

  const recentFiltered = useMemo(() => {
    if (!weaknesses) return [];
    if (rosterFilter === "all") return weaknesses.recent;
    return weaknesses.recent.filter((r) => r.studentId === rosterFilter);
  }, [weaknesses, rosterFilter]);

  const activeCheck = useMemo(() => {
    if (!recentFiltered.length) return null;
    return recentFiltered.find((r) => r.id === selectedId) ?? recentFiltered[0];
  }, [recentFiltered, selectedId]);

  useEffect(() => {
    if (!activeCheck) return;
    const suggested = activeCheck.score !== null
      ? activeCheck.score
      : activeCheck.mistakeType === "none"
        ? 100
        : 75;
    setGradeScore(String(suggested));
    setGradeFeedback(activeCheck.teacherFeedback || "");
    setGradeNotice(null);
  }, [activeCheck?.id]);

  async function draftGradeWithAI() {
    if (!activeCheck || draftingGrade) return;
    setDraftingGrade(true);
    setGradeNotice(null);
    try {
      const res = await fetch("/api/ai/draft-grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code_text: activeCheck.codeText,
          terminal_output: activeCheck.terminalOutput,
          mistake_type: activeCheck.mistakeType,
          summary: activeCheck.summary,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || `HTTP ${res.status}`);
      setGradeScore(String(d.suggestedScore));
      setGradeFeedback(d.feedback);
      setGradeNotice("AI draft ready");
    } catch (e) {
      setGradeNotice(e instanceof Error ? e.message : "Failed to draft");
    } finally {
      setDraftingGrade(false);
    }
  }

  async function generateReteachPlan() {
    if (!topWeakness || !weaknesses || loadingReteach) return;
    setLoadingReteach(true);
    try {
      const res = await fetch("/api/ai/reteach-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          top_mistake: topWeakness.type,
          count: topWeakness.count,
          total: weaknesses.total,
        }),
      });
      const d = await res.json();
      if (res.ok) setReteachPlan(d);
    } finally {
      setLoadingReteach(false);
    }
  }

  async function saveGrade() {
    if (!activeCheck) return;
    const parsed = Math.max(0, Math.min(100, Number.parseInt(gradeScore, 10) || 0));
    setSavingGrade(true);
    setGradeNotice(null);
    try {
      const res = await fetch("/api/ai/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeCheck.id,
          score: parsed,
          feedback: gradeFeedback.trim(),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setGradeNotice("Saved");
      loadWeaknesses();
    } catch (e) {
      setGradeNotice(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSavingGrade(false);
    }
  }

  const maxTypeCount = Math.max(1, ...(weaknesses?.byType.map((t) => t.count) ?? [1]));
  const topWeakness = weaknesses?.byType[0] ?? null;

  return (
    <Page wide>
      <PageHeader
        title={lab ? lab.title : "Gemma 4 Insights & Grading"}
        description={lab ? (
          <>{lastMeta} · Class performance, AI weakness heatmap, and assisted code grading.</>
        ) : (
          <>Real-time class weakness heatmap, early-warning student roster, and Gemma 4 assisted code review.</>
        )}
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent">
            <Sparkles className="size-3.5" />
            Gemma 4 Mentor Active
          </span>
        }
      />

      {/* 1. Reteach Alert Banner */}
      {topWeakness && weaknesses && weaknesses.withMistake > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/30 bg-warn/10 px-5 py-3.5 text-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="size-4 shrink-0 text-warn" />
            <div>
              <span className="font-semibold text-text">Reteach Alert:</span>{" "}
              <span className="text-muted">
                Top class bottleneck is <strong className="font-mono text-text">{topWeakness.type}</strong> ({topWeakness.count} occurrences across {weaknesses.total} AI checks).
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="warn" className="font-mono">
              {Math.round((weaknesses.withMistake / Math.max(1, weaknesses.total)) * 100)}% flagged
            </Badge>
            <Button size="sm" variant="secondary" onClick={() => void generateReteachPlan()} disabled={loadingReteach}>
              <Sparkles className="size-3.5" />
              {loadingReteach ? "Drafting..." : "5-Min Mini-Lecture"}
            </Button>
          </div>
        </div>
      )}

      {reteachPlan && (
        <Card className="mb-6 border-accent/30 bg-accent/5 p-5">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-text">
              <Sparkles className="size-4 text-accent" />
              {reteachPlan.title}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setReteachPlan(null)}>Dismiss</Button>
          </div>
          <p className="mb-3 text-xs leading-relaxed text-muted">{reteachPlan.explanation}</p>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-danger/30 bg-surface p-3">
              <span className="mb-1 block text-[10px] font-bold uppercase text-danger">Common Mistake</span>
              <pre className="whitespace-pre-wrap font-mono text-xs text-text">{reteachPlan.exampleBefore}</pre>
            </div>
            <div className="rounded-xl border border-success/30 bg-surface p-3">
              <span className="mb-1 block text-[10px] font-bold uppercase text-success">Clean Fix</span>
              <pre className="whitespace-pre-wrap font-mono text-xs text-text">{reteachPlan.exampleAfter}</pre>
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-accent">Takeaway: {reteachPlan.takeaway}</p>
        </Card>
      )}

      {/* 2. Class Weakness Heatmap + Task Breakdown */}
      {weaknesses && (
        <div className="mb-6 grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-text">Class Weakness Heatmap</h2>
                <p className="text-xs text-muted">Most frequent bug patterns detected by Gemma 4</p>
              </div>
              <Badge tone={weaknesses.withMistake > 0 ? "warn" : "ok"}>
                {weaknesses.withMistake}/{weaknesses.total} flagged
              </Badge>
            </div>
            {weaknesses.byType.length === 0 ? (
              <p className="py-6 text-center text-xs text-faint">No mistakes recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {weaknesses.byType.slice(0, 6).map((item) => {
                  const pct = Math.round((item.count / maxTypeCount) * 100);
                  return (
                    <div key={item.type} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-text">{item.type}</span>
                        <span className="tabular-nums text-muted">{item.count} checks</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-text">Per-Assignment Difficulty</h2>
                <p className="text-xs text-muted">Tasks with the highest mistake rate</p>
              </div>
              <span className="text-xs text-faint">{weaknesses.byTask.length} tasks</span>
            </div>
            {weaknesses.byTask.length === 0 ? (
              <p className="py-6 text-center text-xs text-faint">No task diagnostics yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {weaknesses.byTask.slice(0, 6).map((t) => {
                  const rate = Math.round((t.withMistake / Math.max(1, t.total)) * 100);
                  return (
                    <div key={t.taskId} className="flex items-center justify-between py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text">{TASKS[t.taskId] ?? t.taskId}</p>
                        <p className="text-[11px] text-faint">
                          Top issue: <span className="font-mono text-muted">{t.topMistake}</span>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="tabular-nums text-muted">{t.withMistake}/{t.total}</span>
                        <Badge tone={rate >= 50 ? "danger" : rate > 0 ? "warn" : "ok"}>{rate}%</Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 3. Student Roster & Early-Warning Triage */}
      {weaknesses && weaknesses.byStudent.length > 0 && (
        <Card className="mb-6 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-text">Student Roster &amp; Early-Warning Triage</h2>
              <p className="text-xs text-muted">Click any student to inspect their code submissions and assign grades</p>
            </div>
            {rosterFilter !== "all" && (
              <Button size="sm" variant="ghost" onClick={() => setRosterFilter("all")}>
                Show all students
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-2/60 text-[11px] uppercase tracking-wider text-faint">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Enrollment ID</th>
                  <th className="px-4 py-2.5 font-medium">AI Checks</th>
                  <th className="px-4 py-2.5 font-medium">Clean Rate</th>
                  <th className="px-4 py-2.5 font-medium">Top Weakness</th>
                  <th className="px-4 py-2.5 font-medium">Avg Score</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {weaknesses.byStudent.map((s) => {
                  const cleanRate = Math.round((s.clean / Math.max(1, s.total)) * 100);
                  const active = rosterFilter === s.studentId;
                  return (
                    <tr
                      key={s.studentId}
                      onClick={() => setRosterFilter(active ? "all" : s.studentId)}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-surface-2/70",
                        active && "bg-accent/5"
                      )}
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-text">{s.studentId}</td>
                      <td className="px-4 py-3 tabular-nums text-muted">
                        {s.total} <span className="text-faint">({s.withMistake} bugs)</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-text">{cleanRate}%</td>
                      <td className="px-4 py-3 font-mono text-muted">{s.topMistake}</td>
                      <td className="px-4 py-3 tabular-nums font-medium text-text">
                        {s.avgScore !== null ? `${s.avgScore}/100` : "—"}
                      </td>
                      <td className="px-5 py-3">
                        {s.struggling ? (
                          <Badge tone="danger">Struggling</Badge>
                        ) : (
                          <Badge tone="ok">On Track</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 4. AI-Assisted Code Review & Grading */}
      {weaknesses && weaknesses.recent.length > 0 && (
        <Card className="mb-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <Code2 className="size-4 text-accent" />
              <div>
                <h2 className="text-sm font-semibold text-text">AI-Assisted Code Review &amp; Grading</h2>
                <p className="text-xs text-muted">Inspect Gemma 4 flagged lines, terminal output, and save grades</p>
              </div>
            </div>
            <span className="text-xs text-faint">
              Showing {recentFiltered.length} submission{recentFiltered.length === 1 ? "" : "s"}
              {rosterFilter !== "all" ? ` for ${rosterFilter}` : ""}
            </span>
          </div>

          <div className="grid lg:grid-cols-[300px_1fr]">
            {/* Submission list */}
            <div className="max-h-[460px] divide-y divide-border overflow-y-auto border-b border-border lg:border-b-0 lg:border-r">
              {recentFiltered.map((item) => {
                const isSelected = activeCheck?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-surface-2/70",
                      isSelected && "bg-accent/10"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-text">{item.studentId}</span>
                      {item.score !== null ? (
                        <Badge tone="ok" className="text-[10px]">{item.score}/100</Badge>
                      ) : (
                        <Badge tone={item.mistakeType === "none" ? "ok" : "warn"} className="text-[10px]">
                          {item.mistakeType}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span className="truncate">{TASKS[item.taskId] ?? item.taskId}</span>
                      <span className="font-mono uppercase text-faint">{item.language}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active submission inspector */}
            {activeCheck && (
              <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <UserCheck className="size-4 text-accent" />
                    <span className="font-mono font-semibold text-text">{activeCheck.studentId}</span>
                    <span className="text-faint">·</span>
                    <span className="text-muted">{TASKS[activeCheck.taskId] ?? activeCheck.taskId}</span>
                    <Badge className="font-mono uppercase">{activeCheck.language}</Badge>
                  </div>
                  <Badge tone={activeCheck.mistakeType === "none" ? "ok" : "danger"}>
                    {activeCheck.mistakeType === "none"
                      ? "Clean run"
                      : `${activeCheck.mistakeType}${activeCheck.errorLineId ? ` · line ${activeCheck.errorLineId}` : ""}`}
                  </Badge>
                </div>

                {activeCheck.summary && (
                  <div className="rounded-xl border border-accent/20 bg-accent/5 px-3.5 py-2.5 text-xs text-text">
                    <strong className="font-semibold text-accent">Gemma 4 diagnosis:</strong> {activeCheck.summary}
                  </div>
                )}

                {/* Line-numbered code with error caret */}
                <div className="overflow-x-auto rounded-xl border border-border bg-[#0F172A] p-3 font-mono text-xs text-slate-100">
                  {(activeCheck.codeText || "// No code captured").split("\n").map((line, idx) => {
                    const lineNo = idx + 1;
                    const isErr = activeCheck.errorLineId === lineNo;
                    return (
                      <div key={lineNo}>
                        <div className={cn("flex gap-3 px-1.5 py-0.5", isErr && "rounded bg-red-500/20 text-red-200")}>
                          <span className="w-6 shrink-0 select-none text-right text-slate-500">{lineNo}</span>
                          <span className="whitespace-pre">{line || " "}</span>
                        </div>
                        {isErr && (
                          <div className="flex gap-3 px-1.5 text-[11px] font-semibold text-red-400">
                            <span className="w-6 shrink-0" />
                            <span>^ Gemma 4 flagged this line ({activeCheck.mistakeType})</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activeCheck.terminalOutput && (
                  <div className="rounded-xl border border-border bg-surface-2 px-3.5 py-2.5">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted">
                      <Terminal className="size-3.5" />
                      Terminal Output
                    </div>
                    <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap font-mono text-xs text-text">
                      {activeCheck.terminalOutput}
                    </pre>
                  </div>
                )}

                {/* Grading controls */}
                <div className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-muted">Score (0–100)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={gradeScore}
                        onChange={(e) => setGradeScore(e.target.value)}
                        className="h-9 w-20 rounded-lg border border-border bg-surface px-2.5 font-mono text-sm text-text focus:border-accent focus:outline-none"
                      />
                      <Button size="sm" variant="ghost" onClick={() => setGradeScore("100")}>
                        100
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setGradeScore("75")}>
                        75
                      </Button>
                    </div>
                  </div>
                  <div className="min-w-[200px] flex-1">
                    <label className="mb-1 block text-[11px] font-medium text-muted">Teacher Feedback</label>
                    <input
                      type="text"
                      value={gradeFeedback}
                      onChange={(e) => setGradeFeedback(e.target.value)}
                      placeholder="Optional note for student..."
                      className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-text focus:border-accent focus:outline-none"
                    />
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void draftGradeWithAI()} disabled={draftingGrade} className="h-9 gap-1.5">
                    <Sparkles className="size-3.5" />
                    {draftingGrade ? "Drafting..." : "Draft with Gemma 4"}
                  </Button>
                  <Button size="sm" onClick={saveGrade} disabled={savingGrade} className="h-9 gap-1.5">
                    <Award className="size-3.5" />
                    {savingGrade ? "Saving..." : "Save Grade"}
                  </Button>
                  {gradeNotice && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                      <CheckCircle2 className="size-3.5" />
                      {gradeNotice}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* 5. Session Review List */}
      <Card className="mb-6 grid grid-cols-2 lg:grid-cols-4">
        <Stat label="Sessions" value={rows?.length ?? 0} hint={day ? `recorded on ${day}` : "recorded"} loading={!rows} />
        <Stat label="Students" value={students?.length ?? 0} hint="enrolled" loading={!students} />
        <Stat label="Assessed" value={assessed.length} hint="have a baseline" loading={!rows} />
        <Stat label="Flagged sessions" value={withMoments.length} hint="process signals" tone={withMoments.length > 0 ? "warn" : undefined} loading={!rows} />
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search student or task…"
              className="h-9 rounded-full border border-border bg-surface pl-8 pr-3.5 text-xs text-text placeholder:text-faint focus:border-accent focus:outline-none"
            />
          </div>
          <select
            value={student}
            onChange={(e) => setStudent(e.target.value)}
            className="h-9 rounded-full border border-border bg-surface px-3 text-xs text-text focus:border-accent focus:outline-none"
          >
            <option value="all">All students</option>
            {studentIds.map((id) => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
          <div className="inline-flex rounded-full border border-border bg-surface p-0.5 text-xs">
            {(["all", "flagged"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={cn(
                  "rounded-full px-3 py-1 transition-colors",
                  filter === k ? "bg-accent text-white" : "text-muted hover:text-text"
                )}
              >
                {k === "all" ? "All" : "Flagged"}
              </button>
            ))}
          </div>
        </div>
        {synthetic && (
          <Badge tone="warn">Includes synthetic demo sessions</Badge>
        )}
      </div>

      {error && (
        <Card className="mb-4 border-danger/40 bg-danger/5 p-4 text-xs text-danger">{error}</Card>
      )}

      <Card className="overflow-hidden">
        <div className="hidden border-b border-border bg-surface-2/60 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-faint lg:grid lg:grid-cols-[1.1fr_1.2fr_0.7fr_11rem_1.6fr_1.5rem] lg:gap-x-4">
          <span>Student</span>
          <span>Task</span>
          <span>Duration</span>
          <span>Activity</span>
          <span>Signals</span>
          <span />
        </div>
        <div className="divide-y divide-border">
          {!filtered ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-faint">No sessions match this filter.</div>
          ) : (
            filtered.map((r) => <Row key={r.id} r={r} />)
          )}
        </div>
      </Card>
    </Page>
  );
}

function Stat({ label, value, hint, tone, loading }: { label: string; value: number; hint: string; tone?: "warn"; loading: boolean }) {
  return (
    <div className="border-border px-5 py-4 max-lg:[&:nth-child(2n)]:border-l max-lg:[&:nth-child(n+3)]:border-t lg:[&:nth-child(n+2)]:border-l">
      <p className="text-xs font-medium text-muted">{label}</p>
      {loading ? <Skeleton className="mt-2 h-8 w-12" /> : (
        <p className={cn("mt-1 text-2xl font-semibold tracking-tight tabular-nums", tone === "warn" ? "text-warn" : "text-text")}><CountUp to={value} /></p>
      )}
      <p className="mt-0.5 text-xs text-faint">{hint}</p>
    </div>
  );
}

function Row({ r }: { r: SessionSummary }) {
  return (
    <a href={href.session(r.id)}
      className="group grid items-center gap-x-4 gap-y-2 px-5 py-3.5 border-l-2 border-transparent transition-[border-color,transform,box-shadow] duration-150 hover:border-border-strong lg:grid-cols-[1.1fr_1.2fr_0.7fr_11rem_1.6fr_1.5rem]">
      <span className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-full font-mono text-[11px] font-semibold text-muted">{r.student_id.slice(-2)}</span>
        <span className="font-mono text-sm font-medium text-text">{r.student_id}</span>
        {r.phase === "baseline" && <Badge className="h-5 px-2 text-[11px]">baseline</Badge>}
        {r.context === "competition" && <Badge tone="warn" className="h-5 px-2 text-[11px]">competition</Badge>}
      </span>
      <span className="text-sm">
        <span className="text-text">{r.task_title ?? TASKS[r.task_id] ?? r.task_id}</span>
        <span className="block text-xs text-faint">{dayTime(r.started_at)}</span>
      </span>
      <span className="font-mono text-sm tabular-nums text-muted">{clock(r.duration_s)}</span>
      <span>{r.baseline === "ready" ? <Spark spark={r.spark} /> : <span className="text-xs text-faint">waiting for baseline</span>}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        {r.episodes.length === 0 ? (
          <span className="text-xs text-faint">{r.baseline === "ready" ? "Nothing stood out" : "—"}</span>
        ) : r.episodes.map((e, i) => (
          <span key={i} className="inline-flex items-center gap-1.5 rounded-md border border-warn/30 px-2 py-0.5">
            <MessageCircleQuestion className="size-3 text-warn" />
            <ChannelTag channel={e.channel} />
            <span className="font-mono text-[11px] text-muted">~{clock(e.switch_est)}</span>
          </span>
        ))}
      </span>
      <ChevronRight className="hidden size-4 text-faint group-hover:text-text lg:block" />
    </a>
  );
}
