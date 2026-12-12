"use client";

import { Building2, Check, Globe2, MapPin, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatNumber } from "@/i18n/format";
import { Avatar, Button, ChoiceCards, Notice, Select, Spinner, cn } from "@/ui";
import { searchPlacesAction, searchVenuesAction, type PlaceHit, type VenueHit } from "../actions";
import type { OwnVenue } from "../formData";
import type { FormState } from "../formModel";

type Props = {
  f: FormState;
  set: (patch: Partial<FormState>) => void;
  partnerType: "venue" | "organizer";
  partnerName: string;
  ownVenues: OwnVenue[] | null;
  /** Hosting approval already given (edit): changing the venue sends a new request. */
  approved: boolean;
  showErrors: boolean;
};

/** Section 1: who hosts and where (§ G.6). */
export function PlacePicker({ f, set, partnerType, partnerName, ownVenues, approved, showErrors }: Props) {
  const tf = useT("wsEventForm");
  const missingPlace = showErrors && (f.placeMode === "own" ? !f.ownVenueId : f.placeMode === "partner" ? !f.partnerVenue : !f.googlePlace);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 rounded-tile bg-bg px-4 py-3">
        <Avatar name={partnerName} size={40} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-extrabold text-ink">{partnerName}</span>
          <span className="text-xs font-bold text-muted">{partnerType === "venue" ? tf("hostYouVenue") : tf("hostYouOrganizer")}</span>
        </span>
      </div>

      {partnerType === "venue" ? (
        <OwnVenuePicker f={f} set={set} ownVenues={ownVenues} />
      ) : (
        <>
          <ChoiceCards
            label={tf("placeModeLabel")}
            value={f.placeMode === "own" ? "partner" : f.placeMode}
            onChange={(v) => set({ placeMode: v })}
            options={[
              { value: "partner", title: tf("placePartner"), description: tf("placePartnerDesc"), icon: <Building2 size={18} aria-hidden /> },
              { value: "google", title: tf("placeGoogle"), description: tf("placeGoogleDesc"), icon: <Globe2 size={18} aria-hidden /> },
            ]}
          />
          {f.placeMode === "google" ? <GooglePlacePicker f={f} set={set} /> : <PartnerVenuePicker f={f} set={set} approved={approved} />}
        </>
      )}
      {missingPlace ? (
        <p role="alert" className="m-0 text-xs font-bold text-danger">
          {tf("issuePlace")}
        </p>
      ) : null}
    </div>
  );
}

