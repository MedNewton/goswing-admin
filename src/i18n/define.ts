export type Locale = "fr" | "en";
export const LOCALES: readonly Locale[] = ["fr", "en"];
export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "locale";

/**
 * One namespace of UI strings. French must have exactly the English keys
 * (TypeScript checks it). Plurals: add `key_one` and `key_other` and pass
 * `{ count }` to t(). Variables: "{name}" in the string, `{ name }` in t().
 */
export function defineMessages<const E extends Record<string, string>>(m: {
  en: E;
  fr: { [K in keyof E]: string };
}) {
  return m;
}

export type Vars = Record<string, string | number>;

export function format(
  table: Record<string, string>,
  fallback: Record<string, string>,
  key: string,
  vars?: Vars,
): string {
  let k = key;
  if (vars && typeof vars.count === "number") {
    const plural = `${key}_${vars.count === 1 ? "one" : "other"}`;
    if (plural in table || plural in fallback) k = plural;
  }
  const raw = table[k] ?? fallback[k] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) =>
    name in vars ? String(vars[name]) : m,
  );
}

/** Keys usable with t(): plural keys are reachable through their base name. */
export type KeyOf<M extends { en: Record<string, string> }> =
  | Exclude<keyof M["en"], `${string}_one` | `${string}_other`>
  | (keyof M["en"] extends infer K
      ? K extends `${infer B}_one`
        ? B
        : never
      : never);
