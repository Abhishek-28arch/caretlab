import type {
  ApiError,
  DiagnoseRequest,
  DiagnoseResponse,
} from "../../shared/types";

export async function diagnose(
  req: DiagnoseRequest
): Promise<DiagnoseResponse> {
  const res = await fetch("/api/diagnose", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  if (!res.ok) {
    let message = res.statusText || `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as Partial<ApiError>;
      if (typeof data.error === "string" && data.error.trim().length > 0) {
        message = data.error;
      }
    } catch {
      // Response body was not valid JSON; keep status-based message.
    }
    throw new Error(message);
  }

  return (await res.json()) as DiagnoseResponse;
}
