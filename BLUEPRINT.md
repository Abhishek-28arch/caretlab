# HACKCEMBER'26 × Parul University: Winning Strategy & Multimodal Gemma 4 Blueprints

## Assumptions
- **Team & Hardware:** 2–4 students with laptops, at least one smartphone for live camera capture, and a mobile hotspot ready as backup if Lakshya 2047 venue Wi-Fi saturates after 02:30 PM.
- **API Access:** You use a Google AI Studio key (`GEMINI_API_KEY`) calling hosted Gemma 4 models (`gemma-4-26b-a4b-it`, `gemma-4-31b-it`) via the official `@google/genai` SDK. Exact available model IDs on your key must be verified at **09:30 AM** via `models.list()` before writing backend code.
- **Scope of Model Ban:** The Mandatory Model Rule prohibits *every* non-Gemma model anywhere in your pipeline—including routers, embeddings (`text-embedding-004`, `gemini-embedding-001`), image generators (`imagen-*`), `gemini-live`, fallback calls to `gemini-*-flash` / `gemini-*-pro`, `gemini-exp-*`, `gemini-nano`/`gemini-ultra`, `gemma-2`/`gemma-3`, `hydrogen` models, Cloudflare Workers AI (`@cf/*`, `env.AI`), and third-party LLM APIs/gateways (`openai`, `anthropic`, `groq`, `openrouter`, `ollama`).

---

## 1. Strategic Analysis: The 6-Hour Endurance Sprint & Scrutineering Model

Think of HACKCEMBER'26 like a **6-hour endurance motorsport race with strict single-spec FIA technical scrutineering**:
1. **Single-spec scrutineering:** One non-spec part (`gemini-2.5-flash` fallback, `gemini-embedding-001`, `@cf/meta/llama-*`, or `imagen-3.0`) disqualifies the entry regardless of lap time.
2. **Pre-built chassis:** You do not machine an engine block in 6 hours; you drop a pre-calibrated Vite + Cloudflare Pages Functions stack online in the first 20 minutes and spend 80% of your clock on the multimodal loop and live-demo reliability.

**Where the motorsport analogy breaks (and how to patch every leak):**
- **No physical telemetry for judges:** Scrutineers cannot inspect backend logs during a 3-minute booth visit. **Patch:** Render a live **Model Provenance Pill** in your UI header (`Engine: gemma-4-26b-a4b-it | Google Gemini API | 1.3s | 0 non-Gemma calls`, updating dynamically to `gemma-4-31b-it (failover)` if triggered) backed by `/api/health` and a CI compliance script.
- **Track congestion (`429` limits, KV edge caching & Wi-Fi drops):** Free-tier Google AI Studio Gemma endpoints enforce tight **RPM** (~30 RPM), **RPD**, and per-project **TPM** ceilings across keys in the same project. Raw 6 MB smartphone photos blow TPM and upload latency. **Patch:**
  1. **Budget-guaranteed `<canvas>` compression (`<= 680 KB` raw):** An iterative compressor (`compressImageToBudget()`) starts at app-tuned resolution (`1024px / 0.82` for CaretLab, `1280px / 0.85` per image for BenchDiff, `1600px / 0.90` for SevaHUD) and deterministically steps quality (`-> 0.84 -> 0.76 -> 0.68 -> 0.60`) and then longest edge (`-> 1360 -> 1152 -> 960`) until `blob.size <= 680 * 1024` bytes (`~907 KB` base64), guaranteeing every payload fits inside Cloudflare D1's `1 MB` column limit.
  2. **Split storage roles:** Use **Cloudflare D1 (`SNAP_DB`)** (strongly consistent SQLite, `Cache-Control: no-store`, UUID `snap_id` deduplication) for live phone-to-laptop QR sync—never KV, which enforces a 60-second edge `cacheTtl` floor on reads—and reserve **`SNAP_KV`** strictly for immutable SHA-256 Gemma 4 response caches keyed by actual `modelUsed` (plus a `60s` failover alias when `modelUsed !== requestedModel`).
  3. **Fast stage `429` failover & `400` schema guard:** On `HTTP 429` or `503`, perform **one immediate cross-model failover** between `gemma-4-26b-a4b-it` and `gemma-4-31b-it` (separate per-model RPM buckets) plus at most **one `600ms` jittered retry**, keeping stage wait under `~4s` before surfacing the explicitly labeled **"Offline Recovery Fixture"** button if internet drops. On `HTTP 400`, automatically strip `responseSchema` (and `responseMimeType` if needed) so strict schema mismatches never break live inference.

### 1.1 Clock Reality Check (09:30 AM – 03:30 PM = 3.85 Net Coding Hours)
Do not plan 6 hours of coding. Account for real mentorship, lunch, deployment, and freeze overhead:

| Window | Official Block | Gross / Net Coding | Tactical Objective |
| :--- | :--- | :--- | :--- |
| **08:30–09:30** | Check-in & Setup | 0h (prep) | Verify AI Studio key, run `models.list()`, pair mobile hotspot. |
| **09:30–10:00** | Sprint Start | 0.50h / **0.50h** | Create Cloudflare Pages project + `SNAP_DB` (D1) + `SNAP_KV` + GitHub repo (MIT `LICENSE`); deploy `/api/health` + 1 Gemma 4 call. |
| **10:00–11:00** | Deep Build #1 | 1.00h / **1.00h** | Complete end-to-end multimodal vertical slice (photo in -> validated JSON + overlay out). |
| **11:00–13:00** | Mentorship Rounds | 2.00h / **1.10h** | 1-on-1 mentors interrupt ~45% of this block (`~0.90h`). Demo your working slice; tune schema & prompts. |
| **13:00–13:45** | Lunch | 0.75h / **0h** | Eat early, charge phones/laptops, capture 3 physical backup test photos. |
| **13:45–15:15** | Final Sprint & Deploy | 1.50h / **1.25h** | `1.25h` coding (D1 QR sync, edge cases, UI polish) + `0.25h` prod Cloudflare deploy & Dev.to build log. |
| **15:15–15:30** | Pre-Freeze Buffer | 0.25h / **0h** | **Self-imposed Parc Fermé at 15:15.** Run compliance script, test live `*.pages.dev`, rehearse pitch 2×. |
| **15:30** | **Code Freeze** | — | Final GitHub push + Dev.to publish + official submission portal locked. |
| **16:00–17:30** | **Live Judging** | — | 90-minute judging floor (~2.5–4 minutes per team). |

