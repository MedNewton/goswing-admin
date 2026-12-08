import type { VCode } from "./actions";
import type { DocType, VDocument } from "./types";

/** Toast message key for a failed verification write. */
export function errKey(code: VCode) {
  const map = {
    missing: "errMissing",
    locked: "errLocked",
    type: "errType",
    size: "errSize",
    file_rejected: "errFileRejected",
    validation: "errValidation",
    outdated: "signOutdated",
    legal_info_required: "signNeedsLegal",
    incomplete: "errIncomplete",
    forbidden: "errForbidden",
    not_found: "errNotFound",
    error: "errGeneric",
  } as const;
  return map[code];
}

/** Rows shown when route 234 is not deployed: the expected documents for the partner type (spec § E.1). */
export function defaultDocuments(kind: "venue" | "organizer"): VDocument[] {
  const row = (type: DocType, requirement: VDocument["requirement"]): VDocument => ({ id: null, type, requirement, venueId: null, venueName: null, state: "missing", fileName: null, links: [], rejectionReason: null });
  return kind === "venue"
    ? [row("registration", "required"), row("legal_rep_id", "required"), row("venue_address", "required"), row("alcohol_licence", "if_applicable")]
    : [row("registration", "required"), row("legal_rep_id", "required"), row("past_events", "optional")];
}
