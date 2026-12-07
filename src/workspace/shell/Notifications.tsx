"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CalendarCheck, CircleDollarSign, Download, Star, Users } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatRelative } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { cn } from "@/ui/cn";
import { useToast } from "@/ui/Toast";
import { exportStatus } from "@/features/bookings/exportActions";
import { loadNotifications, markNotificationsRead, type Notif, type NotifCategory } from "@/features/dashboard/notifications";

type Tab = "all" | "bookings" | "reviews" | "finance" | "team";
const TABS: Tab[] = ["all", "bookings", "reviews", "finance", "team"];
const ICON: Record<NotifCategory, typeof Bell> = { bookings: CalendarCheck, reviews: Star, finance: CircleDollarSign, team: Users, verification: Bell, general: Bell };

/** Bell + notifications panel (design WS_NOTIFS). Route 346 / 347; hidden dot when the route is missing. */
export function NotificationsBell() {
  const t = useT("wsHome");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Notif[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "missing" | "error">("idle");

  // Unread dot: poll `limit=1` every 60 s while the tab is visible.
  useEffect(() => {
    let stop = false;
    const poll = () => {
      if (document.visibilityState !== "visible") return;
      void loadNotifications({ category: "all", cursor: null, limit: 1 }).then((r) => {
        if (stop) return;
        if (r.ok) setUnread(r.data.unreadCount);
        else if (r.code === "missing") {
          setUnread(0);
          stop = true;
        }
      });
    };
    poll();
    const id = window.setInterval(() => {
      if (!stop) poll();
    }, 60_000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);

  const load = useCallback(async (which: Tab, after: string | null) => {
    setState("loading");
    const r = await loadNotifications({ category: which, cursor: after, limit: 20 });
    if (!r.ok) {
      setState(r.code === "missing" ? "missing" : "error");
      if (!after) setItems([]);
      return;
    }
    setState("idle");
    setUnread(r.data.unreadCount);
    setItems((prev) => (after && prev ? [...prev, ...r.data.items] : r.data.items));
    setCursor(r.data.nextCursor);
  }, []);

  useEffect(() => {
    if (open) void load(tab, null);
  }, [open, tab, load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function markAll() {
    const r = await markNotificationsRead({ all: true, category: tab === "all" ? null : tab });
    if (!r.ok) {
      toast(t("notifError"), "danger");
      return;
    }
    setUnread(r.data.unreadCount);
    setItems((prev) => prev?.map((n) => ({ ...n, read: true })) ?? null);
  }

  async function openItem(n: Notif) {
    if (!n.read) {
      setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      void markNotificationsRead({ ids: [n.id] });
    }
    if (n.exportId) {
      const r = await exportStatus(n.exportId);
      if (r.ok && r.data.downloadUrl) window.location.assign(r.data.downloadUrl);
      else toast(t("exportExpired"), "danger");
      return;
    }
    if (n.href) {
      setOpen(false);
      router.push(n.href);
    }
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = (items ?? []).filter((n) => new Date(n.createdAt) >= startOfToday);
  const earlier = (items ?? []).filter((n) => new Date(n.createdAt) < startOfToday);

  const row = (n: Notif) => {
    const Icon = n.exportId ? Download : ICON[n.category];
    return (
      <li key={n.id}>
        <button type="button" onClick={() => void openItem(n)} className={cn("flex w-full items-start gap-3 rounded-tile border-none bg-transparent px-3 py-2.5 text-left hover:bg-bg", !n.read && "bg-brand-soft/50")}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-bg text-ink-2">
            <Icon size={16} aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-extrabold text-ink">{n.title}</span>
            {n.body ? <span className="text-xs text-ink-2">{n.body}</span> : null}
            <span className="text-[11px] text-muted">{formatRelative(n.createdAt, locale)}</span>
          </span>
          {!n.read ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-live" aria-label={t("unread")} /> : null}
        </button>
      </li>
    );
  };

  return (
    <div ref={wrap} className="relative">
      <button
        type="button"
        aria-label={unread > 0 ? t("notifAriaUnread", { count: unread }) : t("notifAria")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className="relative flex size-11 shrink-0 items-center justify-center rounded-full border-none bg-bg text-ink"
      >
        <Bell size={20} strokeWidth={2.1} aria-hidden />
        {unread > 0 ? <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full border-2 border-white bg-live" aria-hidden /> : null}
      </button>
      {open ? (
        <div role="dialog" aria-label={t("notifTitle")} className="absolute right-0 top-[calc(100%+8px)] z-[60] flex max-h-[75vh] w-[min(400px,calc(100vw-32px))] flex-col rounded-panel border border-line-soft bg-surface shadow-[var(--shadow-pop)] max-sm:fixed max-sm:left-4 max-sm:right-4 max-sm:top-[76px] max-sm:w-auto">
          <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
            <h2 className="m-0 text-base font-extrabold text-ink">{t("notifTitle")}</h2>
            {unread > 0 && state !== "missing" ? (
              <button type="button" onClick={() => void markAll()} className="border-none bg-transparent p-0 text-xs font-extrabold text-brand-ink hover:underline">
                {t("markAll")}
              </button>
            ) : null}
          </div>
          <div role="tablist" aria-label={t("notifTabs")} className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2">
            {TABS.map((x) => (
              <button
                key={x}
                type="button"
                role="tab"
                aria-selected={tab === x}
                onClick={() => setTab(x)}
                className={cn("h-8 shrink-0 rounded-full border-none px-3 text-xs font-extrabold", tab === x ? "bg-ink text-white" : "bg-transparent text-ink-2 hover:bg-bg")}
              >
                {t(`ntab_${x}`)}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-3">
            {state === "loading" && !items ? <p className="m-0 px-4 py-6 text-sm text-muted">{t("loadingShort")}</p> : null}
            {state === "missing" || (items?.length === 0 && state !== "loading" && state !== "error") ? (
              <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
                <Bell size={22} className="text-muted" aria-hidden />
                <span className="text-sm font-extrabold text-ink">{t("notifEmpty")}</span>
                <span className="text-xs text-muted">{t("notifEmptySub")}</span>
              </div>
            ) : null}
            {state === "error" ? <p className="m-0 px-4 py-6 text-sm text-muted">{t("notifError")}</p> : null}
            {today.length > 0 ? (
              <>
                <span className="block px-4 pb-1 pt-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">{t("today")}</span>
                <ul className="m-0 flex list-none flex-col p-0 px-1">{today.map(row)}</ul>
              </>
            ) : null}
            {earlier.length > 0 ? (
              <>
                <span className="block px-4 pb-1 pt-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">{t("earlier")}</span>
                <ul className="m-0 flex list-none flex-col p-0 px-1">{earlier.map(row)}</ul>
              </>
            ) : null}
            {cursor && state !== "missing" ? (
              <div className="flex justify-center pt-2">
                <Button size="sm" variant="secondary" loading={state === "loading"} onClick={() => void load(tab, cursor)}>
                  {t("showMore")}
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
