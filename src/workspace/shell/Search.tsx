"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CalendarDays, Music2, Search, Ticket, User } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Spinner } from "@/ui/Button";
import { cn } from "@/ui/cn";
import { searchWorkspace, type SearchGroups, type SearchHit } from "@/features/search/actions";

const GROUPS = [
  { key: "events", icon: CalendarDays },
  { key: "guests", icon: User },
  { key: "bookings", icon: Ticket },
  { key: "songs", icon: Music2 },
] as const;

/**
 * Global workspace search (design WS_FIND): results drop down while typing,
 * max 4 per group, arrow keys move, Enter opens, Escape closes.
 */
export function WorkspaceSearch({ timeZone }: { timeZone?: string }) {
  const t = useT("wsHome");
  const locale = useLocale();
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [res, setRes] = useState<SearchGroups | null>(null);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setRes(null);
      setBusy(false);
      return;
    }
    const n = ++seq.current;
    setBusy(true);
    const id = window.setTimeout(() => {
      void searchWorkspace(term).then((r) => {
        if (n !== seq.current) return;
        setBusy(false);
        setError(!r.ok);
        setRes(r.ok ? r.data : null);
        setActive(0);
      });
    }, 250);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const flat: (SearchHit & { group: (typeof GROUPS)[number]["key"] })[] = res ? GROUPS.flatMap((g) => res[g.key].map((h) => ({ ...h, group: g.key }))) : [];
  const show = open && q.trim().length >= 2;

  function go(hit: SearchHit | undefined) {
    if (!hit) return;
    setOpen(false);
    setQ("");
    router.push(hit.href);
  }

  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!show || flat.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + flat.length) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(flat[active]);
    }
  }

  let index = -1;
  return (
    <div ref={wrap} className="relative min-w-0 max-w-[420px] flex-[1_1_200px]">
      <label className="flex h-11 items-center gap-2.5 rounded-input bg-bg px-3.5">
        <Search size={18} className="shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          role="combobox"
          aria-expanded={show}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={show && flat[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          aria-label={t("searchAria")}
          placeholder={t("searchPlaceholder")}
          value={q}
          maxLength={100}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-muted"
        />
        {busy ? <Spinner className="text-muted" /> : null}
      </label>
      {show ? (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[60] max-h-[70vh] overflow-y-auto rounded-panel border border-line-soft bg-surface p-2 shadow-[var(--shadow-pop)] max-sm:fixed max-sm:left-4 max-sm:right-4 max-sm:top-[76px]">
          <ul id={listId} role="listbox" aria-label={t("searchResults")} className="m-0 flex list-none flex-col p-0">
            {GROUPS.map((g) => {
              const hits = res?.[g.key] ?? [];
              if (hits.length === 0) return null;
              const Icon = g.icon;
              return (
                <li key={g.key} role="presentation" className="flex flex-col">
                  <span className="px-3 pb-1 pt-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">{t(`find_${g.key}`)}</span>
                  <ul role="group" aria-label={t(`find_${g.key}`)} className="m-0 flex list-none flex-col p-0">
                    {hits.map((h) => {
                      index += 1;
                      const i = index;
                      return (
                        <li
                          key={h.id}
                          id={`${listId}-${i}`}
                          role="option"
                          aria-selected={i === active}
                          onMouseEnter={() => setActive(i)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            go(h);
                          }}
                          className={cn("flex cursor-pointer items-center gap-3 rounded-tile px-3 py-2", i === active && "bg-brand-soft")}
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg text-ink-2">
                            <Icon size={15} aria-hidden />
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-extrabold text-ink">{h.title}</span>
                            {h.sub || h.when ? <span className="truncate text-xs text-muted">{[h.when ? formatDate(h.when, "day", locale, timeZone) : null, h.sub].filter(Boolean).join(" · ")}</span> : null}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
          {!busy && res && flat.length === 0 ? <p className="m-0 px-3 py-4 text-sm text-muted">{t("searchEmpty", { q: q.trim() })}</p> : null}
          {!busy && error ? <p className="m-0 px-3 py-4 text-sm text-muted">{t("searchError")}</p> : null}
          {busy && !res ? <p className="m-0 px-3 py-4 text-sm text-muted">{t("searching")}</p> : null}
          {flat.length > 0 ? <p className="m-0 border-t border-line-soft px-3 pb-1 pt-2 text-[11px] text-muted">{t("searchHint")}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
