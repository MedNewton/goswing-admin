"use client";

import { CalendarDays, MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/ui";
import { WHEN_KEYS } from "../time";
import { eventsUrl, venuesUrl, type EventsState, type VenuesState } from "../urls";

/**
 * Explore filters. Every choice is a URL (server-rendered results); these
 * components only push the new URL. The forms also work without JavaScript
 * (plain GET forms with hidden fields for the other filters).
 */

function useNavigate() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return { pending, go: (href: string) => start(() => router.push(href, { scroll: false })) };
}

function Pending({ on }: { on: boolean }) {
  const t = useT("explore");
  return (
    <span aria-live="polite" className={cn("text-[13px] font-bold text-muted", on ? "" : "sr-only")}>
      {on ? t("updating") : ""}
    </span>
  );
}

const box = "flex h-14 min-w-0 items-center gap-2.5 rounded-[18px] bg-bg px-4";
const control = "min-w-0 flex-1 border-none bg-transparent font-[inherit] text-[15px] font-bold text-ink outline-none";

function Box({ icon, label, children, className }: { icon: ReactNode; label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn(box, className)}>
      <span aria-hidden className="flex shrink-0 text-brand">
        {icon}
      </span>
      <span className="sr-only">{label}</span>
      {children}
    </label>
  );
}

function Hidden({ fields }: { fields: Record<string, string | null | undefined | false> }) {
  return (
    <>
      {Object.entries(fields).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
    </>
  );
}

const submitCls = "inline-flex h-14 shrink-0 items-center justify-center rounded-[18px] border-none bg-brand px-7 font-[inherit] text-[15px] font-extrabold text-white hover:bg-brand-ink disabled:opacity-60";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export function EventSearchForm({ state, cities }: { state: EventsState; cities: string[] }) {
  const t = useT("explore");
  const { pending, go } = useNavigate();
  const [q, setQ] = useState(state.q);
  const [picking, setPicking] = useState(Boolean(state.on));
  const cityList = cities.includes(state.city) ? cities : [state.city, ...cities];
  const dateValue = state.on ? "pick" : (state.when ?? "");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    go(eventsUrl(state, { q: q.trim() }));
  }

  return (
    <form role="search" method="get" action="/events" onSubmit={submit} className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-[0_4px_16px_rgba(20,18,31,0.05)] md:flex-row md:items-center">
      <Box icon={<Search size={20} strokeWidth={2.2} className="text-muted" />} label={t("searchEvents")} className="md:flex-[2_1_0]">
        <input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchEventsPh")} autoComplete="off" maxLength={80} className={cn(control, "font-semibold placeholder:font-medium placeholder:text-muted")} />
      </Box>
      <div className="flex gap-2 md:contents">
        <Box icon={<MapPin size={20} strokeWidth={2.2} />} label={t("city")} className="flex-1">
          <select name="city" value={state.city} onChange={(e) => go(eventsUrl(state, { city: e.target.value, q: q.trim() }))} className={cn(control, "cursor-pointer appearance-none")}>
            {cityList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Box>
        <Box icon={<CalendarDays size={20} strokeWidth={2.2} />} label={t("date")} className="flex-1">
          {picking ? (
            <input
              type="date"
              name="on"
              aria-label={t("pickedDate")}
              defaultValue={state.on ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (/^\d{4}-\d{2}-\d{2}$/.test(v)) go(eventsUrl(state, { on: v, when: null, q: q.trim() }));
              }}
              onBlur={(e) => {
                if (!e.target.value && !state.on) setPicking(false);
              }}
              className={control}
            />
          ) : (
            <select
              name="when"
              value={dateValue}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "pick") return setPicking(true);
                go(eventsUrl(state, { when: (WHEN_KEYS as readonly string[]).includes(v) ? (v as EventsState["when"]) : null, on: null, q: q.trim() }));
              }}
              className={cn(control, "cursor-pointer appearance-none")}
            >
              <option value="">{t("anyDate")}</option>
              {WHEN_KEYS.map((w) => (
                <option key={w} value={w}>
                  {t(w)}
                </option>
              ))}
              <option value="pick">{t("pickDate")}</option>
            </select>
          )}
        </Box>
      </div>
      <Hidden fields={{ free: state.free && "1", party: state.party.join(","), music: state.music.join(","), sort: state.sort !== "date" && state.sort, view: state.view === "map" && "map" }} />
      <button type="submit" disabled={pending} className={submitCls}>
        {t("search")}
      </button>
      <Pending on={pending} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Venues
// ---------------------------------------------------------------------------

export function VenueSearchForm({ state, cities }: { state: VenuesState; cities: string[] }) {
  const t = useT("explore");
  const { pending, go } = useNavigate();
  const [q, setQ] = useState(state.q);
  const cityList = cities.includes(state.city) ? cities : [state.city, ...cities];

  return (
    <form
      role="search"
      method="get"
      action="/venues"
      onSubmit={(e) => {
        e.preventDefault();
        go(venuesUrl(state, { q: q.trim() }));
      }}
      className="flex flex-col gap-2 rounded-[24px] bg-surface p-2 shadow-[0_4px_16px_rgba(20,18,31,0.05)] md:flex-row md:items-center"
    >
      <Box icon={<Search size={20} strokeWidth={2.2} className="text-muted" />} label={t("searchVenues")} className="md:flex-[2_1_0]">
        <input type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchVenuesPh")} autoComplete="off" maxLength={80} className={cn(control, "font-semibold placeholder:font-medium placeholder:text-muted")} />
      </Box>
      <div className="flex gap-2 md:contents">
        <Box icon={<MapPin size={20} strokeWidth={2.2} />} label={t("city")} className="flex-1">
          <select name="city" value={state.city} onChange={(e) => go(venuesUrl(state, { city: e.target.value, q: q.trim() }))} className={cn(control, "cursor-pointer appearance-none")}>
            {cityList.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Box>
        <button
          type="button"
          aria-pressed={state.open}
          onClick={() => go(venuesUrl(state, { open: !state.open, q: q.trim() }))}
          className={cn(
            "inline-flex h-14 shrink-0 items-center gap-2 rounded-[18px] border-[1.5px] px-5 font-[inherit] text-[15px] font-extrabold",
            state.open ? "border-success bg-success-soft text-success" : "border-transparent bg-bg text-ink-2",
          )}
        >
          <span aria-hidden className={cn("size-2.5 rounded-full", state.open ? "bg-success" : "bg-subtle")} />
          {t("openNow")}
        </button>
      </div>
      <Hidden fields={{ type: state.type, open: state.open && "1", sort: state.sort !== "rating" && state.sort }} />
      <button type="submit" disabled={pending} className={submitCls}>
        {t("search")}
      </button>
      <Pending on={pending} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Sort
// ---------------------------------------------------------------------------

/** "Sort by" select: each option is a URL. */
export function SortSelect({ label, value, options }: { label: string; value: string; options: { value: string; label: string; href: string }[] }) {
  const { pending, go } = useNavigate();
  return (
    <label className="flex shrink-0 items-center gap-2.5 text-sm font-bold text-muted">
      {label}
      <select
        value={value}
        disabled={pending}
        onChange={(e) => {
          const o = options.find((x) => x.value === e.target.value);
          if (o) go(o.href);
        }}
        className="h-11 cursor-pointer rounded-full border-[1.5px] border-line bg-surface px-4 font-[inherit] text-sm font-extrabold text-ink"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