**Total:** `0.50 + 1.00 + 1.10 + 1.25 = 3.85 net coding hours` (plus `0.25h` deploy/writeup and `0.25h` verification buffer).

### 1.2 Judging Dynamics at Lakshya 2047 (16:00 – 17:30)
With a 90-minute judging window (`04:00–05:30 PM`), each judge panel spends roughly **2.5 to 4 minutes** per team:
- **Zero-onboarding rule:** Never force a judge to watch account creation, Docker cold starts, or a 300-word chatbot wall of text.
- **Physical-to-digital wow in <15 seconds:** Hold up a real sheet of paper, form, or breadboard in front of the judge, snap it on your phone, watch it appear immediately on your laptop via D1 QR sync, and let Gemma 4 draw spatial annotations back onto the image.
- **Weaponize the 11:00–13:00 Mentorship Window:** Mentors from Google DeepMind / X Builders Club / MLH advise or sit on judging panels. Teams showing a live `gemma-4-26b-a4b-it` overlay at 11:15 AM and asking *"Which edge cases should we harden on `gemma-4-31b-it`?"* stand out immediately.

### 1.3 Eight Disqualification & Live-Demo Traps (and Exact Fixes)

| Trap | Why It Happens / Disqualifies | Exact Fix |
| :--- | :--- | :--- |
| **1. Hidden Non-Gemma Helper** | Using `text-embedding-004` / `gemini-embedding-001` for RAG, `gemini-2.5-flash` as a fast router/fallback, Cloudflare Workers AI (`@cf/*`), `gemma-3`, or `imagen-3.0` violates the Mandatory Model Rule / Gemma 4 track. | Use Gemma 4's 256K context + SQLite/D1 `FTS5` BM25 for search. Render **visual outputs** via Gemma 4 JSON (`box_2d` overlays, SVG layers, KaTeX, Canvas)—zero diffusion APIs and zero Workers AI bindings. |
| **2. Local-Only Ollama** | Running Gemma 4 purely locally on a laptop without hitting Google's API fails *"via the Google Gemini API / via the Google API"*. | Route live inference through `generativelanguage.googleapis.com` (`@google/genai`) from `/api/*`. Mention local Apache 2.0 edge portability (`E2B`/`E4B`) only as future deployment context. |
| **3. Leaked `GEMINI_API_KEY` or Client API Calls** | Putting `VITE_GEMINI_API_KEY` or calling `generativelanguage.googleapis.com` directly from `src/` triggers GitHub Secret Scanning and revokes your AI Studio key minutes before judging. | Store keys strictly in local `.dev.vars` (gitignored) and Cloudflare Pages secrets (`npx wrangler pages secret put GEMINI_API_KEY --project-name=hackcember-app`). Proxy all calls through `/api/*`. |
| **4. `gemma-4-31b-it` Latency Timeout** | Sending a 4000×3000 photo to `31B Dense` with heavy reasoning can stall 15–25s on stage. | Default interactive flows to **`gemma-4-26b-a4b-it`** (26B MoE, ~4B active params = fast turnaround) and expose **`gemma-4-31b-it`** as an explicit `"Deep Audit"` button. |
| **5. `responseSchema` `400` / Broken JSON Slice / React `NaN` Crash** | Using TS unions without `nullable: true` can trigger `HTTP 400`; `lastIndexOf("}")` captures trailing LaTeX/prose braces; unvalidated JSON crashes React overlays. | Set `nullable: true` in `@google/genai` `Schema`, add automatic `400` fallback (prompt-only JSON), extract JSON with a string-aware balanced-brace scanner, and validate with `zod` before returning. |
| **6. KV Stale Reads & Cache/Sync Collisions** | Polling mutable QR photos from KV hits KV's 60s `cacheTtl` floor; keying `SNAP_KV` by requested `model` mislabels `31b` failover responses as `26b`. | Store QR snaps in strongly consistent **D1 (`SNAP_DB`)** with `Cache-Control: no-store` and `snap_id` dedup (`?after=<lastSeenSnapId>`). Key `SNAP_KV` by `modelUsed` (+ `60s` failover alias preserving `modelUsed`). |
| **7. Bounding-Box Drift** | Vision models mix pixel coordinates and `0..1000` normalized coordinates unless constrained. | Prompt & schema enforce `box_2d: [ymin, xmin, ymax, xmax]` integers clamped `0..1000` in `zod`, rendered via CSS `%` (`top: ymin/10%`, `left: xmin/10%`) inside a `relative inline-block` wrapper. |
| **8. Python Backend Cold-Start Hell** | Fighting Render/Railway Docker builds, CORS headers, and Pillow limits at 02:30 PM. | Use **Vite React + TypeScript Cloudflare Pages Functions** (`functions/api/*.ts` + `@google/genai` + `zod`). Zero CORS (same-origin `/api/*`), 0ms cold start, `<15s` deploy. |

### 1.4 Partner Ecosystem Analysis & Working Zero-Bloat Stack
Every partner has a concrete role in judging eligibility and execution speed:
- **Google DeepMind & Google Gemini API (Primary + Tech):** Enforces the 100% Gemma-only rule and powers the *"Best Use of Gemma 4"* track (text + image multimodal inputs, open-weights story, structured reasoning).
- **Major League Hacking (MLH — Powered By):** Enforces MLH's standard hackathon integrity rules:
  1. **Fresh event-window code:** All project code must be written during the official `09:30 AM – 03:30 PM` sprint (public GitHub commit timestamps prove compliance; third-party open-source packages and boilerplate templates are allowed).
  2. **Open-source repo & license:** Public GitHub repository with an OSI-approved `LICENSE` (e.g., `MIT`) and a clear `README.md` documenting setup and Gemma 4 usage.
  3. **Official portal deliverables & live demo:** Submit before `03:30 PM` Code Freeze with working live URL, repo link, description, and screenshots/video; MLH judging rewards live interactive demos over slide decks.
