import { useState, type ChangeEvent } from "react";
import type { DiagnoseResponse } from "../shared/types";
import { fixture } from "../shared/fixture";
import { compressImage, type CompressedImage } from "./lib/compressImage";
import { diagnose } from "./lib/api";
import { OverlayViewer } from "./components/OverlayViewer";
import { HintPanel } from "./components/HintPanel";
import { ConfirmLines } from "./components/ConfirmLines";

function createDemoImageDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000">
    <rect width="1000" height="1000" fill="#f8f9fc"/>
    <text x="120" y="185" font-family="monospace" font-size="56" fill="#1a1d27">2(x+3)=14</text>
    <text x="120" y="385" font-family="monospace" font-size="56" fill="#1a1d27">2x+3=14</text>
    <text x="120" y="585" font-family="monospace" font-size="56" fill="#1a1d27">x=5.5</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("demo") === "1";
}

export function App() {
  const demo = isDemoMode();

  const [image, setImage] = useState<CompressedImage | null>(() =>
    demo ? { base64: "", dataUrl: createDemoImageDataUrl() } : null
  );
  const [result, setResult] = useState<DiagnoseResponse | null>(() =>
    demo ? fixture : null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    setResult(null);
    setHintsShown(0);

    try {
      const compressed = await compressImage(file);
      setImage(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not read the selected image."
      );
    }
  }

  async function runDiagnose(correctedLines?: string[]) {
    if (!image || !image.base64) return;

    setLoading(true);
    setError(null);

    try {
      const nextResult = await diagnose({
        imageBase64: image.base64,
        mimeType: "image/jpeg",
        ...(correctedLines ? { correctedLines } : {}),
      });
      setResult(nextResult);
      setHintsShown(0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleNextHint() {
    if (!result) return;
    setHintsShown((prev) => Math.min(prev + 1, result.hints.length));
  }

  function handleRecheck(texts: string[]) {
    void runDiagnose(texts);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-title-row">
          <h1>CaretLab ^</h1>
          <span className="badge">Gemma 4 · Algebra &amp; Calculus</span>
          {demo && <span className="sample-badge">SAMPLE DATA</span>}
        </div>
        <p className="app-subtitle">Find the line where it went wrong</p>
      </header>

      <main className="app-main">
        <section className="app-left">
          <div className="controls">
            <label className="upload-label">
              <span>Upload photo</span>
              <input
                type="file"
                accept="image/*"
                disabled={loading}
                onChange={handleFileChange}
              />
            </label>

            <button
              type="button"
              className="primary-btn"
              disabled={loading || !image || !image.base64}
              onClick={() => void runDiagnose()}
            >
              {loading ? "Reading your work..." : "Find my mistake"}
            </button>
          </div>

          {loading && (
            <p className="status-loading" role="status">
              Reading your work...
            </p>
          )}

          {error && (
            <p className="status-error" role="alert">
              {error}
            </p>
          )}

          {image ? (
            <OverlayViewer
              src={image.dataUrl}
              lines={result?.lines ?? []}
              errorLineId={result?.errorLineId ?? null}
            />
          ) : (
            <div className="empty-state">
              <strong>Upload a handwritten algebra or calculus photo</strong>
              <span>
                CaretLab locates the first broken step and reveals hints one at a time.
              </span>
              <a href="?demo=1">Try sample problem</a>
            </div>
          )}
        </section>

        <section className="app-right">
          {result && result.errorLineId === null && (
            <div className="status-success" style={{ color: "#3ecf8e" }}>
              No mistake found
            </div>
          )}

          {result && (
            <>
              <HintPanel
                result={result}
                shown={hintsShown}
                onNext={handleNextHint}
              />
              <ConfirmLines
                lines={result.lines}
                busy={loading || !image?.base64}
                onRecheck={handleRecheck}
              />
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
