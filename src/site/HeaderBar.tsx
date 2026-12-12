"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/i18n/client";
import { buttonClass, cn } from "@/ui";
import { Icon, LogoMark, type IconName } from "./icons";
import { LangSwitch } from "./LangSwitch";
import { activeTab } from "./routes";

export type HeaderMode = "public" | "partner";

/**
 * Breakpoints where the full desktop bar fits. French labels are much longer
 * ("Devenir partenaire", "Parler à un commercial"), so the bar switches to
 * the burger menu earlier in French (design defect § 22.29).
 */
const BP = {
  "public-en": { px: 1080, desk: "hidden min-[1080px]:flex", comp: "flex min-[1080px]:hidden", extra: "hidden min-[1260px]:flex", extraPx: 1260 },
  "public-fr": { px: 1140, desk: "hidden min-[1140px]:flex", comp: "flex min-[1140px]:hidden", extra: "hidden min-[1440px]:flex", extraPx: 1440 },
  "partner-en": { px: 1180, desk: "hidden min-[1180px]:flex", comp: "flex min-[1180px]:hidden", extra: "flex", extraPx: 0 },
  "partner-fr": { px: 1340, desk: "hidden min-[1340px]:flex", comp: "flex min-[1340px]:hidden", extra: "flex", extraPx: 0 },
} as const;

type Panel = "" | "explore" | "partner";

