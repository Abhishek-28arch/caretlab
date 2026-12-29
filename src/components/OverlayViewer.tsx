import type { CSSProperties } from "react";
import type { Line } from "../../shared/types";

export interface OverlayViewerProps {
  src: string;
  lines: Line[];
  errorLineId: number | null;
}

export function OverlayViewer({ src, lines, errorLineId }: OverlayViewerProps) {
  const errorLine =
    errorLineId !== null
      ? lines.find((line) => line.id === errorLineId) ?? null
      : null;

  let boxStyle: CSSProperties | undefined;
  if (errorLine) {
    const [y1, x1, y2, x2] = errorLine.box_2d;
    boxStyle = {
      top: `${y1 / 10}%`,
      left: `${x1 / 10}%`,
      height: `${(y2 - y1) / 10}%`,
      width: `${(x2 - x1) / 10}%`,
    };
  }

  return (
    <div className="overlay-viewer">
      <div className="overlay-wrapper">
        <img
          className="overlay-image"
          src={src}
          alt="Handwritten algebra work"
        />
        {errorLine && boxStyle && (
          <div className="overlay-box" style={boxStyle} aria-label="First error line">
            <span className="overlay-caret" aria-hidden="true">
              ^
            </span>
          </div>
        )}
      </div>

      {errorLineId === null && (
        <div className="status-success" role="status">
          No mistake found
        </div>
      )}
    </div>
  );
}
