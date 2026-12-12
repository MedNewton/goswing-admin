import { isClerkAPIResponseError } from "@clerk/nextjs/errors";

/** Keys of the `auth` namespace used for Clerk errors. */
export type AuthErrorKey =
  | "errEmailTaken"
  | "errAccountNotFound"
  | "errBadPassword"
  | "errPwned"
  | "errWeakPassword"
  | "errBadCode"
  | "errCodeExpired"
  | "errTooMany"
  | "errInvalidEmail"
  | "errMissing"
  | "errOauthOnly"
  | "errLocked"
  | "errNotAllowed"
  | "errConsent"
  | "errAlreadySignedIn"
  | "errNetwork"
  | "errGeneric";

const BY_CODE: Record<string, AuthErrorKey> = {
  form_identifier_exists: "errEmailTaken",
  form_identifier_not_found: "errAccountNotFound",
  invitation_account_not_exists: "errAccountNotFound",
  form_password_incorrect: "errBadPassword",
  form_password_pwned: "errPwned",
  form_password_length_too_short: "errWeakPassword",
  form_password_not_strong_enough: "errWeakPassword",
  form_password_validation_failed: "errWeakPassword",
  form_password_size_in_bytes_exceeded: "errWeakPassword",
  form_code_incorrect: "errBadCode",
  verification_failed: "errBadCode",
  verification_expired: "errCodeExpired",
  too_many_requests: "errTooMany",
  form_param_format_invalid: "errInvalidEmail",
  form_param_nil: "errMissing",
  strategy_for_user_invalid: "errOauthOnly",
  user_locked: "errLocked",
  not_allowed_access: "errNotAllowed",
  sign_up_restricted: "errNotAllowed",
  form_param_legal_accepted_missing: "errConsent",
  legal_accepted_required: "errConsent",
  session_exists: "errAlreadySignedIn",
  identifier_already_signed_in: "errAlreadySignedIn",
};

/** Turn any Clerk failure into a friendly, translated message key. */
export function clerkErrorKey(err: unknown): AuthErrorKey {
  if (isClerkAPIResponseError(err)) {
    for (const e of err.errors) {
      const key = BY_CODE[e.code];
      const meta = e.meta as { paramName?: unknown } | undefined;
      const param = typeof meta?.paramName === "string" ? meta.paramName : "";
      if (key) {
        // A bad email format and a bad password format share one code.
        if (key === "errInvalidEmail" && param && !/email|identifier/i.test(param)) return "errWeakPassword";
        return key;
      }
      if (/password/i.test(param)) return "errWeakPassword";
    }
    if (err.status === 429) return "errTooMany";
    return "errGeneric";
  }
  if (err instanceof TypeError || (err instanceof Error && /network|fetch/i.test(err.message))) return "errNetwork";
  return "errGeneric";
}
