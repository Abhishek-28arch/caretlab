# CaretLab — Complete Project & Tech Stack Guide (HACKCEMBER'26 × Parul University)

## 1. Project Overview
**CaretLab** is a compiler-style visual fault localization tool for handwritten STEM derivations, dry-run code, and hand-drawn circuits.

### The Problem
Students working on paper notebooks or whiteboards often get stuck on a single hidden mistake—such as a sign flip, dropped bracket, wrong loop condition, or reversed diode. Standard AI chat tools dump a 400-word text wall that spoils the final answer and never points to *where on the physical page* the mistake happened.

### The Solution
CaretLab brings compiler diagnostics (`rustc` / `clang` style `^^^` carets) to physical paper:
1. A student snaps a photo of their handwritten work (via phone QR sync or direct upload) and selects a domain (`algebra_calculus`, `handwritten_code`, or `circuit_sketch`), with an optional question.
2. **Gemma 4** (via the Google Gemini API) detects each step's `box_2d` coordinates, transcribes it, classifies its status (`ok`, `warning`, `error`), and generates a **3-tier Socratic Hint Ladder**.
3. Interactive color-coded SVG overlays snap directly onto the handwritten lines. Clicking a flagged step reveals:
   - **Tier 1:** Where to look (locate only)
   - **Tier 2:** Concept / violated rule
   - **Tier 3:** Minimal patch / corrected line (rendered with KaTeX for math)
4. An optional **1-click multimodal follow-up** (*"Ask Gemma about this step"*) lets the student ask targeted questions about a cropped step, and a **Deep Audit** toggle escalates from `gemma-4-26b-a4b-it` to `gemma-4-31b-it`.

---

## 2. Hackathon Rules & Compliance Constraints
- **Event:** HACKCEMBER'26 × Parul University (Dec 29, 2026 | 08:30 AM – 05:30 PM IST | Build Sprint: 09:30 AM – 03:30 PM).
- **Mandatory Model Rule:** Every AI call must use **Google DeepMind Gemma models via the Google Gemini API** (`gemma-4-26b-a4b-it`, `gemma-4-31b-it`).
  - **Strictly Prohibited:** `gemini-*-flash`, `gemini-*-pro`, `gemini-live`, `hydrogen`, `text-embedding-004`, `gemini-embedding-001`, `imagen-*`, Cloudflare Workers AI (`@cf/*`, `env.AI`), third-party LLM gateways (`openai`, `openrouter`, `groq`), or local-only Ollama without Google API routing.
- **MLH & Submission Rules:**
  - Public GitHub repository with an OSI-approved `LICENSE` (MIT) and all project code committed during the official sprint (`09:30 AM – 03:30 PM`).
  - Live deployed URL (`*.pages.dev`), GitHub repo link, and Dev.to build log submitted before `03:30 PM` Code Freeze.
  - **Never** expose `GEMINI_API_KEY` in client code (`VITE_*` env vars). Proxy all inference through `/api/*` using Wrangler secrets / `.dev.vars`.

---

## 3. Complete Tech Stack

| Layer | Technology | Role in CaretLab |
| :--- | :--- | :--- |
| **Frontend** | **React + TypeScript + Vite** | Fast SPA with zero-config Cloudflare Pages build (`dist/`). |
| **Styling** | **Tailwind CSS** | Clean responsive layout, split-pane viewer, and mobile QR capture page. |
| **Math Rendering** | **KaTeX** | Renders `latex_transcription` and corrected math patches cleanly (with monospace fallback). |
| **Symbolic Check (Optional Bonus)** | **mathjs** | AST-guarded neuro-symbolic check for linear `eq_equiv`, `expr_equiv`, and solved-assignment witnesses (with editable transcription guard). |
| **Validation** | **Zod** | Runtime schema validation for all Gemma 4 JSON responses before UI rendering. |
| **Backend / Edge API** | **Cloudflare Pages Functions** (`functions/api/*.ts`) | Same-origin serverless API proxy (`/api/diagnose`, `/api/snap/:code`, `/api/health`) with 0ms cold start and zero CORS headaches. |
| **AI SDK & Models** | **`@google/genai`** (`gemma-4-26b-a4b-it`, `gemma-4-31b-it`) | Fast default multimodal diagnosis (`26b-a4b-it`) + Deep Audit (`31b-it`) + cross-model `429` failover. |
| **Live QR Sync DB** | **Cloudflare D1 (`SNAP_DB`)** | Strongly consistent SQLite table for instant phone-to-laptop photo handoff (`Cache-Control: no-store`, `snap_id` deduplication). |
| **Response Cache** | **Cloudflare KV (`SNAP_KV`)** | Immutable SHA-256 response cache keyed by `modelUsed` to protect against `429` rate limits during demos. |
| **CI / Compliance** | **GitHub Actions + `verify-gemma-only.sh`** | Comment-aware scanner blocking any non-Gemma model IDs, Workers AI bindings, or leaked client keys. |

