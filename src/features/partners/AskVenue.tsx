"use client";

import { Plus, Search, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { Avatar, Button, Input, Modal, Notice, Select, Spinner, Textarea, useToast } from "@/ui";
import { searchVenuesAction, type VenueHit } from "@/features/events/actions";
import { zonedInputToIso } from "@/features/events/time";
import { createHostingRequestAction } from "./actions";
import type { RequestableEvent } from "./types";

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** "+ Ask a venue to host" and its dialog (route 128 search, route 276 request). */
export function AskVenue({ events, tz, available }: { events: RequestableEvent[]; tz: string; available: boolean }) {
  const t = useT("wsPartners");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" icon={<Plus size={18} aria-hidden />} disabled={!available} title={available ? undefined : t("requestsMissing")} onClick={() => setOpen(true)}>
        {t("ask")}
      </Button>
      {open ? <AskDialog events={events} tz={tz} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AskDialog({ events, tz, onClose }: { events: RequestableEvent[]; tz: string; onClose: () => void }) {
  const t = useT("wsPartners");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [hits, setHits] = useState<VenueHit[]>([]);
  const [searchState, setSearchState] = useState<"idle" | "busy" | "missing" | "error">("idle");
  const [venue, setVenue] = useState<VenueHit | null>(null);
  const [eventId, setEventId] = useState<string>(events[0]?.id ?? "new");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [guests, setGuests] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [key] = useState(newKey);
  const [pending, startTransition] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    const id = setTimeout(() => setDq(q.trim()), 300);
    return () => clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (dq.length < 2) return;
    const n = ++seq.current;
    setSearchState("busy");
    void searchVenuesAction(dq).then((r) => {
      if (n !== seq.current) return;
      if (r.ok) {
        setHits(r.data);
        setSearchState("idle");
      } else setSearchState(r.code === "missing" ? "missing" : "error");
    });
  }, [dq]);

  const sub = (v: VenueHit) => [v.venueType, v.area ?? v.city, v.capacity ? t("guestsN", { count: formatNumber(v.capacity, locale) }) : null].filter(Boolean).join(" · ");
  const ev = events.find((e) => e.id === eventId) ?? null;

  const submit = () => {
    const errs: Record<string, string> = {};
    if (!venue) errs.venue = t("errVenue");
    let startsAt: string | null = ev?.startsAt ?? null;
    let endsAt: string | null = ev?.endsAt ?? null;
    if (!ev) {
      startsAt = zonedInputToIso(start, tz);
      endsAt = zonedInputToIso(end, tz);
      if (!startsAt || new Date(startsAt).getTime() <= Date.now()) errs.start = t("errStart");
      if (!endsAt || (startsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime())) errs.end = t("errEnd");
    } else {
      // Events without an end are asked for 6 hours.
      endsAt ??= new Date(new Date(ev.startsAt).getTime() + 6 * 3600000).toISOString();
    }
    const g = guests.trim() === "" ? null : Number(guests);
    if (g !== null && (!Number.isFinite(g) || g < 1)) errs.guests = t("errGuests");
    setErrors(errs);
    if (Object.keys(errs).length || !venue || !startsAt || !endsAt) return;
    startTransition(async () => {
      const r = await createHostingRequestAction({ venueId: venue.id, eventId: ev?.id ?? null, startsAt, endsAt, expectedGuests: g, message }, key);
      if (r.ok) {
        toast(t("sent", { venue: venue.name }), "success");
        onClose();
        router.refresh();
        return;
      }
      const msg =
        r.code === "missing"
          ? t("requestsMissing")
          : r.code === "already_pending" || r.code === "conflict"
            ? t("errAlreadyPending")
            : r.code === "forbidden"
              ? t("errForbidden")
              : r.code === "not_hostable" || r.code === "not_found"
                ? t("errNotHostable")
                : t("errGeneric");
      toast(msg, "danger");
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={t("askTitle")}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button icon={<Send size={16} aria-hidden />} loading={pending} onClick={submit}>
            {t("send")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-extrabold text-ink">{t("venueLabel")}</span>
          {venue ? (
            <div className="flex items-center gap-3 rounded-tile border-2 border-brand bg-brand-soft p-3">
              <Avatar name={venue.name} size={36} shape="square" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-extrabold text-ink">{venue.name}</span>
                <span className="truncate text-xs text-ink-2">{sub(venue)}</span>
              </span>
              <Button size="sm" variant="secondary" onClick={() => setVenue(null)}>
                {t("change")}
              </Button>
            </div>
          ) : (
            <>
              <label className="flex h-12 min-w-0 items-center gap-2 rounded-input border-[1.5px] border-line bg-surface px-3.5 focus-within:border-brand focus-within:shadow-[var(--shadow-focus)]">
                <Search size={18} aria-hidden className="shrink-0 text-muted" />
                <input
                  type="search"
                  aria-label={t("venueSearch")}
                  autoComplete="off"
                  autoFocus
                  value={q}
                  placeholder={t("venueSearchPh")}
                  onChange={(e) => setQ(e.target.value)}
                  className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-subtle"
                />
                {searchState === "busy" ? <Spinner /> : null}
              </label>
              {searchState === "missing" ? <Notice tone="warning">{t("searchMissing")}</Notice> : searchState === "error" ? <Notice tone="danger">{t("searchError")}</Notice> : null}
              {dq.length >= 2 && hits.length ? (
                <ul className="m-0 flex max-h-64 list-none flex-col gap-1.5 overflow-y-auto p-0">
                  {hits.map((v) => (
                    <li key={v.id}>
                      <button
                        type="button"
                        onClick={() => setVenue(v)}
                        className="flex min-h-16 w-full items-center gap-3 rounded-tile border-2 border-line-soft bg-surface px-3.5 py-2.5 text-left hover:border-brand"
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-extrabold text-ink">{v.name}</span>
                          <span className="truncate text-xs text-muted">{sub(v)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : dq.length >= 2 && searchState === "idle" ? (
                <p className="m-0 text-sm text-muted">{t("noVenues")}</p>
              ) : (
                <p className="m-0 text-xs text-muted">{t("venueSearchHint")}</p>
              )}
              {errors.venue ? (
                <p role="alert" className="m-0 text-xs font-bold text-danger">
                  {errors.venue}
                </p>
              ) : null}
            </>
          )}
        </div>

        <Select label={t("eventLabel")} value={eventId} onChange={(e) => setEventId(e.target.value)}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {e.status === "draft" ? t("draft") : formatDate(e.startsAt, "dayShort", locale, tz)}
            </option>
          ))}
          <option value="new">{t("newEvent")}</option>
        </Select>
        {ev ? (
          <p className="m-0 -mt-2 text-xs text-muted">{t("eventWhen", { date: formatDate(ev.startsAt, "dayTime", locale, tz) })}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="datetime-local" label={t("starts")} value={start} onChange={(e) => setStart(e.target.value)} error={errors.start} />
            <Input type="datetime-local" label={t("ends")} min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} error={errors.end} />
          </div>
        )}
        <Input label={t("expectedGuests")} optional={t("optional")} inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value.replace(/[^0-9]/g, ""))} error={errors.guests} fieldClassName="sm:max-w-[240px]" />
        <Textarea label={t("message")} placeholder={t("messagePh")} value={message} maxLength={1000} counter onChange={(e) => setMessage(e.target.value)} />
        <p className="m-0 text-xs text-muted">{t("askNote")}</p>
      </div>
    </Modal>
  );
}