export function HeaderBar({ mode, signedIn }: { mode: HeaderMode; signedIn: boolean }) {
  const t = useT("site");
  const locale = useLocale();
  const pathname = usePathname() ?? "/";
  const active = activeTab(pathname);
  const bp = BP[`${mode}-${locale}`];
  const rootRef = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState<Panel>("");
  const [mobile, setMobile] = useState(false);
  const exploreId = useId();
  const partnerId = useId();
  const menuId = useId();

  // Close everything on navigation.
  useEffect(() => {
    setPanel("");
    setMobile(false);
  }, [pathname]);

  // Escape, outside click, and crossing the breakpoint close menus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel("");
        setMobile(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) {
        setPanel("");
        setMobile(false);
      }
    };
    const mq = window.matchMedia(`(min-width: ${bp.px}px)`);
    const onMq = () => (mq.matches ? setMobile(false) : setPanel(""));
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    mq.addEventListener("change", onMq);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
      mq.removeEventListener("change", onMq);
    };
  }, [bp.px]);

  // No page scroll behind the mobile menu.
  useEffect(() => {
    if (!mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobile]);

  const canHover = () => typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? "" : p));

  // The partner log-in only shows on the partner pages (mode "partner"), not on the public site.
  const showLogin = mode === "partner";
  const loginHref = signedIn ? "/workspace" : "/login";
  const loginShort = signedIn ? t("openWorkspace") : t("logIn");
  const loginLong = signedIn ? t("openWorkspace") : t("logInWorkspace");

  const navItem = (on: boolean, open = false) =>
    cn(
      "flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-none px-3.5 text-[15px] no-underline transition-colors",
      open ? "bg-brand-soft" : "bg-transparent hover:bg-surface-2",
      on || open ? "font-extrabold text-brand-ink hover:text-brand-ink" : "font-semibold text-ink hover:text-ink",
    );

  const cta =
    mode === "public"
      ? { href: "/app", label: t("getApp"), icon: "phone" as const }
      : { href: "/signup", label: t("becomePartner"), icon: null };

  return (
    <header
      ref={rootRef}
      data-site-header={mode}
      onMouseLeave={() => canHover() && setPanel("")}
      className="relative z-50 border-b border-line-soft bg-[rgba(255,255,255,0.96)] text-ink backdrop-blur-sm print:hidden"
    >
      <div className="mx-auto flex min-h-14 max-w-[1280px] items-center gap-4 px-4 py-3 sm:px-6 xl:gap-6 xl:px-8">
        <Link href="/" aria-label={t("homeAria")} className="flex shrink-0 items-center gap-2.5 text-ink no-underline hover:text-ink">
          <LogoMark />
          <span className="text-[22px] font-extrabold tracking-[-0.03em]">GooSwing</span>
        </Link>

        {/* Desktop */}
        <nav aria-label={t("mainNav")} className={cn(bp.desk, "min-w-0 flex-1 items-center justify-center gap-1")}>
          {mode === "public" ? (
            <button
              type="button"
              aria-expanded={panel === "explore"}
              aria-controls={exploreId}
              onClick={() => toggle("explore")}
              onMouseEnter={() => canHover() && setPanel("explore")}
              className={navItem(active === "explore", panel === "explore")}
            >
              {t("explore")}
              <Icon name="chevronDown" size={14} strokeWidth={2.6} />
            </button>
          ) : null}
          <button
            type="button"
            aria-expanded={panel === "partner"}
            aria-controls={partnerId}
            onClick={() => toggle("partner")}
            onMouseEnter={() => canHover() && setPanel("partner")}
            className={navItem(active === "partner", panel === "partner")}
          >
            {t("becomePartner")}
            <Icon name="chevronDown" size={14} strokeWidth={2.6} />
          </button>
          <span className={cn(bp.extra, "items-center gap-1")} onMouseEnter={() => canHover() && setPanel("")}>
            <Link href="/create-event" aria-current={active === "create" ? "page" : undefined} className={navItem(active === "create")}>
              {t("createEvent")}
            </Link>
            <Link href="/talk-to-sales" aria-current={active === "sales" ? "page" : undefined} className={navItem(active === "sales")}>
              {t("talkToSales")}
            </Link>
          </span>
        </nav>
        <div className={cn(bp.desk, "shrink-0 items-center gap-2.5")}>
          <LangSwitch />
          {showLogin ? (
            <Link href={loginHref} title={loginLong} className={buttonClass("ghost", "lg", "px-4 text-[15px] font-bold")}>
              <Icon name="login" size={18} />
              {loginShort}
            </Link>
          ) : null}
          <Link href={cta.href} className={buttonClass("primary", "lg", "px-[22px] text-[15px]")}>
            {cta.icon ? <Icon name={cta.icon} size={18} /> : null}
            {cta.label}
          </Link>
        </div>

        {/* Compact */}
        <div className={cn(bp.comp, "min-w-0 flex-1 items-center justify-end gap-2.5")}>
          <LangSwitch className="hidden sm:flex" />
          <Link href={cta.href} className={buttonClass("primary", "md", "hidden px-4 sm:inline-flex")}>
            {cta.label}
          </Link>
          <button
            type="button"
            aria-expanded={mobile}
            aria-controls={menuId}
            aria-label={mobile ? t("closeMenu") : t("openMenu")}
            onClick={() => setMobile((m) => !m)}
            className={cn("flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-line text-ink", mobile ? "bg-brand-soft" : "bg-surface")}
          >
            <Icon name={mobile ? "close" : "burger"} size={20} strokeWidth={2.4} />
          </button>
        </div>
      </div>

      {/* Desktop panels */}
      {panel === "explore" && mode === "public" ? (
        <DropPanel id={exploreId} label={t("explore")}>
          <div className="grid grid-cols-2 gap-3">
            <PanelCard href="/events" icon="ticket" tone="brand" title={t("events")} text={t("eventsLong")} chips={[t("tonight"), t("thisWeekend"), t("clubNights"), t("concerts")]} />
            <PanelCard href="/venues" icon="pin" tone="live" title={t("venues")} text={t("venuesLong")} chips={[t("clubs"), t("bars"), t("rooftops"), t("openNow")]} />
          </div>
        </DropPanel>
      ) : null}
      {panel === "partner" ? (
        <DropPanel id={partnerId} label={t("becomePartner")}>
          <div className="grid grid-cols-2 gap-3">
            <PanelCard href="/for-venues" icon="home" tone="brand" title={t("forVenues")} text={t("forVenuesLong")} />
            <PanelCard href="/for-organizers" icon="team" tone="live" title={t("forOrganizers")} text={t("forOrganizersLong")} />
          </div>
          <div className="flex flex-wrap gap-2 px-1.5 pb-0.5 pt-1">
            <Link href="/create-event" className={buttonClass("soft", "md", "px-4 text-sm")}>
              {t("createEvent")}
            </Link>
            <Link href="/talk-to-sales" className={buttonClass("soft", "md", "px-4 text-sm")}>
              {t("talkToSales")}
            </Link>
            {showLogin ? (
              <Link href={loginHref} className={buttonClass("ghost", "md", "px-4 text-sm text-brand-ink hover:text-brand-ink")}>
                {loginLong}
              </Link>
            ) : null}
          </div>
        </DropPanel>
      ) : null}

      {/* Mobile menu */}
      {mobile ? (
        <div id={menuId} className="absolute inset-x-0 top-full flex h-[calc(100dvh-69px)] flex-col gap-[22px] overflow-y-auto border-t border-line-soft bg-bg px-4 pb-8 pt-4">
          {mode === "public" ? (
            <MenuGroup title={t("exploreUpper")}>
              <MenuCard href="/events" icon="ticket" tone="brand" title={t("events")} text={t("eventsShort")} />
              <MenuCard href="/venues" icon="pin" tone="live" title={t("venues")} text={t("venuesShort")} />
              <div className="flex flex-wrap gap-2 px-0.5 pt-0.5">
                <Chip href="/events?when=tonight">{t("tonight")}</Chip>
                <Chip href="/events?when=weekend">{t("thisWeekend")}</Chip>
                <Chip href="/venues?open=now">{t("openNow")}</Chip>
              </div>
            </MenuGroup>
          ) : null}
          <MenuGroup title={t("becomePartnerUpper")}>
            <MenuCard href="/for-venues" icon="home" tone="brand" title={t("forVenues")} text={t("forVenuesShort")} on={pathname === "/for-venues"} />
            <MenuCard href="/for-organizers" icon="team" tone="live" title={t("forOrganizers")} text={t("forOrganizersShort")} on={pathname === "/for-organizers"} />
          </MenuGroup>
          <div className="flex flex-col rounded-[20px] bg-surface py-1.5">
            <MenuRow href="/create-event" on={active === "create"}>
              {t("createEvent")}
            </MenuRow>
            <MenuRow href="/talk-to-sales" on={active === "sales"} last={!showLogin}>
              {t("talkToSales")}
            </MenuRow>
            {showLogin ? (
              <MenuRow href={loginHref} last>
                <Icon name="login" size={18} />
                {loginLong}
              </MenuRow>
            ) : null}
          </div>
          <div className="flex items-center justify-between gap-3 px-1 sm:hidden">
            <span className="text-sm font-extrabold text-muted">{t("language")}</span>
            <LangSwitch />
          </div>
          <Link href={cta.href} className={buttonClass("primary", "lg", "h-[54px] w-full text-base")}>
            {cta.label}
          </Link>
        </div>
      ) : null}
    </header>
  );
}

