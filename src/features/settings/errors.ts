const CODES = ["missing", "validation_failed", "file_type", "file_size", "owner_cannot_leave", "sole_owner", "confirm_word", "rate_limited"] as const;

type Key = `err_${(typeof CODES)[number]}` | "err_generic";

/** Translated message for a failed settings action. */
export function settingsError(t: (k: Key) => string, code: string): string {
  return (CODES as readonly string[]).includes(code) ? t(`err_${code}` as Key) : t("err_generic");
}

type ClerkKey = "err_password_incorrect" | "err_password_pwned" | "err_password_weak" | "err_reverify" | "err_generic";

/** Translated message for a Clerk error (password, sessions). */
export function clerkError(t: (k: ClerkKey) => string, err: unknown): string {
  const code = (err as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code ?? "";
  if (code === "form_password_incorrect") return t("err_password_incorrect");
  if (code === "form_password_pwned") return t("err_password_pwned");
  if (code.startsWith("form_password")) return t("err_password_weak");
  if (code.includes("reverification")) return t("err_reverify");
  return t("err_generic");
}
