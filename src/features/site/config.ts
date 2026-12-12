/**
 * Site configuration for the public pages: contact addresses, store and
 * social links. Store and social URLs come from the environment; when one
 * is not set the page hides that link instead of linking to a placeholder.
 */

export const SITE_DOMAIN = "gooswing.com";

export const CONTACT = {
  hello: `hello@${SITE_DOMAIN}`,
  support: `support@${SITE_DOMAIN}`,
  partners: `partners@${SITE_DOMAIN}`,
  privacy: `privacy@${SITE_DOMAIN}`,
  sales: `sales@${SITE_DOMAIN}`,
  legal: `legal@${SITE_DOMAIN}`,
} as const;

function url(value: string | undefined): string | null {
  if (!value) return null;
  return value.startsWith("https://") ? value : null;
}

export type StoreLinks = { appStore: string | null; playStore: string | null };

/** App Store / Google Play URLs (`NEXT_PUBLIC_APP_STORE_URL`, `NEXT_PUBLIC_PLAY_STORE_URL`). */
export function storeLinks(): StoreLinks {
  return {
    appStore: url(process.env.NEXT_PUBLIC_APP_STORE_URL),
    playStore: url(process.env.NEXT_PUBLIC_PLAY_STORE_URL),
  };
}

export type SocialLink = { kind: "instagram" | "tiktok" | "linkedin"; href: string };

/** Social profiles (`NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_TIKTOK_URL`, `NEXT_PUBLIC_LINKEDIN_URL`). */
export function socialLinks(): SocialLink[] {
  const all: { kind: SocialLink["kind"]; href: string | null }[] = [
    { kind: "instagram", href: url(process.env.NEXT_PUBLIC_INSTAGRAM_URL) },
    { kind: "tiktok", href: url(process.env.NEXT_PUBLIC_TIKTOK_URL) },
    { kind: "linkedin", href: url(process.env.NEXT_PUBLIC_LINKEDIN_URL) },
  ];
  return all.filter((l): l is SocialLink => l.href !== null);
}
