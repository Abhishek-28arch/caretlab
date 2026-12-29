import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Line } from "../../shared/types";

export interface ConfirmLinesProps {
  lines: Line[];
  busy: boolean;
  onRecheck: (texts: string[]) => void;
}

export function ConfirmLines({ lines, busy, onRecheck }: ConfirmLinesProps) {
  const [texts, setTexts] = useState<string[]>(() =>
    lines.map((line) => line.text)
  );

  useEffect(() => {
    setTexts(lines.map((line) => line.text));
  }, [lines]);

  const handleChange = (index: number, value: string) => {
    setTexts((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onRecheck(texts);
  };

  return (
    <section className="panel confirm-lines" aria-label="Confirm transcribed lines">
      <h2 className="confirm-heading">Is this what you wrote?</h2>

      <form className="confirm-form" onSubmit={handleSubmit}>
        <div className="confirm-list">
          {lines.map((line, index) => (
            <label key={line.id} className="confirm-row">
              <span className="confirm-line-num mono">{line.id}.</span>
              <input
                type="text"
                className="confirm-input mono"
                value={texts[index] ?? ""}
                disabled={busy}
                onChange={(event) => handleChange(index, event.target.value)}
                aria-label={`Line ${line.id}`}
              />
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="btn-secondary"
          disabled={busy}
        >
          Check again
        </button>
      </form>
    </section>
  );
}
