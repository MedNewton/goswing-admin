"use client";

import { useT } from "@/i18n/client";
import { CONTACT } from "../config";
import { ERROR_KEY, type FieldErrorCode, type FormResult } from "./result";

/** Error line under a public form: invalid fields, route not deployed, or rate limited. */
export function FormAlert({ result }: { result: FormResult | null }) {
  const t = useT("site");
  if (!result || result.ok) return null;
  const text =
    result.reason === "invalid"
      ? t("errCheck")
      : result.reason === "rateLimited"
        ? t("errRateLimited")
        : t("errUnavailable", { email: CONTACT.hello });
  return (
    <p role="alert" className="m-0 rounded-tile bg-danger-soft px-4 py-3 text-sm font-bold leading-relaxed text-danger">
      {result.reason === "unavailable" ? (
        <>
          {text.replace(CONTACT.hello, "")}
          <a href={`mailto:${CONTACT.hello}`} className="font-extrabold text-danger underline hover:text-danger">
            {CONTACT.hello}
          </a>
        </>
      ) : (
        text
      )}
    </p>
  );
}

/** Text for one field error code (or undefined). */
export function useFieldError() {
  const t = useT("site");
  return (code: FieldErrorCode | undefined) => (code ? t(ERROR_KEY[code]) : undefined);
}
