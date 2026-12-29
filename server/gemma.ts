import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import type { Box, DiagnoseRequest, DiagnoseResponse, Line } from "../shared/types";
import { buildPrompt } from "./prompt";

export const GEMMA_MODELS = ["gemma-4-26b-a4b-it", "gemma-4-31b-it"] as const;
type GemmaModel = (typeof GEMMA_MODELS)[number];

const ATTEMPT_TIMEOUT_MS = 45_000;

const ResponseSchema = z.object({
  lines: z.array(
    z.object({
      id: z.number().int(),
      text: z.string(),
      box_2d: z.tuple([z.number(), z.number(), z.number(), z.number()]),
    }),
  ),
  errorLineId: z.number().int().nullable(),
  hints: z.array(z.string()),
  summary: z.string(),
});

class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Model request timed out after ${ms}ms`);
    this.name = "TimeoutError";
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new TimeoutError(ms)), ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  });
}

function getHttpStatus(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) {
    return undefined;
  }
  const record = err as { status?: unknown; statusCode?: unknown };
  if (typeof record.status === "number") {
    return record.status;
  }
  if (typeof record.statusCode === "number") {
    return record.statusCode;
  }
  return undefined;
}

function shouldFallback(err: unknown): boolean {
  if (err instanceof TimeoutError) {
    return true;
  }
  const status = getHttpStatus(err);
  return status === 429 || status === 500 || status === 503;
}

function extractJsonObject(raw: string): string {
  const start = raw.indexOf("{");
  if (start === -1) {
    throw new Error("No JSON object found in model response");
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }

  throw new Error("Unterminated JSON object in model response");
}

function clampCoord(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error("Box coordinate is not a finite number");
  }
  return Math.min(1000, Math.max(0, Math.round(value)));
}

function validateAndNormalize(
  rawText: string,
  model: GemmaModel,
  startedAt: number,
): DiagnoseResponse {
  const jsonSlice = extractJsonObject(rawText);
  const parsed = ResponseSchema.parse(JSON.parse(jsonSlice));

  const lines: Line[] = parsed.lines.map((line) => {
    const [rawYmin, rawXmin, rawYmax, rawXmax] = line.box_2d;
    const ymin = clampCoord(rawYmin);
    const xmin = clampCoord(rawXmin);
    const ymax = clampCoord(rawYmax);
    const xmax = clampCoord(rawXmax);

    if (ymax <= ymin || xmax <= xmin) {
      throw new Error(`Invalid bounding box for line ${line.id}`);
    }

    const box_2d: Box = [ymin, xmin, ymax, xmax];
    return {
      id: line.id,
      text: line.text,
      box_2d,
    };
  });

  if (parsed.errorLineId !== null) {
    const matchesLine = lines.some((line) => line.id === parsed.errorLineId);
    if (!matchesLine) {
      throw new Error(`errorLineId ${parsed.errorLineId} does not match any line`);
    }
    if (parsed.hints.length !== 3) {
      throw new Error(`Expected 3 hints when errorLineId is set, got ${parsed.hints.length}`);
    }
  }

  return {
    lines,
    errorLineId: parsed.errorLineId,
    hints: parsed.errorLineId === null ? [] : parsed.hints,
    summary: parsed.summary,
    model,
    ms: Date.now() - startedAt,
  };
}

async function generateWithConfig(
  ai: GoogleGenAI,
  model: GemmaModel,
  req: DiagnoseRequest,
  useStructuredConfig: boolean,
): Promise<string> {
  const config = useStructuredConfig
    ? {
        temperature: 0,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      }
    : {
        temperature: 0,
      };

  const res = await withTimeout(
    ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: req.mimeType, data: req.imageBase64 } },
            { text: buildPrompt(req.correctedLines) },
          ],
        },
      ],
      config,
    }),
    ATTEMPT_TIMEOUT_MS,
  );

  if (!res.text) {
    throw new Error(`Empty response from ${model}`);
  }
  return res.text;
}

async function callModel(
  ai: GoogleGenAI,
  model: GemmaModel,
  req: DiagnoseRequest,
): Promise<string> {
  try {
    return await generateWithConfig(ai, model, req, true);
  } catch (err) {
    if (getHttpStatus(err) === 400) {
      return await generateWithConfig(ai, model, req, false);
    }
    throw err;
  }
}

export async function diagnose(
  apiKey: string,
  req: DiagnoseRequest,
): Promise<DiagnoseResponse> {
  const startedAt = Date.now();
  const ai = new GoogleGenAI({ apiKey });

  let activeModel: GemmaModel = GEMMA_MODELS[0];
  let rawText: string;

  try {
    rawText = await callModel(ai, activeModel, req);
  } catch (err) {
    if (!shouldFallback(err)) {
      throw err;
    }
    activeModel = GEMMA_MODELS[1];
    rawText = await callModel(ai, activeModel, req);
  }

  return validateAndNormalize(rawText, activeModel, startedAt);
}
