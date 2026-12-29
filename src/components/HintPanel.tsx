import type { DiagnoseResponse } from "../../shared/types";

export interface HintPanelProps {
  result: DiagnoseResponse;
  shown: number;
  onNext: () => void;
}

const HINT_LABELS = ["Where", "Rule", "Fix"] as const;

export function HintPanel({ result, shown, onNext }: HintPanelProps) {
  const visibleHints = result.hints.slice(0, Math.max(0, shown));
  const hasMoreHints = shown < result.hints.length;

  return (
    <section className="panel hint-panel" aria-label="Hints">
      <p className="hint-summary">{result.summary}</p>

      {visibleHints.length > 0 && (
        <ol className="hint-list">
          {visibleHints.map((hint, index) => (
            <li key={index} className="hint-item">
              <span className="hint-label">
                {HINT_LABELS[index] ?? `Hint ${index + 1}`}
              </span>
              <span
                className={
                  index === 2 ? "hint-text mono" : "hint-text"
                }
              >
                {hint}
              </span>
            </li>
          ))}
        </ol>
      )}

      {result.hints.length > 0 && (
        <div className="hint-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={onNext}
            disabled={!hasMoreHints}
          >
            Next hint
          </button>
        </div>
      )}

      <p className="hint-meta">
        {result.model} · {(result.ms / 1000).toFixed(1)}s
      </p>
    </section>
  );
}