- **Cloudflare (Tech):** Hosts both the static React frontend (`Pages`) and serverless API proxy (`Pages Functions`), plus **`SNAP_DB` (D1)** for strongly consistent phone-to-laptop QR sync and **`SNAP_KV` (KV)** for immutable `429`-safe response caching.
- **GitHub (Tech):** Stores sprint commit history (proving MLH compliance), hosts `LICENSE`/`README.md`, and runs the pre-freeze Gemma-only CI check.
- **Dev.to Community (Community):** Publish a concise build log before `03:30 PM` under `#hackcember #gemma4 #cloudflare #mlh` with screenshots, architecture diagram, repo link, and `*.pages.dev` URL.

#### Verified Setup Commands (09:30 AM – 09:45 AM)
1. **09:30 AM Model Verification:**
   ```bash
   curl -s "https://generativelanguage.googleapis.com/v1beta/models?key=$GEMINI_API_KEY" \
     | grep -o '"name": *"models/gemma-4[^"]*"'
   ```
2. **09:35 AM Vite + Cloudflare Pages + D1 + KV Boot:**
   ```bash
   npm create vite@latest hackcember-app -- --template react-ts
   cd hackcember-app && git init
   npm install @google/genai zod
   npm install -D wrangler @cloudflare/workers-types
   npx wrangler login
   npx wrangler pages project create hackcember-app --production-branch=main
   npx wrangler kv namespace create SNAP_KV
   npx wrangler d1 create hackcember-db
   # Paste the returned KV id and D1 database_id into wrangler.toml below
   npx wrangler d1 execute hackcember-db --remote --command \
     "CREATE TABLE IF NOT EXISTS snaps (session_code TEXT PRIMARY KEY, snap_id TEXT NOT NULL, image_b64 TEXT NOT NULL, created_at INTEGER NOT NULL);"
   npx wrangler d1 execute hackcember-db --local --command \
     "CREATE TABLE IF NOT EXISTS snaps (session_code TEXT PRIMARY KEY, snap_id TEXT NOT NULL, image_b64 TEXT NOT NULL, created_at INTEGER NOT NULL);"
   echo "GEMINI_API_KEY=your_key_here" > .dev.vars
   printf ".dev.vars\nnode_modules\ndist\n" >> .gitignore
   npx wrangler pages secret put GEMINI_API_KEY --project-name=hackcember-app
   ```
   Create `wrangler.toml` at repo root:
   ```toml
   name = "hackcember-app"
   pages_build_output_dir = "dist"
   compatibility_date = "2026-12-01"

   [vars]
   GEMMA_FAST_MODEL = "gemma-4-26b-a4b-it"
   GEMMA_DEEP_MODEL = "gemma-4-31b-it"

   [[kv_namespaces]]
   binding = "SNAP_KV"
   id = "<id_from_wrangler_kv_namespace_create>"

   [[d1_databases]]
   binding = "SNAP_DB"
   database_name = "hackcember-db"
   database_id = "<database_id_from_wrangler_d1_create>"
   ```
   Local dev: `npm run build && npx wrangler pages dev dist` (or run `vite` in terminal 1 and `npx wrangler pages dev --proxy=5173` in terminal 2). Prod deploy: `npm run build && npx wrangler pages deploy dist --project-name=hackcember-app`.
3. **Hardened `@google/genai` Call + `400` Fallback + Balanced JSON + `zod` + Failover-Safe KV (`functions/lib/gemma.ts`):**
   ```ts
   import { GoogleGenAI, type Schema } from "@google/genai";
   import type { ZodType } from "zod";

   function extractFirstJsonObject(raw: string): string {
     const start = raw.indexOf("{");
     if (start === -1) throw new Error("No JSON object found in model output");
     let depth = 0, inStr = false, esc = false;
     for (let i = start; i < raw.length; i++) {
       const ch = raw[i];
       if (esc) { esc = false; continue; }
       if (ch === "\\" && inStr) { esc = true; continue; }
       if (ch === '"') { inStr = !inStr; continue; }
       if (!inStr) {
         if (ch === "{") depth++;
         else if (ch === "}" && --depth === 0) return raw.slice(start, i + 1);
       }
     }
     throw new Error("Unterminated JSON object in model output");
   }

   export async function callGemmaJson<T>(
     apiKey: string,
     primaryModel: string,
     fallbackGemmaModel: string,
     parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
     responseSchema: Schema,
     validator: ZodType<T>,
     kv?: KVNamespace,
     cachePrefix?: string
   ): Promise<{ modelUsed: string; failoverFrom: string | null; cached: boolean; data: T }> {
     if (kv && cachePrefix) {
       const hit = await kv.get(`${cachePrefix}:${primaryModel}`, "json") as {
         modelUsed: string; failoverFrom: string | null; data: T;
       } | null;
       if (hit) {
         const v = validator.safeParse(hit.data);
         if (v.success) return { modelUsed: hit.modelUsed, failoverFrom: hit.failoverFrom, cached: true, data: v.data };
       }
     }

     const ai = new GoogleGenAI({ apiKey });
     const attempts = [primaryModel, fallbackGemmaModel, primaryModel];
     let schemaMode: "full" | "mimeOnly" | "promptOnly" = "full";

     for (let i = 0; i < attempts.length; ) {
       const model = attempts[i];
       try {
         const config =
           schemaMode === "full" ? { responseMimeType: "application/json", responseSchema, temperature: 0.1 }
           : schemaMode === "mimeOnly" ? { responseMimeType: "application/json", temperature: 0.1 }
           : { temperature: 0.1 };
         const reqParts = schemaMode === "promptOnly"
           ? [...parts, { text: "\nReturn ONLY one valid JSON object matching the schema. No markdown fences." }]
           : parts;

         const res = await ai.models.generateContent({ model, contents: [{ role: "user", parts: reqParts }], config });
         const parsed = validator.parse(JSON.parse(extractFirstJsonObject(res.text ?? "")));
         const failoverFrom = model !== primaryModel ? primaryModel : null;

         if (kv && cachePrefix) {
           const entry = JSON.stringify({ modelUsed: model, failoverFrom, data: parsed });
           await kv.put(`${cachePrefix}:${model}`, entry, { expirationTtl: 3600 });
           if (failoverFrom) {
             // 60s alias spares the rate-limited primary bucket while preserving truthful modelUsed provenance
             await kv.put(`${cachePrefix}:${primaryModel}`, entry, { expirationTtl: 60 });
           }
         }
         return { modelUsed: model, failoverFrom, cached: false, data: parsed };
       } catch (err: unknown) {
         const status = (err as { status?: number })?.status;
         if (status === 400 && schemaMode !== "promptOnly") {
           schemaMode = schemaMode === "full" ? "mimeOnly" : "promptOnly";
           continue; // Downgrade strict schema mode on the same model without burning failover slots
         }
         if ((status === 429 || status === 503) && i < attempts.length - 1) {
           if (i === 1) await new Promise((r) => setTimeout(r, 600));
           i++;
           continue;
         }
         throw err;
       }
     }
     throw new Error("Gemma 4 capacity exhausted");
   }
   ```
   *(Note: every nullable field in `@google/genai` `Schema` objects MUST set `nullable: true` explicitly alongside `type`.)*