---

## 4. Planned Folder Structure (`caretlab/`)

When you initialize the project at `09:30 AM` inside `/home/abhishek/Projects/caretlab`:

```text
caretlab/
├── BLUEPRINT.md                     # Arena-winning strategy & full reference
├── PROJECT_GUIDE.md                 # This detailed guide
├── LICENSE                          # MIT License (required by MLH)
├── README.md                        # Setup, architecture & Gemma 4 usage docs
├── package.json                     # Dependencies: react, @google/genai, zod, katex, mathjs
├── wrangler.toml                    # Cloudflare Pages, D1 (SNAP_DB), KV (SNAP_KV), model vars
├── .dev.vars                        # Local GEMINI_API_KEY (gitignored!)
├── .gitignore                       # Ignores .dev.vars, node_modules, dist
├── scripts/
│   └── verify-gemma-only.sh         # Pre-freeze Gemma-only & key-leak compliance check
├── .github/
│   └── workflows/
│       └── gemma-compliance.yml     # Runs verify-gemma-only.sh on push/PR
├── functions/                       # Cloudflare Pages Functions (Serverless Edge Backend)
│   ├── lib/
│   │   └── gemma.ts                 # callGemmaJson(): 400 schema fallback, balanced-brace JSON, zod, 429 failover, SNAP_KV
│   └── api/
│       ├── health.ts                # GET /api/health -> returns active Gemma 4 model IDs & status
│       ├── diagnose.ts              # POST /api/diagnose -> validates payload & calls Gemma 4
│       └── snap/
│           └── [code].ts            # POST/GET /api/snap/:code -> D1 (SNAP_DB) QR photo sync
└── src/                             # Vite React Frontend
    ├── App.tsx                      # Main workspace: Provenance Pill, domain selector, split view
    ├── main.tsx
    ├── lib/
    │   ├── compressImage.ts         # compressImageToBudget(): deterministic <= 680 KB <canvas> compressor
    │   └── mathVerifier.ts          # Optional AST-guarded mathjs verifier (defer until core UX is live)
    └── components/
        ├── ProvenancePill.tsx       # Header badge: "gemma-4-26b-a4b-it | Google Gemini API | 1.3s"
        ├── QrCaptureModal.tsx       # Generates 6-char session code + polls /api/snap/:code?after=...
        ├── MobileSnapPage.tsx       # Mobile camera capture route (/snap/:code)
        ├── OverlayViewer.tsx        # Renders photo + normalized 0..1000 CSS-% SVG box_2d overlays
        └── HintLadderPanel.tsx      # 3-tier Socratic hints, editable transcription check, Ask Gemma follow-up, Anki export
```

---

## 5. Core Architecture & Data Flow

### A. Budget-Guaranteed Image Pipeline (`compressImage.ts`)
- Smartphone photos (4–6 MB) blow API token budgets and exceed Cloudflare D1's `1 MB` column limit.
- `compressImageToBudget()` resizes on `<canvas>` (target `1024px` max edge, `0.82` quality) and deterministically steps quality/edge down until `blob.size <= 680 * 1024` bytes (`~907 KB` base64), with a server-side `413` guard above `950,000` base64 chars.

### B. Zero-Stale Phone-to-Laptop QR Sync (`D1 SNAP_DB`)
- **Why D1 instead of KV for live capture:** Cloudflare KV has a 60-second edge cache floor on reads; D1 is strongly consistent SQLite.
- **Schema:**
  ```sql
  CREATE TABLE IF NOT EXISTS snaps (
    session_code TEXT PRIMARY KEY,
    snap_id TEXT NOT NULL,
    image_b64 TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  ```
- Laptop polls `GET /api/snap/:code?after=<lastSeenSnapId>` every `1500ms` with `Cache-Control: no-store`. Returns `204` if unchanged, or `200 { snap_id, image_b64 }` once per new capture.

### C. Hardened Gemma 4 Inference (`functions/lib/gemma.ts`)
1. **Cache Check (`SNAP_KV`):** Checks SHA-256 hash of `(domain | question | imageBase64)` keyed by `modelUsed`.
2. **Schema & JSON Resilience:**
   - Calls `ai.models.generateContent()` with `responseMimeType: "application/json"` and `responseSchema` (with `nullable: true` on `latex_transcription`, `prev_lhs`, `prev_rhs`, `curr_lhs`, `curr_rhs`).
   - On `HTTP 400`, downgrades automatically (`full schema -> mimeOnly -> promptOnly`) without wasting failover attempts.
   - Extracts JSON using a string-aware balanced-brace scanner (`extractFirstJsonObject`) instead of brittle `lastIndexOf("}")`, then validates with `zod`.
