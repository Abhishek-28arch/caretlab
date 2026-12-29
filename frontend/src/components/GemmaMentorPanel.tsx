import { useState, type FormEvent } from "react";
import { Cpu, Send, Sparkles } from "lucide-react";
import { Button } from "../ui";

export interface GemmaMentorPanelProps {
  getCode: () => string;
  language: string;
  terminalOutput: string;
  taskId: string;
  taskTitle: string;
  taskPrompt: string;
  sessionId: string;
  studentId: string;
}

interface DiagnoseResult {
  errorLineId: number | null;
  mistakeType: string;
  hints: string[];
  summary: string;
  model: string;
  ms: number;
}

interface ChatItem {
  role: "student" | "gemma";
  text: string;
}

interface QualityReview {
  timeComplexity: string;
  spaceComplexity: string;
  suggestions: string[];
  model: string;
  ms: number;
}

const HINT_LABELS = ["Where", "Rule", "Fix"] as const;

export function GemmaMentorPanel({
  getCode,
  language,
  terminalOutput,
  taskId,
  taskTitle,
  taskPrompt,
  sessionId,
  studentId,
}: GemmaMentorPanelProps) {
  const [diag, setDiag] = useState<DiagnoseResult | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [checking, setChecking] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [quality, setQuality] = useState<QualityReview | null>(null);
  const [reviewingQuality, setReviewingQuality] = useState(false);

  const hasTerminalError = /(Error|Exception|Traceback|Segmentation fault|error:|failed)/i.test(
    terminalOutput,
  );

  async function handleQualityReview() {
    const code = getCode();
    if (!code.trim() || reviewingQuality) return;
    setReviewingQuality(true);
    setDiagError(null);
    try {
      const res = await fetch("/api/ai/review-quality", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language,
          task_title: taskTitle,
          task_prompt: taskPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not review quality.");
      setQuality(data as QualityReview);
    } catch (err) {
      setDiagError(err instanceof Error ? err.message : "Failed to review quality.");
    } finally {
      setReviewingQuality(false);
    }
  }

  async function handleCheck() {
    const code = getCode();
    if (!code.trim() || checking) return;
    setChecking(true);
    setDiagError(null);
    try {
      const res = await fetch("/api/ai/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language,
          terminal_output: terminalOutput,
          task_id: taskId,
          task_title: taskTitle,
          task_prompt: taskPrompt,
          session_id: sessionId,
          student_id: studentId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Could not analyze code right now.");
      }
      setDiag(data as DiagnoseResult);
      setHintsShown(0);
    } catch (err) {
      setDiagError(err instanceof Error ? err.message : "Failed to check code.");
    } finally {
      setChecking(false);
    }
  }

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    const code = getCode();
    if (!q || !code.trim() || asking) return;
    setMessages((prev) => [...prev, { role: "student", text: q }]);
    setQuestion("");
    setAsking(true);
    setChatError(null);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language,
          terminal_output: terminalOutput,
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Could not reach Gemma right now.");
      }
      setMessages((prev) => [...prev, { role: "gemma", text: data.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Failed to ask Gemma.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-accent/25 bg-surface shadow-sm">
      {/* Google Gemma 4 Branded Header */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#1a7a6e] to-[#2a9d8f] px-4 py-3 text-white">
        <div className="flex items-center gap-2.5">
          <span className="grid size-7 place-items-center rounded-lg bg-white/20 backdrop-blur-sm">
            <Sparkles className="size-4 text-white" />
          </span>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-tight">
              <span>Google Gemma 4</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 font-mono text-[10px] font-semibold">
                26B-A4B
              </span>
            </div>
            <p className="text-[10.5px] text-white/85">
              Open-Weights Socratic Coding Mentor
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCheck()}
          disabled={checking}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-[#1a7a6e] shadow-sm transition hover:bg-white/90 disabled:opacity-60"
        >
          <Cpu className="size-3.5" />
          {checking ? "Inspecting..." : "Hint / Debug"}
        </button>
      </div>

      <div className="p-4">
        {diagError && (
          <p className="mb-3 rounded-xl border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {diagError}
          </p>
        )}

        {!diag && !diagError && hasTerminalError && (
          <button
            type="button"
            onClick={() => void handleCheck()}
            className="mb-3 flex w-full items-center justify-between rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-left text-xs font-medium text-text transition hover:bg-warn/20"
          >
            <span>Terminal error detected — click to ask Gemma 4 why this crashed</span>
            <span className="font-bold text-accent">Explain →</span>
          </button>
        )}

        {!diag && !diagError && !hasTerminalError && (
          <p className="rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
            Stuck on a bug? Click <strong className="text-text">Hint / Debug</strong> to let Gemma 4 pinpoint the first broken line and guide you step-by-step.
          </p>
        )}

        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={() => void handleQualityReview()}
            disabled={reviewingQuality}
            className="text-[11px] font-semibold text-accent hover:underline disabled:opacity-50"
          >
            {reviewingQuality ? "Analyzing complexity..." : "Check Time/Space Complexity & Style →"}
          </button>
        </div>

        {quality && (
          <div
            className="mt-2.5 select-none rounded-xl border border-accent/25 bg-accent/5 p-3 text-xs"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-bold text-accent">Complexity &amp; Quality</span>
              <span className="font-mono text-[10.5px] text-muted">
                Time {quality.timeComplexity} · Space {quality.spaceComplexity}
              </span>
            </div>
            <ul className="list-disc space-y-1 pl-4 text-text">
              {quality.suggestions.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        {diag && (
          <div
            className="select-none space-y-2.5 text-xs"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="flex items-center justify-between text-[10.5px] text-faint">
              <span>AI guidance</span>
              <span>Copy disabled · type fixes yourself</span>
            </div>
            {diag.errorLineId === null ? (
              <div className="rounded-xl border border-success/40 bg-success-soft px-3 py-2.5 font-semibold text-success">
                No bug found — {diag.summary}
              </div>
            ) : (
              <div className="rounded-xl border border-danger/30 bg-danger-soft/60 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-danger">
                    Line {diag.errorLineId} · {diag.mistakeType}
                  </span>
                  <span className="font-mono text-[10.5px] text-muted">
                    {diag.model} · {(diag.ms / 1000).toFixed(1)}s
                  </span>
                </div>
                <p className="mt-1 text-text">{diag.summary}</p>
              </div>
            )}

            {diag.hints.slice(0, hintsShown).map((hint, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-surface-2 px-3 py-2"
              >
                <span className="block text-[10px] font-bold uppercase tracking-wider text-accent">
                  {HINT_LABELS[idx] ?? `Hint ${idx + 1}`}
                </span>
                <span className={idx === 2 ? "font-mono text-text" : "text-text"}>
                  {hint}
                </span>
              </div>
            ))}

            {diag.hints.length > 0 && hintsShown < diag.hints.length && (
              <Button
                size="sm"
                onClick={() => setHintsShown((p) => p + 1)}
                className="w-full rounded-full"
              >
                Next hint ({hintsShown}/{diag.hints.length})
              </Button>
            )}
          </div>
        )}

        {/* Interactive Gemma 4 Chat */}
        <div className="mt-3.5 border-t border-border pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Ask Gemma 4
            </span>
            <span className="font-mono text-[10px] text-faint">
              Context: {language}
            </span>
          </div>

          {messages.length > 0 && (
            <div
              className="mb-2.5 max-h-44 select-none space-y-2 overflow-y-auto pr-1 text-xs"
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              onContextMenu={(e) => e.preventDefault()}
            >
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "student"
                      ? "ml-6 rounded-2xl rounded-br-sm bg-accent px-3 py-2 text-accent-fg"
                      : "mr-4 rounded-2xl rounded-bl-sm border border-border bg-surface-2 px-3 py-2 text-text"
                  }
                >
                  {m.text}
                </div>
              ))}
            </div>
          )}

          {chatError && (
            <p className="mb-2 text-xs text-danger">{chatError}</p>
          )}

          <form onSubmit={(e) => void handleAsk(e)} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask Gemma why your code is stuck..."
              disabled={asking}
              className="min-w-0 flex-1 rounded-full border border-border bg-surface-2 px-3.5 py-2 text-xs text-text focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg transition hover:bg-accent-hover disabled:opacity-50"
              aria-label="Send question to Gemma 4"
            >
              <Send className="size-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
