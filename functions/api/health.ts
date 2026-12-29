import { GEMMA_MODELS } from "../../server/gemma";

export const onRequestGet: PagesFunction<{ GEMINI_API_KEY?: string }> = async (
  context,
) => {
  const keyConfigured = Boolean(context.env.GEMINI_API_KEY?.trim());
  return Response.json({
    ok: true,
    models: [...GEMMA_MODELS],
    keyConfigured,
  });
};
