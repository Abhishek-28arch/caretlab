import { useRef, useState, type FormEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Play, ShieldCheck, Sparkles, Terminal, Users } from "lucide-react";
import { desktop } from "../desktop";
import { DOWNLOAD_PAGE } from "../download";
import { api } from "../api";
import type { AuthConfig, Me } from "../auth";
import { Button, Card, Field, Input, Logo, Spinner, item, stagger } from "../ui";
import { GoogleSignIn } from "./GoogleSignIn";

const BARS = [
  { h: "35%", active: false },
  { h: "55%", active: false },
  { h: "42%", active: false },
  { h: "75%", active: true },
  { h: "60%", active: false },
  { h: "88%", active: true },
  { h: "70%", active: false },
  { h: "92%", active: true },
];

export function Login({
  cfg,
  onDone,
  onTeacher,
}: {
  cfg: AuthConfig;
  onDone: (studentId: string, consented: boolean, sandboxConsented?: boolean) => void;
  onTeacher?: (me: Me) => void;
}) {
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const focusSignIn = () => {
    const el = document.getElementById("signin-card");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => inputRef.current?.focus(), 250);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{
        student_id: string;
        consented: boolean;
        sandbox_consented?: boolean;
      }>("/api/login", { student_id: id });
      onDone(r.student_id, r.consented, r.sandbox_consented);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[radial-gradient(ellipse_at_top_right,rgba(26,122,110,0.12),transparent_55%)]">
      {/* ClearWave Top Navbar */}
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <a
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          title="Go to homepage"
          className="rounded-lg transition-opacity hover:opacity-80"
        >
          <Logo />
        </a>
        <div className="hidden items-center gap-8 text-sm font-medium text-muted md:flex">
          <a href="#signin-card" className="hover:text-text">
            IDE
          </a>
          <a href="#features" className="hover:text-text">
            Features
          </a>
          <a href="#/review" className="hover:text-text">
            Teacher
          </a>
        </div>
        <div className="flex items-center gap-4">
          <a
            href="#/review"
            className="hidden text-sm font-medium text-text hover:text-accent sm:inline"
          >
            Teacher sign in
          </a>
          <button
            type="button"
            onClick={focusSignIn}
            className="inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg shadow-sm transition hover:bg-accent-hover"
          >
            Start Coding
          </button>
        </div>
      </nav>

      {/* ClearWave Hero Section (matches screenshot layout) */}
      <motion.section
        variants={stagger(0.08)}
        initial="initial"
        animate="animate"
        className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1.05fr_1fr] lg:pt-12"
      >
        {/* Left Copy */}
        <div>
          <motion.div
            variants={item}
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-medium text-text shadow-sm"
          >
            <span className="grid size-4 place-items-center rounded-full bg-accent text-[10px] text-accent-fg">
              ✦
            </span>
            <span>
              Powered by <strong>Google Gemma 4</strong>
            </span>
          </motion.div>

          <motion.h1
            variants={item}
            className="text-4xl font-bold leading-[1.08] tracking-[-0.03em] text-text sm:text-5xl lg:text-[3.5rem]"
          >
            Your code,
            <br />
            <em
              className="font-semibold italic text-accent"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              finally clear.
            </em>
          </motion.h1>

          <motion.p
            variants={item}
            className="mt-5 max-w-md text-[15.5px] leading-relaxed text-muted"
          >
            CaretLab unifies your VS Code-style lab, Gemma 4 AI mentor, and teacher weakness analytics into one calm, focused surface. Less stuck time, more shipped code.
          </motion.p>

          <motion.div variants={item} className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={focusSignIn}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-fg shadow-md transition hover:bg-accent-hover"
            >
              Start Coding — Enrollment ID
              <ArrowRight className="size-4" />
            </button>
            <a
              href="#/review"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold text-text shadow-sm transition hover:border-accent"
            >
              <Play className="size-3.5 fill-current text-accent" />
              See Teacher View
            </a>
          </motion.div>

          <motion.div
            variants={item}
            className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-accent" /> Gemma 4 Open-Weights
            </span>
            <span className="h-3.5 w-px bg-border-strong" />
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="size-4 text-accent" /> 3-Tier Socratic Hints
            </span>
            <span className="h-3.5 w-px bg-border-strong" />
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4 text-accent" /> Live Teacher Sync
            </span>
          </motion.div>
        </div>

        {/* Right ClearWave Floating Dashboard Card */}
        <motion.div variants={item} className="relative mx-auto w-full max-w-lg py-4">
          {/* Top-right floating badge */}
          <div className="absolute -right-2 -top-1 z-10 rounded-2xl bg-accent px-4 py-2.5 text-accent-fg shadow-lg sm:right-2">
            <div className="text-lg font-bold leading-tight">↑ 34%</div>
            <div className="text-[11px] opacity-90">Fewer bugs this week</div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-lg">
            <div className="flex items-center gap-1.5 border-b border-border bg-surface-2 px-4 py-3">
              <span className="size-2.5 rounded-full bg-[#ff5f57]" />
              <span className="size-2.5 rounded-full bg-[#febc2e]" />
              <span className="size-2.5 rounded-full bg-[#28c840]" />
            </div>

            <div className="p-6">
              <div className="mb-5 flex items-center justify-between">
                <span className="text-sm font-bold text-text">
                  Lab Performance
                </span>
                <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  Live
                </span>
              </div>

              {/* 8-bar ClearWave Chart */}
              <div className="mb-6 flex h-28 items-end gap-2.5">
                {BARS.map((bar, idx) => (
                  <div
                    key={idx}
                    style={{ height: bar.h }}
                    className={`flex-1 rounded-t-lg ${
                      bar.active ? "bg-accent" : "bg-surface-3"
                    }`}
                  />
                ))}
              </div>

              {/* 3 Stat Mini-Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-border bg-surface-2 p-3">
                  <div className="text-lg font-bold text-text">
                    94<span className="text-xs text-accent">%</span>
                  </div>
                  <div className="text-[11px] text-muted">Test Pass</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-success">
                    +12%
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-2 p-3">
                  <div className="text-lg font-bold text-text">
                    2.4<span className="text-xs text-accent">k</span>
                  </div>
                  <div className="text-[11px] text-muted">Gemma Hints</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-success">
                    +8%
                  </div>
                </div>
                <div className="rounded-2xl border border-border bg-surface-2 p-3">
                  <div className="text-lg font-bold text-text">
                    18<span className="text-xs text-accent">h</span>
                  </div>
                  <div className="text-[11px] text-muted">Grading Saved</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-success">
                    +24%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-left floating integration card */}
          <div className="absolute -bottom-2 left-2 z-10 flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-lg sm:-left-4">
            <span className="grid size-8 place-items-center rounded-xl bg-accent text-sm font-bold text-accent-fg">
              +
            </span>
            <div>
              <div className="text-xs font-bold text-text">Gemma 4 Mentor</div>
              <div className="text-[11px] text-muted">
                Line 3 hint · just now
              </div>
            </div>
          </div>
        </motion.div>
      </motion.section>

      {/* Sign-In Section (Enrollment Number) */}
      <section id="signin-card" className="mx-auto max-w-6xl px-6 py-8">
        <Card className="mx-auto max-w-xl rounded-3xl p-8 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-text">Enter Coding Lab</h2>
              <p className="mt-0.5 text-sm text-muted">
                Sign in with your enrollment number to open the IDE and Gemma 4 agent.
              </p>
            </div>
            <Terminal className="size-6 text-accent" />
          </div>

          {cfg.mode === "google" ? (
            <div className="mt-5">
              <GoogleSignIn
                cfg={cfg}
                onDone={(me) =>
                  me.role !== "student" && onTeacher
                    ? onTeacher(me)
                    : onDone(me.student_id, me.consented, me.sandbox_consented)
                }
              />
            </div>
          ) : (
            <form onSubmit={submit} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Field label="Enrollment number">
                  <Input
                    ref={inputRef}
                    value={id}
                    onChange={(e) => setId(e.target.value)}
                    placeholder="e.g. 2403051050250"
                    autoComplete="off"
                    spellCheck={false}
                    required
                    maxLength={32}
                    className="rounded-full font-mono"
                    aria-invalid={!!error}
                  />
                </Field>
              </div>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={busy || !id.trim()}
                className="rounded-full px-6"
              >
                {busy ? <Spinner /> : null}
                Open IDE
                {!busy && <ArrowRight className="size-4" />}
              </Button>
            </form>
          )}

          <AnimatePresence initial={false}>
            {error && (
              <motion.p
                key={error}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger"
                role="alert"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          {!desktop && (
            <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
              <a href="#/review" className="font-semibold text-accent hover:underline">
                Teacher Weakness Dashboard →
              </a>
              <a href={DOWNLOAD_PAGE} className="hover:text-accent hover:underline">
                Desktop app
              </a>
            </div>
          )}
        </Card>
      </section>

      {/* ClearWave Features Strip */}
      <section id="features" className="mx-auto max-w-6xl px-6 pb-16 pt-6">
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
            <span className="font-mono text-xs font-bold text-accent">01</span>
            <h3 className="mt-2 text-base font-bold text-text">
              VS Code-Style IDE &amp; Terminal
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              CodeMirror 6 editor with Python, C++, Java, and JS plus live test execution.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
            <span className="font-mono text-xs font-bold text-accent">02</span>
            <h3 className="mt-2 text-base font-bold text-text">
              Left-Side Gemma 4 AI Agent
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Pinpoints the first buggy line, reveals 3 Socratic hints, and answers questions when stuck.
            </p>
          </div>
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-sm">
            <span className="font-mono text-xs font-bold text-accent">03</span>
            <h3 className="mt-2 text-base font-bold text-text">
              Teacher Weakness Analytics
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Syncs every student&apos;s mistake category so teachers know exactly what to reteach.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
