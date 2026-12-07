"use client";

import { useCallback } from "react";
import { useT } from "@/i18n/client";

/** Failure code from a server action → the sentence for a toast. */
export function useErrorText() {
  const t = useT("wsVenues");
  const c = useT("common");
  return useCallback(
    (r: { code: string }) => {
      switch (r.code) {
        case "missing":
          return t("errMissing");
        case "forbidden":
        case "forbidden_permission":
        case "role_forbidden":
          return t("errForbidden");
        case "validation_failed":
          return t("errInvalid");
        case "confirm_name_mismatch":
          return t("errConfirmName");
        case "too_large":
          return t("errTooLarge");
        case "bad_type":
          return t("errBadType");
        case "gallery_full":
          return t("errGalleryFull");
        case "request_not_pending":
          return t("errNotPending");
        case "conflict":
          return t("errConflict");
        case "network":
          return c("errorNetwork");
        default:
          return c("errorGeneric");
      }
    },
    [t, c],
  );
}
