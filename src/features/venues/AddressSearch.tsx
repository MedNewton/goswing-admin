"use client";

import { MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "@/ui/cn";
import { getAddress, searchAddress, type AddressSuggestion, type PickedAddress } from "./places";

function token() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);
}

/**
 * Google address autocomplete (server-side Places calls). Calls `onPick` with
 * the parsed address. When Places is not configured it says so and the
 * parent shows manual fields.
 */
export function AddressSearch({ onPick, onUnavailable, defaultValue = "", label, id, placeholder }: { onPick: (a: PickedAddress) => void; onUnavailable?: () => void; defaultValue?: string; label?: string; id?: string; placeholder?: string }) {
  const t = useT("wsVenues");
  const locale = useLocale();
  const auto = useId();
  const inputId = id ?? auto;
  const listId = `${inputId}-list`;
  const [q, setQ] = useState(defaultValue);
  const [items, setItems] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = useRef(token());
  const skip = useRef(true);
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;

  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return;
    }
    const value = q.trim();
    if (value.length < 3) {
      setItems([]);
      return;
    }
    const h = setTimeout(() => {
      void searchAddress(value, locale, session.current).then((r) => {
        if (r.ok) {
          setItems(r.data);
          setOpen(true);
          setActive(-1);
          setError(null);
        } else {
          setItems([]);
          setError(t("addressUnavailable"));
          if (r.code === "places_unavailable") unavailable.current?.();
        }
      });
    }, 250);
    return () => clearTimeout(h);
  }, [q, locale, t]);

  async function pick(s: AddressSuggestion) {
    setOpen(false);
    setBusy(true);
    setQ([s.main, s.secondary].filter(Boolean).join(", "));
    skip.current = true;
    const r = await getAddress(s.placeId, locale, session.current);
    session.current = token();
    setBusy(false);
    if (r.ok) {
      setError(null);
      onPick(r.data);
    } else setError(t("addressUnavailable"));
  }

  return (
    <div className="relative flex min-w-0 flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-[13px] font-extrabold text-ink">
          {label}
        </label>
      ) : null}
      <div className="relative flex items-center">
        <MapPin size={18} aria-hidden className="pointer-events-none absolute left-3.5 text-muted" />
        <input
          id={inputId}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={q}
          placeholder={placeholder ?? t("addressPlaceholder")}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => items.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!open || items.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(items.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && active >= 0) {
              e.preventDefault();
              const s = items[active];
              if (s) void pick(s);
            } else if (e.key === "Escape") setOpen(false);
          }}
          className="h-12 w-full min-w-0 rounded-input border-[1.5px] border-line bg-surface pl-10 pr-3.5 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-brand focus:shadow-[var(--shadow-focus)]"
        />
        {busy ? <span aria-hidden className="absolute right-3.5 size-4 animate-spin rounded-full border-2 border-muted border-r-transparent" /> : null}
      </div>
      {open && items.length > 0 ? (
        <ul id={listId} role="listbox" className="absolute top-full z-[1001] m-0 mt-1 flex w-full list-none flex-col gap-0.5 rounded-tile border border-line-soft bg-surface p-1.5 shadow-[var(--shadow-pop)]">
          {items.map((s, i) => (
            <li
              key={s.placeId}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                void pick(s);
              }}
              className={cn("flex min-w-0 cursor-pointer flex-col rounded-field px-3 py-2", i === active ? "bg-brand-soft" : "hover:bg-bg")}
            >
              <span className="truncate text-sm font-bold text-ink">{s.main}</span>
              {s.secondary ? <span className="truncate text-xs text-muted">{s.secondary}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="m-0 text-xs text-muted">{error}</p> : null}
    </div>
  );
}
