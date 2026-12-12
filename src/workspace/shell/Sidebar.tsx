"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChevronsUpDown, Lock, X } from "lucide-react";
import { useT } from "@/i18n/client";
import { cn } from "@/ui/cn";
import { Avatar } from "@/ui/Avatar";
import { activeNav, BOTTOM_NAV, navFor, type NavItem } from "../nav";
import { switchPartner } from "../actions";
import { initialsOf } from "../names";
import { NAV_ICONS } from "./icons";
import { profileSub } from "./profileSub";
import type { ShellData } from "./types";

function Logo({ name, src, pending, size }: { name: string; src: string | null; pending: boolean; size: number }) {
  if (pending && !src) {
    return <span aria-hidden style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full bg-warning text-[13px] font-extrabold text-white">{initialsOf(name)}</span>;
  }
  return <Avatar name={name} src={src} size={size} shape="square" />;
}

/**
 * Fixed sidebar: 72px, opens to 260px on hover (design). On phones it is a drawer
 * opened from the top bar (`open` / `onClose`).
 */
export function Sidebar({ data, open, onClose }: { data: ShellData; open: boolean; onClose: () => void }) {
  const t = useT("ws");
  const pathname = usePathname();
  const active = activeNav(pathname);
  const [hover, setHover] = useState(false);
  const [orgMenu, setOrgMenu] = useState(false);
  const [, startTransition] = useTransition();
  const expanded = hover || open;

  useEffect(() => {
    onClose();
    setOrgMenu(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const p = data.partner;
  const current = data.memberships.find((m) => m.organizerId === p?.id);
  const sub = p ? profileSub({ partnerType: p.partnerType, verificationStatus: p.verificationStatus, role: data.role }, t) : "";

  const item = (it: NavItem) => {
    const Icon = NAV_ICONS[it.key];
    const on = active === it.key;
    const lock = data.isPending && !!it.lockedWhenPending;
    const label = t(it.label);
    return (
      <Link
        key={it.key}
        href={it.href}
        aria-current={on ? "page" : undefined}
        title={label}
        className={cn(
          "flex min-h-11 items-center gap-3 rounded-input px-3 text-sm no-underline transition-colors",
          on ? "bg-brand-soft font-extrabold text-brand-ink hover:text-brand-ink" : "font-semibold text-ink-2 hover:bg-bg hover:text-ink",
          lock && !on && "text-[#8C88A0]",
        )}
      >
        <span className="relative flex size-5 shrink-0">
          <Icon size={20} strokeWidth={2} aria-hidden />
          {lock && !expanded ? <span className="absolute -bottom-1.5 -right-1.5 flex size-3.5 items-center justify-center rounded-full border-2 border-surface bg-surface-2"><Lock size={7} aria-label={t("locked")} /></span> : null}
        </span>
        <span className={cn("flex-1 whitespace-nowrap transition-opacity", expanded ? "opacity-100" : "opacity-0")}>{label}</span>
        {lock && expanded ? (
          <span aria-label={t("locked")} className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-surface-2 text-[#8C88A0]">
            <Lock size={11} />
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <>
      {open ? <div className="fixed inset-0 z-[55] bg-[rgba(20,18,31,0.4)] md:hidden" onClick={onClose} aria-hidden /> : null}
      <aside
        aria-label={t("navLabel")}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => { setHover(false); setOrgMenu(false); }}
        className={cn(
          "no-scrollbar fixed inset-y-0 left-0 z-[60] flex flex-col gap-3.5 overflow-y-auto overflow-x-hidden border-r border-line-soft bg-surface px-3.5 py-[18px] transition-[width,transform] duration-200",
          expanded ? "w-[260px]" : "w-[72px]",
          hover && !open && "shadow-[12px_0_36px_-14px_rgba(20,18,31,0.25)]",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        )}
      >
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/workspace" aria-label={t("homeAria")} className="flex min-w-0 flex-1 items-center gap-3 px-[5px] text-ink no-underline hover:text-ink">
            <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[11px] bg-brand">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /></svg>
            </span>
            <span className={cn("flex flex-col whitespace-nowrap transition-opacity", expanded ? "opacity-100" : "opacity-0")}>
              <span className="text-[19px] font-extrabold tracking-[-0.03em]">GooSwing</span>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-ink">{t("workspace")}</span>
            </span>
          </Link>
          {open ? (
            <button type="button" onClick={onClose} aria-label={t("closeMenu")} className="flex size-10 shrink-0 items-center justify-center rounded-full border-none bg-bg text-ink md:hidden">
              <X size={18} />
            </button>
          ) : null}
        </div>

        {p ? (
          <button
            type="button"
            onClick={() => { setOrgMenu((o) => !o); setHover(true); }}
            aria-expanded={orgMenu}
            aria-label={t("switchProfile")}
            className="flex min-h-[54px] w-full shrink-0 items-center gap-2.5 whitespace-nowrap rounded-tile border-[1.5px] border-line-soft bg-bg px-1.5 py-[7px] text-left"
          >
            <Logo name={p.name} src={p.logoUrl} pending={data.isPending} size={38} />
            <span className={cn("flex min-w-0 flex-1 flex-col transition-opacity", expanded ? "opacity-100" : "opacity-0")}>
              <span className="truncate text-sm font-extrabold text-ink">{p.name}</span>
              <span className="truncate text-xs text-muted">{sub}</span>
            </span>
            <ChevronsUpDown size={16} className={cn("shrink-0 text-muted transition-opacity", expanded ? "opacity-100" : "opacity-0")} aria-hidden />
          </button>
        ) : null}

        {orgMenu && expanded ? (
          <div role="menu" aria-label={t("yourProfiles")} className="-mt-1.5 flex shrink-0 flex-col gap-0.5 rounded-tile bg-surface p-1.5 shadow-[0_12px_32px_rgba(20,18,31,0.14)]">
            {data.memberships.map((m) => {
              const on = m.organizerId === current?.organizerId;
              return (
                <button
                  key={m.organizerId}
                  type="button"
                  role="menuitem"
                  onClick={() => { setOrgMenu(false); if (!on) startTransition(() => switchPartner(m.organizerId)); }}
                  className={cn("flex min-h-[52px] items-center gap-2.5 rounded-field border-none px-2.5 py-1.5 text-left text-ink", on ? "bg-brand-soft" : "bg-transparent hover:bg-bg")}
                >
                  <Logo name={m.name} src={m.logoUrl} pending={m.verificationStatus !== "verified"} size={34} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-extrabold">{m.name}</span>
                    <span className="truncate text-xs text-muted">{profileSub(m, t)}</span>
                  </span>
                </button>
              );
            })}
            <Link href="/onboarding?new=1" role="menuitem" className="flex min-h-11 items-center whitespace-nowrap rounded-field px-2.5 text-sm font-extrabold text-brand-ink no-underline hover:bg-bg">
              {t("addProfile")}
            </Link>
          </div>
        ) : null}

        <nav className="flex flex-1 flex-col gap-0.5">{p ? navFor(p.partnerType).map(item) : null}</nav>
        <nav className="flex flex-col gap-0.5 border-t border-line-soft pt-3">{BOTTOM_NAV.map(item)}</nav>
      </aside>
    </>
  );
}