function DropPanel({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 top-full px-8">
      <div id={id} role="region" aria-label={label} className="mx-auto mt-2 flex max-w-[760px] flex-col gap-3 rounded-[26px] bg-surface p-3.5 shadow-[0_24px_60px_rgba(20,18,31,0.16)]">
        {children}
      </div>
    </div>
  );
}

const TONES = { brand: "bg-brand", live: "bg-live" } as const;

function PanelCard({ href, icon, tone, title, text, chips }: { href: string; icon: IconName; tone: keyof typeof TONES; title: string; text: string; chips?: string[] }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col gap-2.5 rounded-[20px] bg-bg p-5 text-ink no-underline transition-colors hover:bg-brand-soft hover:text-ink">
      <span className={cn("flex size-[46px] items-center justify-center rounded-[14px] text-white", TONES[tone])}>
        <Icon name={icon} size={22} />
      </span>
      <span className="text-[19px] font-extrabold">{title}</span>
      <span className="text-sm leading-normal text-muted">{text}</span>
      {chips ? (
        <span className="flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <span key={c} className="whitespace-nowrap rounded-full bg-surface px-3 py-1.5 text-[13px] font-bold">
              {c}
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  );
}

function MenuGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <span className="px-1 text-xs font-extrabold tracking-[0.08em] text-live-ink">{title}</span>
      {children}
    </div>
  );
}

function MenuCard({ href, icon, tone, title, text, on }: { href: string; icon: IconName; tone: keyof typeof TONES; title: string; text: string; on?: boolean }) {
  return (
    <Link href={href} aria-current={on ? "page" : undefined} className={cn("flex items-center gap-3.5 rounded-[20px] p-3.5 text-ink no-underline hover:text-ink", on ? "bg-brand-soft" : "bg-surface")}>
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[14px] text-white", TONES[tone])}>
        <Icon name={icon} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-extrabold">{title}</span>
        <span className="text-[13px] text-muted">{text}</span>
      </span>
      <Icon name="chevronRight" size={18} strokeWidth={2.4} className="shrink-0 text-subtle" />
    </Link>
  );
}

function MenuRow({ href, on, last, children }: { href: string; on?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn(
        "flex min-h-[52px] items-center gap-2.5 px-[18px] text-base no-underline",
        !last && "border-b border-surface-2",
        on ? "font-extrabold text-brand-ink hover:text-brand-ink" : "font-bold text-ink hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

function Chip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="flex h-11 items-center whitespace-nowrap rounded-full border-[1.5px] border-line-soft bg-surface px-4 text-sm font-bold text-ink no-underline hover:text-ink">
      {children}
    </Link>
  );
}
