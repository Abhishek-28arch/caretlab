---
date: 2026-12-29
type: angle-board
project: CaretLab Build Plan (HACKCEMBER'26 × Parul University)
voice: neutral (no local voice-profile*.md found)
subject-mode: A
source-research:
  - /home/abhishek/Projects/caretlab/PROJECT_GUIDE.md
  - /home/abhishek/Projects/caretlab/BLUEPRINT.md
corpus-span: 2026-12-27 → 2026-12-29
pillar: A3-01
tags:
  - angle-board
  - caretlab
  - build-checklist
source-skill: angle-board
---

# Angle Board — CaretLab Build Plan (2026-12-29)

Decomposed `PROJECT_GUIDE.md` and `BLUEPRINT.md` into a buildable pyramid for today's 6-hour sprint (`09:30 AM – 03:30 PM IST`). Every checkbox is a concrete deliverable anchored to the planned folder structure and Pit-Wall Go/No-Go gates.

## Pillar

- [ ] **A3-01 — Core Visual Diagnosis Loop (11:00 AM Gate)** 🔺 #altitude/story #lens/artifact-first #ev/strong
	- **Pitch:** End-to-end vertical slice: upload a handwritten STEM photo (`algebra_calculus` first) → `POST /api/diagnose` → Gemma 4 returns `box_2d` + 3-tier hints → `OverlayViewer.tsx` draws normalized `0..1000` CSS-% SVG boxes → `HintLadderPanel.tsx` reveals Tier 1 (locate), Tier 2 (concept), Tier 3 (KaTeX patch).
	- **Reader:** You at `10:45 AM` preparing for the `11:00 AM–01:00 PM` mentor round—needing one working physical photo loop on screen before touching any bonus features.
	- **Evidence:** `PROJECT_GUIDE.md` §4 (`App.tsx`, `OverlayViewer.tsx`, `HintLadderPanel.tsx`, `functions/api/diagnose.ts`), §5.D (Response Contract), §6.1 ("Ship the Visual Loop First"); `BLUEPRINT.md` §4 (`11:00 AM Gate`).
	- **Spokes:** A2-01, A2-02, A2-03, A2-04, A1-01, A1-02, A1-03

## Spokes

- [ ] **A2-01 — Hardened Gemma 4 Edge Inference (`functions/lib/gemma.ts` & `/api/health`)** ⏫ #altitude/tutorial #lens/postmortem #ev/strong
	- **Pitch:** Build `callGemmaJson()` using `@google/genai` with `gemma-4-26b-a4b-it` (default) and `gemma-4-31b-it` (Deep Audit): SHA-256 `SNAP_KV` cache check, `400` schema fallback (`full schema → mimeOnly → promptOnly`), string-aware `extractFirstJsonObject()`, `zod` validation, and single `429`/`503` cross-model failover + `600ms` jittered retry. Expose `GET /api/health`.
	- **Reader:** You wiring the backend at `10:00 AM` so live judging never crashes on malformed JSON or rate-limit spikes.
	- **Evidence:** `PROJECT_GUIDE.md` §3 (`@google/genai`, `Zod`, `SNAP_KV`), §5.C (`callGemmaJson()`).
	- **Don't restate:** UI overlays and hint rendering belong to A3-01; this deliverable is strictly the serverless inference & resilience layer.

- [ ] **A2-02 — Zero-Stale Phone-to-Laptop QR Sync (`01:45 PM Gate`)** ⏫ #altitude/tutorial #lens/build-along #ev/strong
	- **Pitch:** Build `QrCaptureModal.tsx` (6-char session code + `1500ms` polling `GET /api/snap/:code?after=<lastSeenSnapId>` with `Cache-Control: no-store`), `MobileSnapPage.tsx` (`/snap/:code` camera capture route), and `functions/api/snap/[code].ts` backed by Cloudflare D1 (`SNAP_DB` `snaps` table).
	- **Reader:** You at `12:30 PM` wiring the stage-demo magic where snapping a photo on your phone pops it onto your laptop in `< 1.5s`.
	- **Evidence:** `PROJECT_GUIDE.md` §5.B (`D1 SNAP_DB` schema & polling), §4 (`QrCaptureModal.tsx`, `MobileSnapPage.tsx`, `functions/api/snap/[code].ts`); `BLUEPRINT.md` §4 (`01:45 PM Gate`).
	- **Don't restate:** Image compression belongs to A2-03; this covers only the D1 handoff and QR polling loop.

- [ ] **A2-03 — Budgeted Image Pipeline & Offline Fallback Fixtures** ⏫ #altitude/tutorial #lens/receipts #ev/strong
	- **Pitch:** Build `src/lib/compressImage.ts` (`compressImageToBudget()`: `<canvas>` resize to `1024px` max edge / `0.82` quality, stepping down until `<= 680 KB` / `~907 KB` base64), add the server-side `413` guard (`> 950,000` base64 chars) in `diagnose.ts` & `snap/[code].ts`, and save 3 pre-tested high-contrast fallback photos locally.
	- **Reader:** You ensuring a 5 MB phone photo doesn't blow D1's `1 MB` column limit or fail if venue Wi-Fi drops during judging.
	- **Evidence:** `PROJECT_GUIDE.md` §5.A (`compressImageToBudget()`), §6.4 ("Offline Recovery Fixtures"); `BLUEPRINT.md` §4 (`01:45 PM Gate`).
	- **Don't restate:** Covers only byte-budgeting and offline fixtures; D1 storage belongs to A2-02.

- [ ] **A2-04 — Provenance, Follow-Up & Domain Extensions (Post-11:00 AM)** 🔼 #altitude/tutorial #lens/bake-off #ev/strong
	- **Pitch:** Add `ProvenancePill.tsx` (`modelUsed | Google Gemini API | latency`), inline editable transcription check (prevents OCR false positives), 1-click *"Ask Gemma about this step"* multimodal follow-up, Deep Audit toggle (`31b-it`), *"Gemma 4 Open-Weights Story"* badge, `handwritten_code` & `circuit_sketch` domain selectors, and (only if time remains) `src/lib/mathVerifier.ts` (`mathjs` AST check) + Anki export.
	- **Reader:** You between `01:45 PM` and `03:00 PM` layering polish and judge-pleasing depth onto an already-working core.
	- **Evidence:** `PROJECT_GUIDE.md` §1, §3 (`KaTeX`, `mathjs`), §4 (`ProvenancePill.tsx`, `mathVerifier.ts`), §6.2 & §6.3.
	- **Don't restate:** Core `box_2d` overlay and 3-tier hints belong to A3-01; never block the 11:00 AM gate on `mathjs`.

- [ ] **A1-01 — Morning Infra, Secrets & Repo Bootstrap (`09:50 AM Gate`)** ⏫ #altitude/weeds #lens/receipts #ev/strong
	- **Pitch:** Verify `gemma-4-*` models via `curl`, scaffold Vite React-TS inside `/home/abhishek/Projects/caretlab`, install `@google/genai zod katex mathjs` + `wrangler @cloudflare/workers-types`, create Cloudflare Pages (`hackcember-app`), `SNAP_KV`, `hackcember-db` (remote + local D1 `snaps` table), configure `wrangler.toml`, `.dev.vars` (gitignored), Wrangler `GEMINI_API_KEY` secret, MIT `LICENSE`, and `README.md`.
	- **Reader:** You at `09:30 AM` sharp when the build sprint opens.
	- **Evidence:** `PROJECT_GUIDE.md` §2, §4, §7 (Quick-Start Commands); `BLUEPRINT.md` §4 (`09:50 AM Gate`).
	- **Don't restate:** Application code belongs to A3-01 and A2-01..04.

- [ ] **A1-02 — Gemma-Only Compliance Guard (`scripts/verify-gemma-only.sh` & CI)** ⏫ #altitude/weeds #lens/archaeology #ev/strong
	- **Pitch:** Create `scripts/verify-gemma-only.sh` and `.github/workflows/gemma-compliance.yml` to scan for prohibited model IDs (`gemini-*-flash`, `gemini-*-pro`, `gemini-live`, `hydrogen`, `@cf/*`, `env.AI`, OpenAI/Groq/OpenRouter) and leaked `VITE_*` API keys before code freeze.
	- **Reader:** You at `03:15 PM` (Parc Fermé Gate) guaranteeing zero chance of track disqualification.
	- **Evidence:** `PROJECT_GUIDE.md` §2, §3, §4 (`scripts/verify-gemma-only.sh`, `.github/workflows/gemma-compliance.yml`), §7; `BLUEPRINT.md` §4 (`03:15 PM Gate`).
	- **Don't restate:** Only the static compliance check; runtime `ProvenancePill` belongs to A2-04.

- [ ] **A1-03 — Final Deploy & Submission Package (`03:30 PM Freeze`)** ⏫ #altitude/weeds #lens/receipts #ev/strong
	- **Pitch:** Run `bash scripts/verify-gemma-only.sh` (exit `0`), `npm run build && npx wrangler pages deploy dist --project-name=hackcember-app`, verify live `ProvenancePill`, publish Dev.to build log, and submit public GitHub URL + `*.pages.dev` URL + Dev.to link + pitch summary before `03:30 PM`.
	- **Reader:** You at `03:15 PM` closing out the sprint cleanly without last-minute deploy panic.
	- **Evidence:** `PROJECT_GUIDE.md` §2, §7; `BLUEPRINT.md` §4 (`03:15 PM Gate` & `03:30 PM Freeze`).
	- **Don't restate:** Covers only final verification, deploy, and form submission.

## Higher altitude

- [ ] **A4-01 — Gate-Driven Hackathon Execution (Visual Loop → Sync → Parc Fermé)** 🔺 #altitude/practice #lens/contrarian #ev/strong
	- **Pitch:** Build strictly in gate order (`09:50 AM` infra → `11:00 AM` single-domain visual loop → `01:45 PM` D1 QR sync + offline fixtures → `03:15 PM` compliance & deploy) instead of building all 3 domains and `mathjs` upfront.
	- **Reader:** You deciding what to cut if a bug eats 45 minutes mid-sprint.
	- **Evidence:** *(cross-doc)* `PROJECT_GUIDE.md` §6.1 ("Ship the Visual Loop First") and `BLUEPRINT.md` §4 ("Day-Of Pit-Wall Checklist").
	- **Spoke of:** —

- **A5 — Thesis: (empty)** — needs 3+ independent shipped builds/retros; this board is a pre-build plan from 2 design docs.

## Thin ice (real angles, no receipts — you'd write these from memory)

- [ ] **A1-04 — `box_2d` Coordinate Drift Fallback** 🔽 #altitude/weeds #lens/postmortem #ev/needs-you
	- **Pitch:** Test 3–5 real handwritten photos on `gemma-4-26b-a4b-it` at `09:45 AM`; if `box_2d` coordinates drift on lined paper, ensure clicking any Step Card in `HintLadderPanel.tsx` still highlights and works cleanly without relying solely on pixel-perfect SVG boxes.
	- **Reader:** You if the first real photo's bounding box lands two lines too high.
	- **What's missing:** Untested against live `gemma-4-26b-a4b-it` vision output until your API key is verified.

## Open questions for the author

1. **Want to run the `curl` Gemma 4 model check right now?** (Takes 5 seconds if you have `GEMINI_API_KEY` set, and confirms exact `gemma-4-*` model IDs before `09:30 AM`.)
2. **Are you building solo or with teammates?** (If you have teammates, one can own `A2-01` + `A2-02` backend while you own `A3-01` + `A2-03` frontend.)
