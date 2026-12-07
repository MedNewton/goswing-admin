import { isApiError, isMissingRoute } from "@/lib/api/client";

/** What every server action of these areas returns (FRONTEND.md rule 4). */
export type Result<T = undefined> = { ok: true; data: T } | { ok: false; code: string; message: string; details?: unknown };

export function ok(): Result;
export function ok<T>(data: T): Result<T>;
export function ok<T>(data?: T): Result<T | undefined> {
  return { ok: true, data };
}

/** API error → failure. `missing` = route not deployed yet (the UI says "not available yet"). */
export function fail(error: unknown): { ok: false; code: string; message: string; details?: unknown } {
  if (isMissingRoute(error)) return { ok: false, code: "missing", message: "" };
  if (isApiError(error)) return { ok: false, code: error.status === 403 && error.code.startsWith("http_") ? "forbidden" : error.code, message: error.message, details: error.details };
  if (error instanceof Error && "digest" in error) throw error;
  return { ok: false, code: "network", message: error instanceof Error ? error.message : String(error) };
}

export function invalid(message = ""): { ok: false; code: string; message: string } {
  return { ok: false, code: "validation_failed", message };
}
