import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, format, type KeyOf, type Locale, type Vars } from "./define";
import { registry, type Namespace, type Registry } from "./registry";

/** The visitor's language, from the `locale` cookie (French by default). */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return value === "en" || value === "fr" ? value : DEFAULT_LOCALE;
}

export type T<N extends Namespace> = (key: KeyOf<Registry[N]>, vars?: Vars) => string;

/** Server components: `const t = await getT("wsEvents"); t("title")`. */
export async function getT<N extends Namespace>(ns: N, locale?: Locale): Promise<T<N>> {
  const loc = locale ?? (await getLocale());
  const m = registry[ns] as { en: Record<string, string>; fr: Record<string, string> };
  return (key, vars) => format(m[loc], m.en, key as string, vars);
}
