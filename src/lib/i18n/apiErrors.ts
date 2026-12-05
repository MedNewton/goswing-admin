"use client";

import { translate } from "./client";
import type { Locale, TranslationKey } from "./index";

type FailureLike = { code: string; status: number; error: string };

/**
 * Translated message for a server-action failure (src/lib/api/actionError.ts).
 * `overrides` maps an API `code`, or `status:<n>`, to a more specific key.
 */
export function actionErrorMessage(
  locale: Locale,
  failure: FailureLike,
  overrides: Partial<Record<string, TranslationKey>> = {},
): string {
  const specific = overrides[failure.code] ?? overrides[`status:${failure.status}`];
  if (specific) return translate(locale, specific);
  if (failure.code === "no_organizer") return translate(locale, "apiError.noOrganizer");
  if (failure.status === 403 || failure.code === "role_forbidden") {
    return translate(locale, "apiError.forbidden");
  }
  if (failure.status === 401) return translate(locale, "apiError.session");
  if (failure.status === 404) return translate(locale, "apiError.notFound");
  if (failure.code === "validation_failed" && failure.error) {
    return `${translate(locale, "apiError.validation")} ${failure.error}`;
  }
  return failure.error || translate(locale, "apiError.generic");
}