3. **Fast `429`/`503` Failover:** Performs one immediate cross-model failover (`gemma-4-26b-a4b-it <-> gemma-4-31b-it`) plus at most one `600ms` jittered retry, updating the UI's **Model Provenance Pill** truthfully.

### D. Gemma 4 Response Contract (`POST /api/diagnose`)
```json
{
  "domain": "algebra_calculus",
  "summary": "Sign error distributing -4 across (x + 1) in Step 3.",
  "steps": [
    {
      "step_id": 3,
      "box_2d": [412, 118, 495, 760],
      "transcription": "3x - 6 - 4x + 4 = 5",
      "latex_transcription": "3x - 6 - 4x + 4 = 5",
      "eval_mode": "eq_equiv",
      "prev_lhs": "3*(x - 2) - 4*(x + 1)",
      "prev_rhs": "5",
      "curr_lhs": "3*x - 6 - 4*x + 4",
      "curr_rhs": "5",
      "status": "error",
      "fault_type": "sign_flip",
      "hint_level_1": "Check the sign of the constant term from the second bracket.",
      "hint_level_2": "Distributing -4 across (x + 1) gives -4x - 4, not +4.",
      "corrected_line": "3x - 6 - 4x - 4 = 5"
    }
  ]
}
```
- `box_2d` uses `[ymin, xmin, ymax, xmax]` normalized to `0..1000`, rendered via CSS percentages (`top: ymin/10%`, `left: xmin/10%`) inside a `relative inline-block` container.
- For `handwritten_code` and `circuit_sketch`, `eval_mode` is `"gemma_structural"` and math fields are `null`.

---

## 6. Key Safeguards (From 3-Subagent Debate)
1. **Ship the Visual Loop First (11:00 AM Gate):** Get `photo -> /api/diagnose -> red box_2d overlay -> 3-tier hints` working end-to-end before touching `mathjs` AST verification.
2. **Prevent OCR False Positives:** Show the extracted `transcription` with an inline edit/confirm option before running `mathjs` so a single vision misread never badges a correct line as wrong on stage.
3. **Showcase Multimodal + Open-Weights Story:** Include a 1-click **"Ask Gemma about this step"** follow-up inside the step popover and a **"Gemma 4 Open-Weights Story"** badge explaining offline Apache 2.0 (`E2B`/`E4B`) classroom portability alongside the live Google Gemini API call.
4. **Offline Recovery Fixtures:** Save 3 pre-tested high-contrast photos locally (labeled honestly as fallback) in case venue Wi-Fi drops during judging.

---

## 7. Quick-Start Commands for Hackathon Morning (09:30 AM)

```bash
# 1. Verify available Gemma 4 models on your API key
curl -s "https://generativelanguage.googleapis.com/v1beta/models?key=$GEMINI_API_KEY" \
  | grep -o '"name": *"models/gemma-4[^"]*"'

# 2. Scaffold inside /home/abhishek/Projects/caretlab
npm create vite@latest . -- --template react-ts
git init
npm install @google/genai zod katex mathjs
npm install -D wrangler @cloudflare/workers-types

# 3. Provision Cloudflare Pages, KV, and D1
npx wrangler login
npx wrangler pages project create hackcember-app --production-branch=main
npx wrangler kv namespace create SNAP_KV
npx wrangler d1 create hackcember-db

# 4. Initialize D1 table (remote & local)
npx wrangler d1 execute hackcember-db --remote --command \
  "CREATE TABLE IF NOT EXISTS snaps (session_code TEXT PRIMARY KEY, snap_id TEXT NOT NULL, image_b64 TEXT NOT NULL, created_at INTEGER NOT NULL);"
npx wrangler d1 execute hackcember-db --local --command \
  "CREATE TABLE IF NOT EXISTS snaps (session_code TEXT PRIMARY KEY, snap_id TEXT NOT NULL, image_b64 TEXT NOT NULL, created_at INTEGER NOT NULL);"

# 5. Configure secrets (never commit .dev.vars!)
echo "GEMINI_API_KEY=your_key_here" > .dev.vars
npx wrangler pages secret put GEMINI_API_KEY --project-name=hackcember-app

# 6. Pre-freeze compliance check & production deploy
bash scripts/verify-gemma-only.sh
npm run build && npx wrangler pages deploy dist --project-name=hackcember-app
```
