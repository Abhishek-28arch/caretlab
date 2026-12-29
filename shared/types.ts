export type Box = [number, number, number, number]; // ymin, xmin, ymax, xmax, 0..1000

export interface Line {
  id: number;
  text: string;
  box_2d: Box;
}

export interface DiagnoseRequest {
  imageBase64: string;              // no "data:" prefix
  mimeType: "image/jpeg";
  correctedLines?: string[];        // set when the user fixes a misread
}

export interface DiagnoseResponse {
  lines: Line[];
  errorLineId: number | null;       // null = no mistake
  hints: string[];                  // exactly 3 if errorLineId is set, else []
  summary: string;
  model: string;
  ms: number;
}

export interface ApiError {
  error: string;
}
