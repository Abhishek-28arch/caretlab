import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Award,
  CheckCircle2,
  ChevronRight,
  Code2,
  Lock,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { api, type Lab, type Task } from "../api";
import { Badge, LiveDot, Spinner, cn } from "../ui";
import { LearnCard } from "../learn/Learn";
import { SandboxLabs } from "./SandboxLabs";

type LangKey = "all" | "python" | "javascript" | "cpp" | "java";

interface ProgressData {
  totalChecks: number;
  cleanSolves: number;
  withMistake: number;
  accuracyPct: number;
  topWeakness: string;
  byType: Array<{ type: string; count: number }>;
  byLanguage: Array<{ language: string; checks: number; clean: number }>;
  recent: Array<{
    id: string;
    taskId: string;
    language: string;
    mistakeType: string;
    errorLineId: number | null;
    summary: string;
    createdAt: number;
  }>;
}

const LANG_META: Array<{ id: Exclude<LangKey, "all">; label: string; tag: string }> = [
  { id: "python", label: "Python", tag: ".py" },
  { id: "javascript", label: "JavaScript", tag: ".js" },
  { id: "cpp", label: "C++", tag: ".cpp" },
  { id: "java", label: "Java", tag: ".java" },
];

export function Tasks({
  studentId,
  onPick,
  onOpenLab,
  onCompetition,
  onLearn,
  onSandbox,
}: {
  studentId: string;
  onPick: (task: Task) => Promise<void>;
  onOpenLab: (lab: Lab, start: number) => Promise<void>;
  onCompetition: (labId: string, exam?: boolean) => void;
  onLearn: () => void;
  onSandbox: (labId: string, exam?: boolean) => void;
}) {
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [labs, setLabs] = useState<Lab[]>([]);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [langFilter, setLangFilter] = useState<LangKey>("all");
  const [drillBusy, setDrillBusy] = useState(false);
  const [drillLang, setDrillLang] = useState<"python" | "cpp" | "java" | "javascript">("python");

  async function launchMicroDrill() {
    if (drillBusy) return;
    setDrillBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ai/micro-drill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: studentId,
          language: drillLang,
          weakness: progress?.topWeakness ?? "logic",
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.detail || "Could not generate drill.");
      const drillTask: Task = {
        id: d.id,
        title: d.title,
        prompt: `${d.prompt}\n\nGemma Hint: ${d.hint}`,
        starter_code: d.starterCode,
        sample_input: d.sampleInput || "",
        language: drillLang,
      };
      await onPick(drillTask);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate micro-drill.");
    } finally {
      setDrillBusy(false);
    }
  }

  useEffect(() => {
    Promise.all([
      api<Task[]>("/api/tasks"),
      api<Lab[]>(`/api/students/${encodeURIComponent(studentId)}/labs`),
      fetch(`/api/ai/progress/${encodeURIComponent(studentId)}`)
        .then((r) => (r.ok ? (r.json() as Promise<ProgressData>) : null))
        .catch(() => null),
    ]).then(
      ([t, l, p]) => {
        setLabs(l);
        setTasks(t);
        setProgress(p);
      },
      (e) => setError((e as Error).message),
    );
  }, [studentId]);

  const pick = async (t: Task, lab?: Lab, start = 0) => {
    if (opening) return;
    setOpening(t.id);
    try {
      await (lab ? onOpenLab(lab, start) : onPick(t));
    } catch (e) {
      setError((e as Error).message);
      setOpening(null);
    }
  };

  const regular = labs.filter((l) => l.kind !== "competition");
  const comps = labs.filter(
    (l) => l.kind === "competition" && l.state && l.state in COMP_STATE,
  );

  const groupedByLang = useMemo(() => {
    if (!tasks) return [];
    const groups = LANG_META.map((meta) => ({
      ...meta,
      items: tasks.filter((t) => (t.language ?? "python") === meta.id),
    })).filter((g) => g.items.length > 0);
    if (langFilter === "all") return groups;
    return groups.filter((g) => g.id === langFilter);
  }, [tasks, langFilter]);

  const labDoneCount = regular.reduce(
    (n, l) => n + l.questions.filter((q) => q.submitted).length,
    0,
  );
  const labTotalCount = regular.reduce((n, l) => n + l.questions.length, 0);

  return (
    <div className="w-full max-w-[1140px] pb-12">
      {/* Progress Tracking Hero */}
      <header className="mb-6 rounded-3xl border border-border bg-surface px-7 py-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-muted">
              {greeting()},{" "}
              <span className="font-mono font-semibold text-accent">
                {studentId}
              </span>
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-text sm:text-3xl">
              Your coding progress,{" "}
              <em
                className="italic text-accent"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                made clear.
              </em>
            </h1>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-4 py-1.5 text-xs font-semibold text-accent">
            <Sparkles className="size-3.5" />
            Live Gemma 4 Tracking
          </div>
        </div>
      </header>

      {error && (
        <p className="mb-6 rounded-2xl border border-danger/40 bg-surface px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Progress Stat Cards */}
      <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Gemma 4 Checks</span>
            <Activity className="size-4 text-accent" />
          </div>
          <div className="mt-2 text-3xl font-bold text-text">
            {progress?.totalChecks ?? 0}
          </div>
          <p className="mt-1 text-xs text-muted">
            {progress?.cleanSolves ?? 0} mistake-free
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Clean Solve Rate</span>
            <CheckCircle2 className="size-4 text-success" />
          </div>
          <div className="mt-2 text-3xl font-bold text-text">
            {progress && progress.totalChecks > 0
              ? `${progress.accuracyPct}%`
              : "—"}
          </div>
          <p className="mt-1 text-xs text-muted">
            {progress && progress.totalChecks > 0
              ? "Zero-bug submissions"
              : "Run Hint / Debug to track"}
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Top Focus Area</span>
            <Target className="size-4 text-danger" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-text">
            {progress?.topWeakness ?? "none"}
          </div>
          <p className="mt-1 text-xs text-muted">
            {progress && progress.withMistake > 0
              ? `${progress.withMistake} bugs flagged by Gemma`
              : "No recurring bugs yet"}
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted">
            <span>Assigned Labs</span>
            <Award className="size-4 text-accent" />
          </div>
          <div className="mt-2 text-3xl font-bold text-text">
            {labTotalCount > 0 ? `${labDoneCount}/${labTotalCount}` : "0"}
          </div>
          <p className="mt-1 text-xs text-muted">
            {regular.length > 0
              ? `${regular.length} assigned lab(s)`
              : "Practice tracks open below"}
          </p>
        </div>
      </section>

      {/* Adaptive AI Micro-Drill Banner */}
      <section className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-accent/30 bg-accent/5 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-accent-fg">
            <Sparkles className="size-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-text">
              Adaptive 5-Min AI Micro-Drill
            </h2>
            <p className="text-xs text-muted">
              {progress && progress.topWeakness !== "none"
                ? `Targets your top weakness (${progress.topWeakness}) with a custom Gemma 4 coding exercise.`
                : "Generate a quick personalized coding warm-up with Gemma 4."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={drillLang}
            onChange={(e) => setDrillLang(e.target.value as typeof drillLang)}
            className="h-9 rounded-full border border-border bg-surface px-3 text-xs font-medium text-text focus:border-accent focus:outline-none"
          >
            <option value="python">Python</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
            <option value="javascript">JavaScript</option>
          </select>
          <button
            type="button"
            onClick={() => void launchMicroDrill()}
            disabled={drillBusy}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-bold text-accent-fg shadow-sm transition hover:bg-accent-hover disabled:opacity-60"
          >
            <Sparkles className="size-3.5" />
            {drillBusy ? "Generating..." : "Generate AI Drill"}
          </button>
        </div>
      </section>

      {/* Language Mastery & Recent AI Diagnostics */}
      <section className="mb-10 grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-base font-bold text-text">Language Mastery</h2>
          <p className="mt-0.5 text-xs text-muted">
            Clean solves vs. total Gemma 4 checks per language.
          </p>

          <div className="mt-5 space-y-4">
            {LANG_META.map((lang) => {
              const stat = progress?.byLanguage.find(
                (l) => l.language === lang.id,
              );
              const checks = stat?.checks ?? 0;
              const clean = stat?.clean ?? 0;
              const pct = checks > 0 ? Math.round((clean / checks) * 100) : 0;
              return (
                <div key={lang.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-text">
                      {lang.label}{" "}
                      <span className="font-mono text-muted">({lang.tag})</span>
                    </span>
                    <span className="font-mono text-muted">
                      {checks > 0 ? `${clean}/${checks} clean (${pct}%)` : "Not started"}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="text-base font-bold text-text">
            Recent Gemma 4 Feedback
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Your latest code checks synced with the Teacher Weakness Dashboard.
          </p>

          {!progress || progress.recent.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface-2 px-4 py-8 text-center text-xs text-muted">
              No AI checks recorded yet. Open any language lab below and click{" "}
              <strong className="text-text">Hint / Debug</strong> to start tracking your progress.
            </div>
          ) : (
            <ul className="mt-4 max-h-64 divide-y divide-border overflow-y-auto pr-1">
              {progress.recent.map((item) => (
                <li key={item.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-text">
                      {item.taskId} · {item.language}
                    </span>
                    <Badge
                      tone={item.mistakeType === "none" ? "success" : "danger"}
                    >
                      {item.mistakeType === "none"
                        ? "Clean"
                        : `Line ${item.errorLineId ?? "?"} · ${item.mistakeType}`}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-1 text-muted">{item.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {!tasks && !error && (
        <div className="mt-6 flex justify-center text-muted">
          <Spinner className="size-5" />
        </div>
      )}

      {/* Teacher-Assigned Labs */}
      {tasks && regular.length > 0 && (
        <section className="mb-10">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-text">Assigned Class Labs</h2>
              <p className="text-xs text-muted">
                Labs opened by your instructor for your class or enrollment ID.
              </p>
            </div>
            <Badge tone="accent">{regular.length} active</Badge>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {regular.map((lab) => (
              <div
                key={lab.id}
                className="flex flex-col justify-between rounded-3xl border border-border bg-surface p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-text">{lab.title}</h3>
                    {lab.draft ? (
                      <Badge tone="warn">Draft</Badge>
                    ) : (
                      <Badge tone="success">Open</Badge>
                    )}
                  </div>
                  {lab.description && (
                    <p className="mt-1 text-xs text-muted">{lab.description}</p>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {lab.questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      disabled={opening !== null}
                      onClick={() => void pick(q, lab, idx)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-accent-fg disabled:opacity-50"
                    >
                      <Code2 className="size-3.5" />
                      {q.title}
                      <ChevronRight className="size-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Competitions */}
      {tasks && comps.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-3 text-base font-bold text-text">Competitions</h2>
          <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
            {comps.map((lab) => (
              <CompetitionRow
                key={lab.id}
                lab={lab}
                onOpen={() => onCompetition(lab.id, lab.exam)}
              />
            ))}
          </ul>
        </section>
      )}

      {tasks && (
        <SandboxLabs
          studentId={studentId}
          onOpen={(lab) => onSandbox(lab.id, lab.exam)}
        />
      )}

      {/* Language-Organized Practice Labs */}
      {tasks && (
        <section className="mt-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-text">
                Practice Labs by Language
              </h2>
              <p className="text-xs text-muted">
                Pick a lab to open the VS Code-style editor, terminal, and Gemma 4 AI mentor.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-full border border-border bg-surface p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setLangFilter("all")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                  langFilter === "all"
                    ? "bg-accent text-accent-fg"
                    : "text-muted hover:text-text",
                )}
              >
                All ({tasks.length})
              </button>
              {LANG_META.map((m) => {
                const count = tasks.filter(
                  (t) => (t.language ?? "python") === m.id,
                ).length;
                if (count === 0) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setLangFilter(m.id)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                      langFilter === m.id
                        ? "bg-accent text-accent-fg"
                        : "text-muted hover:text-text",
                    )}
                  >
                    {m.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-5 overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
            <LearnCard onOpen={onLearn} />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {groupedByLang.map((group) => (
              <div
                key={group.id}
                className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-border bg-surface-2 px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-fg">
                      {group.tag}
                    </span>
                    <h3 className="text-sm font-bold text-text">{group.label}</h3>
                  </div>
                  <span className="font-mono text-xs text-muted">
                    {group.items.length} labs
                  </span>
                </div>

                <ul className="divide-y divide-border">
                  {group.items.map((t) => (
                    <li key={t.id}>
                      <button
                        onClick={() => void pick(t)}
                        disabled={!!opening}
                        className="group flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition hover:bg-surface-2 disabled:cursor-wait"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-full border border-accent/30 text-accent">
                          {opening === t.id ? (
                            <Spinner className="size-3.5" />
                          ) : (
                            <Code2 className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <strong className="block text-sm font-semibold text-text">
                            {t.title}
                          </strong>
                          <span className="line-clamp-1 text-xs text-muted">
                            {t.prompt}
                          </span>
                        </span>
                        <Badge>
                          {t.starter_code ? "Starter" : "Blank"}
                        </Badge>
                        <ChevronRight className="size-4 shrink-0 text-faint group-hover:text-accent" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function greeting(h = new Date().getHours()) {
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const COMP_STATE = {
  waiting: { label: "Lobby open", tone: "accent" as const, cta: "Join the lobby" },
  live: { label: "Live now", tone: "success" as const, cta: "Enter" },
  ended: { label: "Finished", tone: "neutral" as const, cta: "See results" },
};

function CompetitionRow({ lab, onOpen }: { lab: Lab; onOpen: () => void }) {
  const st = COMP_STATE[lab.state ?? "waiting"];
  return (
    <li>
      <button
        onClick={onOpen}
        className="group flex w-full items-center gap-4 px-6 py-4 text-left transition hover:bg-surface-2"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/40 text-gold">
          <Trophy className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <strong className="text-sm font-bold text-text">{lab.title}</strong>
            {lab.exam && (
              <Badge tone="danger">
                <Lock className="size-3" /> Exam
              </Badge>
            )}
            <Badge tone={st.tone}>
              {lab.state === "live" && <LiveDot tone="success" />}
              {st.label}
            </Badge>
          </span>
          <span className="mt-0.5 line-clamp-1 block text-xs text-muted">
            {lab.description ||
              "A class competition: solve the questions, pass the tests, climb the board."}
          </span>
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold text-accent">
          {st.cta}
          <ChevronRight className="size-4" />
        </span>
      </button>
    </li>
  );
}
