"use client";

import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { useTransition } from "react";
import { CircleHelp, Lock, LogOut, Menu as MenuIcon, Plus, Settings, Smartphone, User, UserCog } from "lucide-react";
import { setLocale, useLocale, useT } from "@/i18n/client";
import { Avatar } from "@/ui/Avatar";
import { Menu, type MenuItem } from "@/ui/Menu";
import { Segmented } from "@/ui/Chip";
import { switchPartner } from "../actions";
import { profileSub } from "./profileSub";
import { WorkspaceSearch } from "./Search";
import { NotificationsBell } from "./Notifications";
import type { ShellData } from "./types";

export function TopBar({ data, onOpenNav }: { data: ShellData; onOpenNav: () => void }) {
  const t = useT("ws");
  const locale = useLocale();
  const { signOut } = useClerk();
  const [, startTransition] = useTransition();
  const p = data.partner;
  const sub = p ? profileSub({ partnerType: p.partnerType, verificationStatus: p.verificationStatus, role: data.role }, t) : "";
  const displayName = data.user.displayName !== "" ? data.user.displayName : (data.user.email ?? "?");
  const others = data.memberships.filter((m) => m.organizerId !== p?.id);

  const items: MenuItem[] = [
    { kind: "heading", label: <span className="normal-case tracking-normal"><b className="block text-sm text-ink">{data.user.displayName || data.user.email}</b>{data.user.email && data.user.displayName ? <span className="block text-xs font-semibold text-muted">{data.user.email}</span> : null}</span> },
    ...(p ? [{ kind: "heading" as const, label: <span className="normal-case tracking-normal font-semibold">{t("acting", { name: p.name, sub })}</span> }] : []),
    { kind: "divider" },
    { label: t("myProfile"), href: "/workspace/settings", icon: <User size={16} /> },
    { label: t("accountSettings"), href: "/workspace/settings?tab=account", icon: <Settings size={16} /> },
    ...others.map((m): MenuItem => ({ label: t("switchTo", { name: m.name }), onSelect: () => startTransition(() => switchPartner(m.organizerId)) })),
    { label: t("navTeam"), href: "/workspace/team", icon: <UserCog size={16} /> },
    { label: t("helpCenter"), href: "/workspace/help", icon: <CircleHelp size={16} /> },
    { label: t("openApp"), href: "/app", icon: <Smartphone size={16} /> },
    { kind: "divider" },
    { label: t("logOut"), icon: <LogOut size={16} />, danger: true, onSelect: () => void signOut({ redirectUrl: "/" }) },
  ];

  return (
    <header className="sticky top-0 z-50 flex min-h-[72px] flex-wrap items-center gap-3 border-b border-line-soft bg-white/95 px-4 py-3 backdrop-blur-md sm:gap-4 sm:px-7">
      <button type="button" onClick={onOpenNav} aria-label={t("openMenu")} className="flex size-11 shrink-0 items-center justify-center rounded-full border-none bg-bg text-ink md:hidden">
        <MenuIcon size={20} />
      </button>
      <WorkspaceSearch timeZone={data.partner?.timeZone} />
      <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
        <Segmented
          label={t("language")}
          value={locale}
          onChange={(v) => setLocale(v)}
          options={[{ value: "fr", label: "FR" }, { value: "en", label: "EN" }]}
          className="max-sm:hidden"
        />
        {p ? (
          data.isPending ? (
            <Link href="/workspace/events/new" title={t("createLockedTitle")} className="flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-line px-[18px] text-sm font-extrabold text-muted no-underline hover:text-ink">
              <Lock size={14} aria-hidden />
              <span className="max-sm:sr-only">{t("createEvent")}</span>
            </Link>
          ) : (
            <Link href="/workspace/events/new" className="flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-brand px-[18px] text-sm font-extrabold text-white no-underline hover:bg-brand-deep hover:text-white">
              <Plus size={16} strokeWidth={2.8} aria-hidden />
              <span className="max-sm:sr-only">{t("createEvent")}</span>
            </Link>
          )
        ) : null}
        <NotificationsBell />
        <Menu
          label={t("account")}
          width={300}
          items={items}
          trigger={({ open, toggle }) => (
            <button type="button" onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label={t("account")} className="rounded-full border-none bg-transparent p-0">
              <Avatar name={displayName} src={data.user.avatarUrl} size={44} />
            </button>
          )}
        />
      </div>
    </header>
  );
}
