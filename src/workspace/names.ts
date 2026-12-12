/**
 * Name helpers shared by the workspace (server and client).
 */

const LETTERS = /[^\p{L}\p{N}]/gu;

/**
 * Up to two initials from a name, skipping anything that is not a letter or a digit:
 * "[seed] Nordic Sound Promotions" → "SP", "Studio Neuf" → "SN", "" → "?".
 */
export function initialsOf(name: string | null | undefined): string {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(LETTERS, ""))
    .filter(Boolean);
  const first = words[0];
  if (!first) return "?";
  const last = words.length > 1 ? words[words.length - 1] : null;
  return (Array.from(first)[0]! + (last ? Array.from(last)[0]! : "")).toUpperCase();
}

/** Initials sent by the API when they are real letters, else computed here (the API sends "[N" for "[seed] …"). */
export function cleanInitials(fromApi: string | null | undefined, name: string): string {
  return fromApi && /^[\p{L}\p{N}]{1,3}$/u.test(fromApi) ? fromApi.toUpperCase() : initialsOf(name);
}

/**
 * A person's display name, or null when the API has none. Without a saved profile
 * name the API echoes the Clerk user id ("user_3Mk2…") as `displayName`: never show that.
 */
export function personName(displayName: string | null | undefined, userId?: string | null): string | null {
  const n = displayName?.trim();
  if (!n) return null;
  if ((userId && n === userId) || /^user_[A-Za-z0-9]{16,}$/.test(n)) return null;
  return n;
}
