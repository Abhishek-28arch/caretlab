import { z } from "zod";
import { diagnose } from "../../server/gemma";
import type { ApiError } from "../../shared/types";

const MAX_IMAGE_BASE64_LENGTH = 2_000_000;

const DiagnoseRequestSchema = z.object({
  imageBase64: z.string().min(1),
  mimeType: z.literal("image/jpeg"),
  correctedLines: z.array(z.string()).optional(),
});

function jsonError(error: string, status: number): Response {
  const body: ApiError = { error };
  return Response.json(body, { status });
}

export const onRequestPost: PagesFunction<{ GEMINI_API_KEY?: string }> = async (
  context,
) => {
  const apiKey = context.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonError("Server configuration error: missing API key.", 500);
  }

  let rawBody: unknown;
  try {
    rawBody = await context.request.json();
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const parsed = DiagnoseRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("Invalid request body. Expected JPEG imageBase64.", 400);
  }

  if (parsed.data.imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
    return jsonError("Image is too large. Please use a smaller photo.", 413);
  }

  try {
    const result = await diagnose(apiKey, parsed.data);
    return Response.json(result);
  } catch {
    return jsonError(
      "Could not analyze the image right now. Please try again.",
      502,
    );
  }
};
