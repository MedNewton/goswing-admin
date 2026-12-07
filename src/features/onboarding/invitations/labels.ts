import type { T } from "@/i18n/server";

const PERMS = ["entry", "music", "social", "events", "finance", "team"] as const;

/** "Admin" / "Member · Door, Music" for an invitation. */
export function roleLabel(t: T<"onboarding">, role: string, permissions: string[]): string {
  const r = role === "owner" ? t("roleOwner") : role === "admin" ? t("roleAdmin") : t("roleMember");
  if (role !== "member") return r;
  const p = permissions.filter((x): x is (typeof PERMS)[number] => (PERMS as readonly string[]).includes(x)).map((x) => t(`perm_${x}`));
  return p.length ? `${r} · ${p.join(", ")}` : r;
}