function OwnVenuePicker({ f, set, ownVenues }: { f: FormState; set: (p: Partial<FormState>) => void; ownVenues: OwnVenue[] | null }) {
  const tf = useT("wsEventForm");
  const locale = useLocale();
  if (ownVenues === null) return <Notice tone="warning">{tf("ownVenuesMissing")}</Notice>;
  if (ownVenues.length === 0) return <Notice tone="warning">{tf("ownVenuesNone")}</Notice>;
  const current = ownVenues.find((v) => v.id === f.ownVenueId) ?? null;
  return (
    <div className="flex flex-col gap-3">
      {ownVenues.length > 1 ? (
        <Select label={tf("ownVenueLabel")} value={f.ownVenueId ?? ""} onChange={(e) => set({ ownVenueId: e.target.value || null })}>
          <option value="">{tf("ownVenueChoose")}</option>
          {ownVenues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </Select>
      ) : null}
      {current ? (
        <div className="flex items-start gap-3 rounded-panel border-[1.5px] border-brand bg-brand-soft p-4">
          <MapPin size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-ink" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[15px] font-extrabold text-ink">{current.name}</span>
            <span className="text-[13px] text-ink-2">
              {[current.address, current.city].filter(Boolean).join(", ")}
              {current.capacity ? ` · ${tf("capacityN", { count: formatNumber(current.capacity, locale) })}` : ""}
            </span>
          </span>
        </div>
      ) : null}
      <p className="m-0 text-xs text-muted">{tf("ownVenueNote")}</p>
    </div>
  );
}

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function SearchField({ value, onChange, placeholder, label, busy }: { value: string; onChange: (v: string) => void; placeholder: string; label: string; busy: boolean }) {
  return (
    <label className="flex h-12 min-w-0 items-center gap-2 rounded-input border-[1.5px] border-line bg-surface px-3.5 focus-within:border-brand focus-within:shadow-[var(--shadow-focus)]">
      <Search size={18} aria-hidden className="shrink-0 text-muted" />
      <input type="search" aria-label={label} autoComplete="off" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-subtle" />
      {busy ? <Spinner /> : null}
    </label>
  );
}

function PartnerVenuePicker({ f, set, approved }: { f: FormState; set: (p: Partial<FormState>) => void; approved: boolean }) {
  const tf = useT("wsEventForm");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 300);
  const [hits, setHits] = useState<VenueHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "missing" | "error">("idle");
  const [editing, setEditing] = useState(!f.partnerVenue);
  const seq = useRef(0);

  useEffect(() => {
    if (dq.trim().length < 2) {
      setHits([]);
      return;
    }
    const n = ++seq.current;
    setBusy(true);
    void searchVenuesAction(dq).then((r) => {
      if (n !== seq.current) return;
      setBusy(false);
      if (r.ok) {
        setHits(r.data);
        setState("idle");
      } else setState(r.code === "missing" ? "missing" : "error");
    });
  }, [dq]);

  if (f.partnerVenue && !editing) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 rounded-panel border-[1.5px] border-brand bg-brand-soft p-4">
          <Avatar name={f.partnerVenue.name} size={40} shape="square" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-extrabold text-ink">{f.partnerVenue.name}</span>
            {f.partnerVenue.sub ? <span className="truncate text-[13px] text-ink-2">{f.partnerVenue.sub}</span> : null}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            {tf("change")}
          </Button>
        </div>
        <Notice tone="info">{approved ? tf("partnerApprovedNote") : tf("partnerRequestNote", { venue: f.partnerVenue.name })}</Notice>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <SearchField value={q} onChange={setQ} placeholder={tf("venueSearchPh")} label={tf("venueSearch")} busy={busy} />
      {state === "missing" ? <Notice tone="warning">{tf("venueSearchMissing")}</Notice> : state === "error" ? <Notice tone="danger">{tf("searchError")}</Notice> : null}
      {hits.length ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {hits.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => {
                  const sub = [v.area ?? v.city, v.capacity ? tf("capacityN", { count: formatNumber(v.capacity, locale) }) : null].filter(Boolean).join(" · ") || null;
                  set({ partnerVenue: { id: v.id, name: v.name, sub } });
                  setEditing(false);
                  setQ("");
                }}
                className={cn("flex w-full items-center gap-3 rounded-tile border-[1.5px] bg-surface p-3 text-left hover:border-brand", f.partnerVenue?.id === v.id ? "border-brand" : "border-line")}
              >
                <Avatar name={v.name} size={36} shape="square" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-extrabold text-ink">{v.name}</span>
                  <span className="truncate text-xs text-muted">{[v.venueType, v.area, v.city].filter(Boolean).join(" · ")}</span>
                </span>
                {f.partnerVenue?.id === v.id ? <Check size={16} aria-hidden className="text-brand-ink" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : dq.trim().length >= 2 && !busy && state === "idle" ? (
        <p className="m-0 text-sm text-muted">{tf("venueNoResults")}</p>
      ) : (
        <p className="m-0 text-xs text-muted">{tf("venueSearchHint")}</p>
      )}
      {f.partnerVenue ? (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setEditing(false)}>
          {tf("keepVenue", { name: f.partnerVenue.name })}
        </Button>
      ) : null}
    </div>
  );
}

function GooglePlacePicker({ f, set }: { f: FormState; set: (p: Partial<FormState>) => void }) {
  const tf = useT("wsEventForm");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 350);
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "missing" | "error">("idle");
  const seq = useRef(0);

  useEffect(() => {
    if (dq.trim().length < 3) {
      setHits([]);
      return;
    }
    const n = ++seq.current;
    setBusy(true);
    void searchPlacesAction(dq, locale).then((r) => {
      if (n !== seq.current) return;
      setBusy(false);
      if (r.ok) {
        setHits(r.data);
        setState("idle");
      } else setState(r.code === "missing" ? "missing" : "error");
    });
  }, [dq, locale]);

  return (
    <div className="flex flex-col gap-3">
      {f.googlePlace ? (
        <div className="flex items-start gap-3 rounded-panel border-[1.5px] border-brand bg-brand-soft p-4">
          <MapPin size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-ink" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-extrabold text-ink">{f.googlePlace.name}</span>
            <span className="text-[13px] text-ink-2">{[f.googlePlace.address, f.googlePlace.city].filter(Boolean).join(", ")}</span>
          </span>
        </div>
      ) : null}
      <SearchField value={q} onChange={setQ} placeholder={tf("placeSearchPh")} label={tf("placeSearch")} busy={busy} />
      {state === "missing" ? <Notice tone="warning">{tf("placeSearchMissing")}</Notice> : state === "error" ? <Notice tone="danger">{tf("searchError")}</Notice> : null}
      {hits.length ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {hits.map((p) => (
            <li key={p.placeId}>
              <button
                type="button"
                onClick={() => {
                  set({ googlePlace: { placeId: p.placeId, name: p.name, address: p.address, city: p.city, lat: p.lat, lng: p.lng } });
                  setQ("");
                  setHits([]);
                }}
                className="flex w-full items-start gap-3 rounded-tile border-[1.5px] border-line bg-surface p-3 text-left hover:border-brand"
              >
                <MapPin size={16} aria-hidden className="mt-0.5 shrink-0 text-muted" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-extrabold text-ink">{p.name}</span>
                  <span className="truncate text-xs text-muted">{p.address}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : dq.trim().length >= 3 && !busy && state === "idle" ? (
        <p className="m-0 text-sm text-muted">{tf("placeNoResults")}</p>
      ) : null}
      <p className="m-0 text-xs text-muted">{tf("placeGoogleNote")}</p>
    </div>
  );
}
