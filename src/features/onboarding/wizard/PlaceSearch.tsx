"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "@/ui/cn";
import { placeDetailsAction, searchPlacesAction, type PlacePick, type PlaceSuggestion } from "./places";

const newSession = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * Google Places search (design "Search location"): type, pick a result, the
 * address fields are filled in. `onUnavailable` tells the form to fall back
 * to the manual fields when search can't run.
 */
export function PlaceSearch({ initial, onPick, onUnavailable }: { initial: string; onPick: (p: PlacePick) => void; onUnavailable: () => void }) {
  const t = useT("onboarding");
  const locale = useLocale();
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<PlaceSuggestion[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const session = useRef(newSession());
  const seq = useRef(0);
  const offRef = useRef(onUnavailable);
  offRef.current = onUnavailable;

  useEffect(() => {
    const query = q.trim();
    if (!open || query.length < 2) {
      setItems(null);
      return;
    }
    const id = ++seq.current;
    const timer = setTimeout(() => {
      setBusy(true);
      void searchPlacesAction({ q: query, lang: locale, session: session.current }).then((r) => {
        if (id !== seq.current) return;
        setBusy(false);
        if (!r.ok) {
          setItems(null);
          setOpen(false);
          offRef.current();
          return;
        }
        setItems(r.items);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [q, open, locale]);

  async function pick(p: PlaceSuggestion) {
    setOpen(false);
    setQ([p.name, p.secondary].filter(Boolean).join(", "));
    setBusy(true);
    const r = await placeDetailsAction({ placeId: p.placeId, lang: locale, session: session.current });
    setBusy(false);
    session.current = newSession();
    if (r.ok) {
      setQ(r.place.label || p.name);
      onPick(r.place);
    } else offRef.current();
  }

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor="place-q" className="text-[13px] font-extrabold text-ink">
        {t("searchLocation")}
      </label>
      <span className="relative flex items-center">
        <Search size={18} className="pointer-events-none absolute left-3.5 text-muted" aria-hidden />
        <input
          id="place-q"
          type="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={open && !!items}
          aria-controls="place-results"
          value={q}
          placeholder={t("searchLocationPh")}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          className="h-12 w-full min-w-0 rounded-input border-[1.5px] border-line bg-surface pl-10 pr-3.5 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:shadow-[var(--shadow-focus)]"
        />
      </span>
      {open && (busy || items) ? (
        <div id="place-results" role="listbox" className="flex flex-col gap-1 rounded-panel border-[1.5px] border-line bg-surface p-2 shadow-[var(--shadow-pop)]">
          {busy && !items ? <div className="px-3 py-2.5 text-sm text-muted">{t("placesSearching")}</div> : null}
          {items?.length === 0 && !busy ? <div className="px-3 py-2.5 text-sm text-muted">{t("placesNone")}</div> : null}
          {items?.map((p) => (
            <button
              key={p.placeId}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => void pick(p)}
              className="flex min-w-0 items-start gap-2.5 rounded-field border-none bg-transparent px-3 py-2.5 text-left hover:bg-bg"
            >
              <MapPin size={18} className="mt-0.5 shrink-0 text-brand-ink" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <b className="truncate text-sm text-ink">{p.name}</b>
                {p.secondary ? <span className="truncate text-[13px] text-muted">{p.secondary}</span> : null}
              </span>
            </button>
          ))}
          {items && items.length > 0 ? <div className={cn("px-3 pb-1 pt-1.5 text-right text-xs text-subtle")}>{t("placesFrom")}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
