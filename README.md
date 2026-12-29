# CaretLab ^

Find the line where your handwritten algebra went wrong.

## The Problem

When working through handwritten algebra, getting the wrong final answer is frustrating because it is hard to tell *which* step broke. Standard solvers give away the full solution immediately instead of pointing to the exact line where reasoning diverged.

## How It Works

1. **Upload or take a photo** of handwritten algebra.
2. Press **Find my mistake**.
3. CaretLab highlights **only the first wrong line** with a red bounding box and a `^` caret underneath—later lines that merely carry that mistake forward are not flagged as new errors.
4. Press **Next hint** to reveal up to 3 progressive hints:
   - **Where**: where to look, without giving away the fix
   - **Rule**: which algebraic rule was broken
   - **Fix**: the corrected line
5. If a handwritten line was misread, edit it under **Is this what you wrote?** and press **Check again**.
6. If every step is valid, CaretLab shows a green **No mistake found** message.

You can also open the app with `?demo=1` to test the UI with built-in sample data without calling the API.

## Architecture

```text
Browser (React + TypeScript + Vite)
  compress photo (max 1600px JPEG) -> POST /api/diagnose
      Cloudflare Pages Function (holds GEMINI_API_KEY)
          -> @google/genai -> Google Gemini API (Gemma 4) -> JSON -> zod validation
  <- DiagnoseResponse (lines, errorLineId, 3 hints, summary, model, ms)
```

- **Frontend (`src/`)**: React, TypeScript, plain CSS, client-side JPEG compression via `createImageBitmap` and `<canvas>`.
- **Backend (`functions/api/`, `server/`)**: Cloudflare Pages Functions (`POST /api/diagnose`, `GET /api/health`) that keep `GEMINI_API_KEY` strictly on the server.
- **Shared Contract (`shared/types.ts`)**: Shared TypeScript interfaces between client and server.

## How Gemma 4 Is Used

CaretLab uses **only** Google Gemma 4 models through the Google Gemini API (`@google/genai`):

- **Primary model**: `gemma-4-26b-a4b-it` with `temperature: 0`, `responseMimeType: "application/json"`, and `thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }`.
- **Fallback model**: `gemma-4-31b-it` is tried once if the primary call hits HTTP `429`, `500`, `503`, or a `45s` timeout.
- **Compatibility retry**: on HTTP `400`, the server retries once without `responseMimeType` and `thinkingConfig`.
- **Strict validation**: responses are parsed for JSON and validated with `zod` (checking `0..1000` bounding box coordinates, valid `errorLineId`, and exactly 3 hints when an error is present).
- **Compliance check**: run `bash scripts/verify-gemma-only.sh` to verify no other model providers, gateways, or client-side API keys exist in the codebase.

## Setup and Deploy

### Prerequisites

- Node.js and npm
- A Google Gemini API key (`GEMINI_API_KEY`)
- A Cloudflare account (for deployment)

### Local Development

```bash
npm install
echo "GEMINI_API_KEY=paste_key_here" > .dev.vars
npm run build
npx wrangler pages dev dist
```

Open the local URL printed by Wrangler. Rebuild (`npm run build`) after UI changes.

### Deploy to Cloudflare Pages

```bash
bash scripts/verify-gemma-only.sh
npx wrangler login
npx wrangler pages project create caretlab --production-branch=main
npx wrangler pages secret put GEMINI_API_KEY --project-name=caretlab
npm run build
npx wrangler pages deploy dist --project-name=caretlab
```

Check `/api/health` on the deployed site to confirm `keyConfigured: true`.

## Limits

- **Algebra only**: designed for step-by-step handwritten algebra, not other math topics or subjects.
- **Can be wrong**: Gemma 4 can misread messy handwriting or misidentify an error or bounding box. Use **Is this what you wrote?** to correct misread lines.
- **Needs internet**: requires an active internet connection to reach the Cloudflare Pages Function and Google Gemini API.

## Roadmap (Not Built)

The following features are **not built** yet and are out of scope for the current version:

- **Code mode** *(not built)*: line-by-line mistake detection for handwritten or photographed code.
- **Circuit mode** *(not built)*: analyzing handwritten circuit diagrams.
- **Offline mode** *(not built)*: running local/on-device models without internet access.

## License

[MIT](LICENSE)
