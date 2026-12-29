import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Play,
  Sparkles,
} from "lucide-react";
import { api, type LearnTrack, type Task } from "../api";
import { LANGUAGES } from "../teach/api";
import { Badge, Button, Spinner, cn } from "../ui";

const firstOpen = (t: LearnTrack) =>
  Math.max(0, t.lessons.findIndex((l) => !l.submitted));

export function Learn({
  studentId,
  onOpen,
  onBack,
}: {
  studentId: string;
  onOpen: (track: LearnTrack, start: number) => Promise<void>;
  onBack: () => void;
}) {
  const [tracks, setTracks] = useState<LearnTrack[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [langFilter, setLangFilter] = useState<string>("all");

  useEffect(() => {
    api<LearnTrack[]>(
      `/api/learn?student_id=${encodeURIComponent(studentId)}`,
    ).then(setTracks, (e) => setError((e as Error).message));
  }, [studentId]);

  const open = async (t: LearnTrack, i: number, l: Task) => {
    if (opening) return;
    setOpening(l.id);
    try {
      await onOpen(t, i);
    } catch (e) {
      setError((e as Error).message);
      setOpening(null);
    }
  };

  const FILTER_PILLS = useMemo(() => {
    if (!tracks) return [];
    const pills: Array<{ id: string; label: string }> = [
      { id: "all", label: `All (${tracks.length})` },
      { id: "c", label: "C" },
      { id: "cpp", label: "C++" },
      { id: "python", label: "Python" },
      { id: "dsa", label: "DSA" },
      { id: "ml", label: "ML" },
    ];
    return pills.filter((p) => {
      if (p.id === "all") return true;
      if (p.id === "dsa" || p.id === "ml") return tracks.some((t) => t.id === p.id);
      if (p.id === "python") {
        return tracks.some((t) => t.language === "python" && t.id !== "dsa" && t.id !== "ml");
      }
      return tracks.some((t) => t.language === p.id);
    });
  }, [tracks]);

  const visibleTracks = useMemo(() => {
    if (!tracks) return [];
    if (langFilter === "all") return tracks;
    if (langFilter === "dsa" || langFilter === "ml") {
      return tracks.filter((t) => t.id === langFilter);
    }
    if (langFilter === "python") {
      return tracks.filter(
        (t) => t.language === "python" && t.id !== "dsa" && t.id !== "ml",
      );
    }
    return tracks.filter((t) => t.language === langFilter);
  }, [tracks, langFilter]);

  return (
    <div className="w-full max-w-[1140px] pb-12">
      <div className="mb-4">
        <Button
          variant="ghost"
          size="sm"
          onClick={onBack}
          className="-ml-2 text-muted"
        >
          <ArrowLeft className="size-3.5" /> Back to My progress
        </Button>
      </div>

      {/* ClearWave Learning Lab Hero */}
      <header className="mb-8 rounded-3xl border border-border bg-surface px-7 py-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
              <Sparkles className="size-3" /> Interactive Guided Tracks
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-text sm:text-3xl">
              Learning lab,{" "}
              <em
                className="italic text-accent"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                step by step.
              </em>
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              Bite-sized lessons paired with live code, instant terminal runs, and Gemma 4 Socratic hints whenever you get stuck.
            </p>
          </div>

          {FILTER_PILLS.length > 0 && (
            <div className="flex flex-wrap gap-1.5 rounded-full border border-border bg-surface-2 p-1">
              {FILTER_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setLangFilter(pill.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                    langFilter === pill.id
                      ? "bg-accent text-accent-fg"
                      : "text-muted hover:text-text",
                  )}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {error && (
        <p className="mb-6 rounded-2xl border border-danger/40 bg-surface px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {!tracks && !error && (
        <div className="mt-10 flex justify-center text-muted">
          <Spinner className="size-5" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {visibleTracks.map((t) => {
          const done = t.lessons.filter((l) => l.submitted).length;
          const pct = t.lessons.length
            ? Math.round((done / t.lessons.length) * 100)
            : 0;
          const at = firstOpen(t);
          const langLabel =
            LANGUAGES[t.language as keyof typeof LANGUAGES]?.label ?? t.language;

          return (
            <section
              key={t.id}
              className="flex flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-sm"
            >
              <div className="border-b border-border bg-surface-2 px-6 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge>{langLabel}</Badge>
                      <span className="font-mono text-xs text-muted">
                        {done}/{t.lessons.length} completed
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-text">{t.title}</h2>
                    {t.summary && (
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        {t.summary}
                      </p>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    className="rounded-full"
                    onClick={() => void open(t, at, t.lessons[at])}
                    disabled={!!opening}
                  >
                    {opening === t.lessons[at].id ? (
                      <Spinner className="size-3.5" />
                    ) : (
                      <Play className="size-3.5 fill-current" />
                    )}
                    {t.lessons.some((l) => l.sessions) ? "Continue" : "Start"}
                  </Button>
                </div>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <ul className="divide-y divide-border">
                {t.lessons.map((l, i) => (
                  <li key={l.id}>
                    <button
                      onClick={() => void open(t, i, l)}
                      disabled={!!opening}
                      className="group flex w-full items-center gap-3.5 px-6 py-3.5 text-left transition hover:bg-surface-2 disabled:cursor-wait"
                    >
                      <span
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums",
                          l.submitted
                            ? "bg-success-soft text-success"
                            : "border border-accent/40 text-accent",
                        )}
                      >
                        {opening === l.id ? (
                          <Spinner className="size-3.5" />
                        ) : l.submitted ? (
                          <CheckCircle2 className="size-4" />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block text-sm font-semibold text-text">
                          {l.title}
                        </strong>
                        <span className="line-clamp-1 text-xs text-muted">
                          {l.summary}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-faint group-hover:text-accent" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function LearnCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group flex w-full items-center gap-4 px-6 py-4 text-left transition hover:bg-surface-2"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-accent/30 text-accent">
        <BookOpen className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <strong className="text-sm font-bold text-text">Learning lab</strong>
          <Badge tone="accent">Guided tracks</Badge>
        </span>
        <span className="mt-0.5 line-clamp-1 block text-xs text-muted">
          C, C++, and Python lessons with live code examples and Gemma 4 hints.
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-faint group-hover:text-accent" />
    </button>
  );
}