4. **Comment-Aware Gemma-Only Scrutineering Script (`scripts/verify-gemma-only.sh` + `.github/workflows/gemma-compliance.yml`):**
   ```bash
   #!/usr/bin/env bash
   set -euo pipefail
   for req in src functions package.json wrangler.toml LICENSE; do
     [ -e "$req" ] || { echo "FAIL: Missing required path '$req'."; exit 1; }
   done

   # Strip comments outside string literals so explanatory comments never false-positive
   # and comment-only mentions of "gemma-4" cannot pass the active-model check.
   node -e '
   const fs = require("fs"), path = require("path");
   const walk = (d) => fs.statSync(d).isDirectory()
     ? fs.readdirSync(d).flatMap(f => ["node_modules",".git","dist"].includes(f) ? [] : walk(path.join(d, f)))
     : [d];
   const stripComments = (src, ext) => ext === ".toml"
     ? src.replace(/(["\x27])(?:\\.|(?!\1).)*\1|#[^\n]*/g, (m, q) => q ? m : "")
     : src.replace(/(["\x27`])(?:\\.|(?!\1)[\s\S])*\1|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, q) => q ? m : "");

   const backendBanned = /gemini-(1|2|3|exp|flash|pro|live|embedding|nano|ultra)|gemma-[123]\b|text-embedding|embedding-001|imagen-|veo-|models\/hydrogen|hydrogen-[0-9]|@google\/generative-ai|@anthropic-ai|["\x27\/]openai["\x27\/]|api\.openai\.com|openrouter\.ai|api\.groq\.com|together\.xyz|localhost:11434|ollama|@cf\/|\benv\.AI\b|\[ai\]/i;
   const clientBanned = /VITE_.*(KEY|TOKEN|SECRET)|generativelanguage\.googleapis\.com|models\/(gemini-|hydrogen|imagen-|veo-)|gemini-(1|2|3|exp|flash|pro|live|embedding|nano|ultra)|gemma-[123]\b|@google\/generative-ai|@anthropic-ai|["\x27\/]openai["\x27\/]|api\.openai\.com|openrouter\.ai|api\.groq\.com|11434|ollama|@cf\//i;

   const scan = (targets, rx) => {
     for (const t of targets) for (const f of walk(t)) {
       const clean = stripComments(fs.readFileSync(f, "utf8"), path.extname(f));
       const m = clean.match(rx);
       if (m) { console.error(`FAIL [${f}]: Prohibited match "${m[0]}"`); process.exit(1); }
     }
   };
   scan(["functions", "package.json", "wrangler.toml"], backendBanned);
   scan(["src"], clientBanned);

   const activeGemma = [...walk("functions"), "wrangler.toml"].some((f) =>
     /gemma-4-(26b-a4b|31b|e2b|e4b)-it/i.test(stripComments(fs.readFileSync(f, "utf8"), path.extname(f)))
   );
   if (!activeGemma) { console.error("FAIL: No active Gemma 4 model ID found."); process.exit(1); }
   console.log("PASS: 100% Gemma-4-only compliance, zero key/client leaks, and MLH LICENSE verified.");
   '
   ```
5. **Budget-Guaranteed Compression + Zero-Stale Phone-to-Laptop QR Live Capture (D1 `SNAP_DB`):**
   - Client helper `compressImageToBudget(file, { maxEdge, startQuality, maxBytes: 680 * 1024 })` steps quality (`startQuality -> 0.84 -> 0.76 -> 0.68 -> 0.60`) and then scales `maxEdge` down by `0.85×` (`-> 1360 -> 1152 -> 960`) until `blob.size <= 680 * 1024` bytes (`~907 KB` base64), ensuring `POST /api/snap/:code` never exceeds D1's `1 MB` column limit (with a server-side `413` guard above `950_000` base64 chars).
   - Laptop generates a 6-char session code (`A7K2P9`), tracks `lastSeenSnapIdRef`, and polls `GET /api/snap/A7K2P9?after=<lastSeenSnapId>` every `1500ms` (`Cache-Control: no-store, no-cache, max-age=0`). Returns `204` if unchanged and `200 { snap_id, image_b64 }` only on a new `crypto.randomUUID()` snap, triggering Gemma 4 **exactly once per photo** within `1.5s`.

---

## 2. Ranked Decision Matrix (Pick in 3 Minutes)

| Rank & Name | Theme Fit | Core Analogy | Primary Gemma 4 Engine | 6h Build Risk | Live Demo Impact | Best Team Profile |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **#1 CaretLab** *(Recommended)* | Learning + Productivity | Compiler Caret (`^^^`) Diagnostics + Neuro-Symbolic Check | `gemma-4-26b-a4b-it` (fast) + `gemma-4-31b-it` (deep) | **Low–Med** | **Very High** (red box snaps onto real handwritten ink on stage) | Any CSE/AIML team; strongest overall & DeepMind prize odds |
| **#2 SevaHUD** | Community + Accessibility | Aviation Cockpit Spatial HUD | `gemma-4-26b-a4b-it` | **Low** (fastest to ship) | **High** (Gujarati/Hindi box-by-box form pins + prescription safety gate) | 2-person teams or UX-strong builders targeting social impact |
| **#3 BenchDiff** | Creativity + Engineering | Semiconductor Optical Inspection (AOI) + `git diff` | `gemma-4-31b-it` + `gemma-4-26b-a4b-it` | **Medium** (dual-image prompt tuning) | **Very High** (live macroscopic breadboard fault fix + UI wireframe diff) | Hardware/IoT/Systems teams willing to prep physical props |

---

## 3. Top 3 Winning Project Blueprints

### Idea #1 (Top Pick): `CaretLab` — Compiler-Style Visual Fault Localization for Handwritten STEM, Code & Circuits

#### Problem
Engineering students solving algebra, calculus, physics, circuits, or handwritten dry-run code get stuck mid-derivation. Existing multimodal chat tools dump a 400-word wall of text, spoil the final answer, and never show *which specific line or component on the physical paper* broke an invariant.

#### Solved Analogy & Breakpoint Fixes
- **Analogy:** **Compiler Diagnostics (`rustc` / `clang`) + DICOM Radiology Annotation.** A compiler does not rewrite your entire file—it points a red caret `^^^` at `line 14, col 8`, names the exact violated invariant, and suggests a minimal patch.
- **Where the analogy breaks & exact fixes:**
  1. *Messy handwriting has no line numbers:* Fix via two-stage grounding inside one Gemma 4 JSON schema—first extract every `step_id` with its `box_2d: [ymin, xmin, ymax, xmax]` and `transcription`, then evaluate transitions referencing `step_id` so red overlays snap to real ink.
  2. *LLMs fumble arithmetic/sign algebra, while naive numeric probing false-positives on nonlinear equation steps (`1/x + 1/2 = 3/4 -> 4 + 2x = 3x`, `sqrt(x+3) = 4 -> x+3 = 16`, `e^x = 5 -> x = ln(5)`) and unexcluded `mathjs` AST symbols (`ln`, `FunctionNode.fn`):* Fix via a **zero-false-positive neuro-symbolic `mathjs` verifier**:
     - **Safe AST Symbol Extraction:** Preprocess `\bln\b` -> `log`, walk `math.parse()` with `node.traverse((child, path, parent) => ...)`, **skip `parent?.isFunctionNode && path === "fn"`**, and exclude built-ins (`sin`, `cos`, `tan`, `sec`, `csc`, `cot`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `sqrt`, `cbrt`, `abs`, `log`, `log10`, `log2`, `exp`, `ceil`, `floor`, `round`, `pi`, `e`, `tau`, `phi`, `i`, `Infinity`, `NaN`). Require `1 <= freeVars.length <= 2`.
     - **Mode 1 — `"expr_equiv"` (`prev_rhs === null && curr_rhs === null`):** Pointwise check `|f(v) - g(v)| <= 1e-6 * max(1, |f(v)|, |g(v)|)` across 5 sample tuples. Sound for any expression simplification.
     - **Mode 2 — `"eq_equiv"` (zero-false-positive sound paths only):**
       1. *Linear-in-variables check (`isLinearInVars(node, freeVars)`):* Walk both `P = prev_lhs - prev_rhs` and `Q = curr_lhs - curr_rhs` ASTs to confirm they contain only `+`, `-`, `*` by var-free subtrees, `/` by non-zero var-free subtrees, and degree-1 `SymbolNode`s (no `sqrt`, `exp`, `log`, variable division, or powers). Only when **both** `P` and `Q` pass `isLinearInVars` do we evaluate `ratios = P(v)/Q(v)` across 5 sample tuples (skipping `|Q(v)| < 1e-9`) and check `Math.max(...ratios) - Math.min(...ratios) <= 1e-6 * Math.max(1, ...ratios.map(Math.abs))` (also handling `P === 0 && Q === 0`). Sign errors like `-4x + 4` fail deterministically; scalar multiplications pass cleanly.
       2. *Solved-assignment witness check (handles nonlinear equations like `e^x = 5 -> x = ln(5)` or `sqrt(x+3) = 4 -> x = 13`):* When `curr_lhs` is a single variable `v` (`freeVars.length === 1`) and `curr_rhs` is var-free (`c = eval(curr_rhs)`), substitute `v = c` directly into `P(v)`. If `|P(c)| > 1e-6 * max(1, |prev_lhs(c)|, |prev_rhs(c)|)`, flag `MathJS Verified Mismatch`; if `<= 1e-6 * ...`, pass.
       3. *Conservative fallback:* Any nonlinear multi-term equation transform (e.g. `1/x + 1/2 = 3/4 -> 4 + 2x = 3x`, `sqrt(x+3) = 4 -> x+3 = 16`), parse/domain error, or `eval_mode === "gemma_structural"` skips `MathJS Verified Mismatch` and displays **`Gemma 4 Structural Check`**—eliminating false positives on valid engineering calculus/algebra.
  3. *Non-math domains lack LaTeX:* Make math/verification fields **nullable** (`nullable: true` in `@google/genai` `Schema`: `latex_transcription`, `prev_lhs/rhs`, `curr_lhs/rhs`) and populate them *only* when `domain === "algebra_calculus"`.

#### Multimodal Gemma 4 Workflow (Text + Images)
- **Inputs:** Budget-compressed notebook/whiteboard/circuit image (`1024px` max edge, `<= 680 KB`) + domain toggle (`algebra_calculus` | `handwritten_code` | `circuit_sketch`) + optional student question (`"Why did my answer turn out wrong at Step 3?"`).
- **Gemma 4 Call (`functions/api/diagnose.ts`):** Uses `callGemmaJson()` with `zod` validation, `400` schema fallback, and `SNAP_KV` failover-safe caching (`sha256(domain|normalize(question)|imageBase64)` prefix + `modelUsed`), returning a **domain-polymorphic schema**:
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
  *(For `handwritten_code` and `circuit_sketch`, `eval_mode` is `"gemma_structural"` and `latex_transcription`, `prev_lhs`, `prev_rhs`, `curr_lhs`, `curr_rhs` are `null`.)*
- **Visual Outputs (100% Gemma 4 + Client Rendering):**
  1. Interactive **SVG caret overlay** over the original photo (green `status: "ok"`, amber `"warning"`, red pulsing `"error"`).
  2. Clicking any box opens a **3-tier Socratic Hint Ladder** (`Tier 1: Locate Only` -> `Tier 2: Concept Rule` -> `Tier 3: Patch`). KaTeX renders *only* when `domain === "algebra_calculus" && latex_transcription !== null` (with `try/catch` monospace fallback); `MathJS Verified Mismatch` renders *only* when the AST-guarded verifier proves a mismatch.
  3. One-click **Export Revision Flashcard** (Markdown/Anki `.txt` download).

#### Partner Architecture
- **Frontend (Cloudflare Pages):** React + Vite + Tailwind + `katex` + `mathjs` + `compressImageToBudget()` + `Model Provenance Pill`.
- **Edge API (`functions/api/*.ts` + `SNAP_DB` + `SNAP_KV`):**
  - `POST /api/snap/:code` (enforces `<= 950_000` base64 chars / `413` guard) & `GET /api/snap/:code?after=<snapId>` (`SNAP_DB` D1, `Cache-Control: no-store`).
  - `POST /api/diagnose` routes through `callGemmaJson()` with `zod` schema verification, `SNAP_KV` failover-safe caching, and single-hop `429` cross-model failover.
- **GitHub + MLH:** Public repo with MIT `LICENSE`, sprint commits, `.github/workflows/gemma-compliance.yml` running `scripts/verify-gemma-only.sh`.

#### 6-Hour Execution Plan (09:30 AM – 03:30 PM)
- **09:30–10:00:** Run `models.list()`, scaffold Vite React + `zod` + `functions/api/health.ts` + `wrangler.toml` (`SNAP_DB` D1 + `SNAP_KV`), set `GEMINI_API_KEY` secret, push repo + MIT `LICENSE` + `verify-gemma-only.sh`.
- **10:00–11:00:** Implement `/api/diagnose` (`callGemmaJson` + `zod` + `SNAP_KV`), `compressImageToBudget()`, and CSS-% SVG `box_2d` overlay. Test on 3 physical photos (1 linear/algebra derivation, 1 nonlinear `ln`/`1/x` step, 1 circuit).
- **11:00–13:00 (Mentorship Window):** Show working slice to mentors at 11:15 AM; build D1 QR Phone-to-Laptop sync + guarded `katex` renderer + AST-guarded `mathjs` verifier (`expr_equiv`, linear `eq_equiv`, solved-assignment witness).
- **13:00–13:45:** Lunch + capture 3 clean offline recovery photos with real intentional errors.
- **13:45–14:55:** Build 3-tier Socratic Hint Ladder, `gemma-4-31b-it` `"Deep Audit"` toggle, and Model Provenance Pill.
- **14:55–15:15:** Prod deploy (`npm run build && npx wrangler pages deploy dist --project-name=hackcember-app`), test QR snap over mobile hotspot, publish Dev.to post.
- **15:15–15:30 (Parc Fermé):** Run `bash scripts/verify-gemma-only.sh`, lock `main`, rehearse 3-minute script twice.

#### 3-Minute Live Demo Script
1. **0:00–0:25 (Hook):** *"Compilers give you a red caret on line 14. Paper notebooks give you nothing."* Point to the live Provenance Pill (`gemma-4-26b-a4b-it via Google Gemini API`).
2. **0:25–1:25 (Live Physical Capture):** Hold up a real handwritten derivation sheet (`3(x - 2) - 4(x + 1) = 5` with an intentional `-4x + 4` sign flip on Step 3), snap via phone QR -> appears on screen in <2s -> click **Diagnose**.
3. **1:25–2:20 (Spatial Socratic + Neuro-Symbolic Loop):** Red box snaps onto Step 3; `MathJS Verified Mismatch` badge confirms non-constant `P(v)/Q(v)` deterministically; step through Hint 1 -> Hint 2 -> KaTeX patch.
4. **2:20–3:00 (Cross-Domain + Deep Audit):** Switch to `Circuit Sketch` on a hand-drawn LED/resistor circuit photo with a reversed diode -> click **Deep Audit (`gemma-4-31b-it`)** -> `Gemma 4 Structural Check` highlights the diode cleanly with zero LaTeX errors -> flash Cloudflare + GitHub Gemma-only CI pass.

#### Why Judges Pick It
Unmistakable visual payoff in 10 seconds, true **text + image** spatial grounding, zero-false-positive neuro-symbolic verification, genuine Socratic pedagogy, and strong Parul University engineering relevance.

---

### Idea #2 (Community & Accessibility Pick): `SevaHUD` — Spatial Multilingual Overlay for Paper Forms, Prescriptions & Campus Notices

#### Problem
In Gujarat, first-year students, parents, and elders regularly confront dense English/Gujarati/Hindi paperwork—hostel/scholarship forms, bank KYC sheets, campus circulars, and handwritten prescriptions. Standard translation apps output a disconnected wall of text, leaving users asking: *"Which exact blank box gets my IFSC code, and is this `5mg` or `50mg`?"*

#### Solved Analogy & Breakpoint Fixes
- **Analogy:** **Aviation Cockpit Heads-Up Display (HUD).** Critical callouts anchor spatially over the exact physical field they govern rather than sitting in a separate manual.
- **Where the analogy breaks & exact fixes:**
  1. *Fine 6–8pt form text & dosages (`5mg` vs `50mg`) blur at `1024px`, yet naive `1600px / 0.84` on dense A4 text can still blow D1's `1 MB` limit:* Use `compressImageToBudget(file, { maxEdge: 1600, startQuality: 0.90, maxBytes: 680 * 1024 })` which dynamically steps quality (`0.90 -> 0.84 -> 0.76 -> 0.68 -> 0.60`) and then longest edge (`1600 -> 1360 -> 1152 -> 960`) **only as far as needed** to stay strictly `<= 680 KB` raw for D1. Add a **Tap-to-Crop Region Zoom** button that sends a crisp native-resolution crop of any small prescription/clause box directly to `/api/hud` (cropped from the original `File` when uploaded locally, or from the transmitted `1600px`/`1360px` canvas when captured via QR).
  2. *Tilted handheld photos clip/collide horizontal inline SVG `<text>` Ghost Fill:* Render **clean numbered HUD pins (`1`, `2`, `3`) at the corner of each `box_2d`** linked by hover/tap highlight to a **Skew-Safe HUD Callout Rail & Clean Filled-Form Summary Card** beside/below the image, plus a client-side contrast/grayscale boost toggle for faded xeroxes.
  3. *Medical/legal hallucination liability on smudged handwriting:* Enforce a mandatory **`legibility_confidence` (`"high" | "medium" | "low"`)** enum in the Gemma 4 schema + `zod` validator. Any `"low"` box turns **amber** and displays `"Unclear handwriting — verify with pharmacist/clerk before acting"` instead of fabricating a dosage.

#### Multimodal Gemma 4 Workflow (Text + Images)
- **Inputs:** Budget-compressed photo (`<= 680 KB`, starting at `1600px / 0.90`) or cropped region + target UI language (`Gujarati`, `Hindi`, `English`) + optional non-PII helper profile (`{"role": "B.Tech Student"}`).
- **Gemma 4 Call (`functions/api/hud.ts`):** Uses `callGemmaJson()` (`gemma-4-26b-a4b-it` default, `gemma-4-31b-it` failover/Deep Audit) with `zod` validation, `400` schema fallback, and failover-safe `SNAP_KV` caching (`sha256(language|profile|imageBase64)` prefix + `modelUsed`), returning `fields[]` (`field_id`, `box_2d`, `category: "blank_input" | "warning" | "dosage" | "deadline"`, `localized_title`, `plain_explanation`, `sample_entry`, `legibility_confidence`).
- **Visual Outputs (100% Gemma 4 + Client Rendering):**
  1. Numbered **HUD Pins** (`1..N`) and highlight frames anchored directly over every blank box or warning clause on the form image.
  2. **Synced HUD Callout Rail / Filled-Form Card:** Selecting or hovering pin `#4` lights up box `#4` on the photo and displays crisp Gujarati/Hindi guidance in an unskewed, collision-free card.
  3. **Browser-native Web Speech API (`window.speechSynthesis`)** read-aloud button (`gu-IN` / `hi-IN` / `en-IN` fallback) for accessibility—zero non-Gemma AI audio models.

#### Partner Architecture
- **Frontend (Cloudflare Pages):** Vite React PWA layout + `compressImageToBudget()` + SVG pin/box highlighter + Skew-Safe Callout Rail + Crop-Zoom canvas + Web Speech controls + Provenance Pill.
- **Backend (`functions/api/*.ts` + `SNAP_DB` + `SNAP_KV`):** `POST /api/hud` (`callGemmaJson()` + `zod`) + `/api/snap/:code` (`SNAP_DB` D1 QR bridge with `<= 950_000` base64 guard).
- **GitHub + MLH:** Public MIT repo, sprint commits, `verify-gemma-only.sh` CI check, 4 anonymized sample form/notice fixtures.

#### 6-Hour Execution Plan (09:30 AM – 03:30 PM)
- **09:30–10:00:** Boot Vite + Cloudflare Pages + `SNAP_DB` + `SNAP_KV` + MIT `LICENSE` + `verify-gemma-only.sh`; verify `gemma-4-26b-a4b-it` returns clean Gujarati Unicode + valid JSON.
- **10:00–11:00:** Build `/api/hud` endpoint + `compressImageToBudget()` (`1600px` target, `<= 680 KB` guarantee) + numbered `box_2d` HUD pins synced with the side Callout Rail.
- **11:00–13:00 (Mentorship Window):** Test live on physical university/bank forms; add D1 QR capture + Tap-to-Crop Region Zoom + mentor prompt tuning.
- **13:00–13:45:** Lunch + print/collect 2 clean demo forms & 1 sample smudged prescription card.
- **13:45–14:55:** Implement `legibility_confidence` amber safety gate, Web Speech read-aloud button, `callGemmaJson()` `400`/`429` handling, and Provenance Pill.
- **14:55–15:30:** Prod deploy `*.pages.dev`, test on mobile phone, publish Dev.to post, freeze & verify at 15:15, rehearse pitch.

#### 3-Minute Live Demo Script
1. **0:00–0:30:** Hold up a dense English bank/scholarship form. *"Translation apps give you a paragraph. SevaHUD points directly to Box 4."*
2. **0:30–1:45:** Snap form (auto-compressed `<= 680 KB` at `1600px` target) -> pick **Gujarati** -> numbered HUD pins snap onto blanks 1–8; tap Pin 4 to see unskewed Gujarati guidance and sample entry in the Callout Card; tap **Read Aloud**.
3. **1:45–2:30:** Snap a smudged prescription test card -> tap **Zoom Crop** on the dosage line -> Gemma 4 flags it in **amber (`low` confidence)** and refuses to guess.
4. **2:30–3:00:** Explain how Google API inference + Gemma 4's Apache 2.0 open weights enable future privacy-sensitive campus/citizen kiosks.

#### Why Judges Pick It
Immediate local impact in Vadodara, solves an intuitive everyday UX problem ("which box do I fill?"), handles dense A4 documents reliably within D1 limits, stays honest via the amber low-confidence gate, and is the lowest-risk 6-hour build.

---

### Idea #3 (Creativity & Engineering Pick): `BenchDiff` — Optical "Git Diff" Auditing Live Builds Against Reference Diagrams & UI Mockups

#### Problem
Software teams have `git diff`; hardware lab students and frontend builders do not. When wiring a breadboard from a lab schematic or implementing a UI from a wireframe, spotting a missing ground jumper, wrong-rail power connection, swapped component value, or missing UI state takes tedious manual inspection.

#### Solved Analogy & Breakpoint Fixes
- **Analogy:** **Semiconductor Automated Optical Inspection (AOI) + `git diff`.** AOI compares a fabricated board against a golden reference to highlight defects.
- **Where the analogy breaks & exact fixes:**
  1. *Pixel subtraction fails on handheld photos (rotation, shadow, perspective):* Pass **both images together** (`[reference_img, build_img]`) to Gemma 4 so it performs topological comparison while ignoring framing/lighting differences.
  2. *Sub-millimeter polarity and 2.54mm single-row shifts (~11px at 896px) are brittle on handheld stage photos:* Use `compressImageToBudget()` (`1280px` target, `<= 680 KB` per image) and constrain live physical breadboard demos to **macroscopically unmistakable, high-contrast 5-component faults**—e.g., (a) **missing black ground jumper** between the `-` blue rail and LED cathode and (b) **red `+5V` jumper plugged into an empty distant row 6+ holes away from the resistor / wrong rail**, or a **missing/swapped high-contrast 220Ω vs 10kΩ resistor**—never single-row offsets or tiny LED flat rims.
  3. *Missing parts have no object to box in `Image B`, and LLM-emitted percentages drift across scans:* Include both nullable (`nullable: true` in `@google/genai` `Schema`) `actual_box_2d: [ymin, xmin, ymax, xmax] | null` **and** `expected_zone_box_2d: [ymin, xmin, ymax, xmax] | null` in `checks[]` (so missing items render a `"Missing in Build"` badge on `Image A` plus a dashed `"Expected Zone"` target on `Image B`). Lock `reference_items[]` once from `Image A` (`POST /api/diff/baseline`) and pass that exact fixed list into every `Image B` scan so `parity_score = Math.round(100 * sumWeights / reference_items.length)` always uses the same denominator (`3/5 = 60%` -> fix faults -> `5/5 = 100%`).

#### Multimodal Gemma 4 Workflow (Text + Images)
- **Inputs:** `Image A (Reference Schematic / Wireframe)` + `Image B (Actual Breadboard / Built App Screenshot)` budget-compressed (`<= 680 KB`, `1280px` target) + mode (`Hardware Bench`, `UI Spec vs Build`) + locked `reference_items[]` from `Image A`.
- **Gemma 4 Call (`functions/api/diff.ts`):** Uses `callGemmaJson()` (`gemma-4-31b-it` default, `gemma-4-26b-a4b-it` quick-scan/failover) with `zod` validation, `400` schema fallback, and failover-safe `SNAP_KV` caching (`sha256(mode|hash(reference_items)|imgA|imgB)` prefix + `modelUsed`). Schema for `checks[]`:
  - `id`, `component`, `status: "matched" | "minor" | "critical"`, `diff_type: "ok" | "missing" | "miswired" | "wrong_value" | "layout_drift"`, `ref_box_2d: [ymin, xmin, ymax, xmax]`, `actual_box_2d: [ymin, xmin, ymax, xmax] | null`, `expected_zone_box_2d: [ymin, xmin, ymax, xmax] | null`, `fix_instruction`.
  - Client computes `parity_score` deterministically against `reference_items.length` (`matched = 1.0`, `minor = 0.5`, `critical = 0.0`).
- **Visual Outputs (100% Gemma 4 + Client Rendering):**
  1. **Synchronized Split-Pane Visual Diff:** Reference on left, Build on right; hovering any item highlights `ref_box_2d` on the left and `actual_box_2d` (or dashed `expected_zone_box_2d` `"Missing"` target) on the right.
  2. **Interactive Fix Checklist** + locked-denominator **Parity Gauge** (`60%` -> fix faults & re-snap via D1 QR -> `100%`) + Markdown QA report export.

#### Partner Architecture
- **Frontend (Cloudflare Pages):** Dual-pane SVG overlay viewer + `compressImageToBudget()` (`1280px` target) + locked `reference_items` parity calculator + Provenance Pill.
- **Backend (`functions/api/*.ts` + `SNAP_DB` + `SNAP_KV`):** `POST /api/diff/baseline`, `POST /api/diff` (`callGemmaJson()` + `zod`), and `/api/snap/:code` (`SNAP_DB` D1 for zero-stale live re-snaps).
- **GitHub + MLH:** Public MIT repo, sprint commits, CI compliance check, and 3 curated Reference/Build test pairs (2 UI wireframe/screenshot pairs + 1 breadboard reference).

#### 6-Hour Execution Plan (09:30 AM – 03:30 PM)
- **09:30–10:00:** Boot Vite + Cloudflare Pages + `SNAP_DB` (D1) + `SNAP_KV` + MIT `LICENSE` + `verify-gemma-only.sh`; verify dual-image payload succeeds cleanly on `gemma-4-31b-it` & `gemma-4-26b-a4b-it`.
- **10:00–11:00:** Build `/api/diff/baseline`, `/api/diff` (with `expected_zone_box_2d`, `zod` validation, & locked `reference_items[]`), and split-pane SVG overlay viewer.
- **11:00–13:00 (Mentorship Window):** Test live against a real physical 5-component breadboard (2 macroscopic faults: missing black ground jumper + red power jumper plugged 6 rows into an empty block) and a UI wireframe/screenshot pair; tune prompt rules with mentors.
- **13:00–13:45:** Lunch + verify overhead lighting and phone angle at booth table.
- **13:45–14:55:** Add D1 QR zero-stale re-snap, Parity Gauge, interactive fix checklist, hover cross-highlighting, `callGemmaJson()` `400`/`429` handling, and Provenance Pill.
- **14:55–15:30:** Deploy `*.pages.dev`, publish Dev.to post, freeze & verify at 15:15, practice live jumper-fix re-scan.

#### 3-Minute Live Demo Script
1. **0:00–0:30:** *"Software has `git diff`. Hardware benches and UI specs don't."*
2. **0:30–1:45:** Load the 5-component schematic on the left (locks `reference_items.length = 5`); snap your physical breadboard on the table (missing black ground jumper + red power wire plugged into an empty distant row) -> deterministic `Parity: 60%`, left pane flags the missing jumper (`expected_zone_box_2d` dashed target on right) and both panes highlight the miswired red jumper.
3. **1:45–2:35:** Plug in the black ground jumper and move the red jumper onto the resistor row live on the table -> re-snap -> D1 delivers the fresh photo in <1.5s -> all 5 `checks[]` pass -> `Parity: 100%`!
4. **2:35–3:00:** Switch to `UI Wireframe vs Live Screenshot` mode for 20 seconds to prove dual-domain generality.

#### Why Judges Pick It
Dual-image topological cross-referencing is visibly harder than single-image captioning, and fixing a physical breadboard live from `60%` to `100%` parity makes your booth the most memorable table in the room.

---

## 4. Day-Of Pit-Wall Checklist (Go / No-Go Gates)

- **09:50 AM Gate:** `curl models.list()` confirmed `gemma-4-*` IDs; Pages project, `SNAP_DB` (D1), & `SNAP_KV` created; `GEMINI_API_KEY` stored in `.dev.vars` + Wrangler Pages secret (never `VITE_*`); MIT `LICENSE` committed.
- **11:00 AM Gate:** One real physical photo goes from browser -> `/api/*` -> Gemma 4 -> `zod`-validated bounding-box UI. Ready for 11:00–13:00 mentors.
- **01:45 PM Gate:** D1 QR phone-to-laptop sync pushes a fresh `< 680 KB` re-snap in <1.5s over mobile hotspot without duplicate API triggers; 3 offline fallback fixtures saved locally (labeled honestly as fallback).
- **03:15 PM Gate (Parc Fermé):** Run `bash scripts/verify-gemma-only.sh` (exits `0`); verify `Model Provenance Pill` displays live Gemma 4 `modelUsed`; deploy final `*.pages.dev`; publish Dev.to article.
- **03:30 PM Freeze:** Submit public GitHub URL, `*.pages.dev` URL, Dev.to link, and pitch summary before Code Freeze closes.
