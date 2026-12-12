import { isApiError } from "@/lib/api/client";

/**
 * Serializable failure returned by server actions, so client components can
 * pick a translated message from `code` / `status` (see
 * src/lib/i18n/apiErrors.ts) and fall back to the API's own `error` text.
 */
export type ActionFailure = {
  success: false;
  error: string;
  code: string;
  status: number;
  details: unknown;
};

export function toActionFailure(err: unknown, fallback: string): ActionFailure {
  if (isApiError(err)) {
    return {
      success: false,
      error: err.message || fallback,
      code: err.code,
      status: err.status,
      details: err.details ?? null,
    };
  }
  return {
    success: false,
    error: err instanceof Error && err.message ? err.message : fallback,
    code: "unknown",
    status: 0,
    details: null,
  };
}

export function validationFailure(message: string): ActionFailure {
  return { success: false, error: message, code: "validation_failed", status: 400, details: null };
}
