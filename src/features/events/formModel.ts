/**
 * The event form's state, its validation (§ G.5 rules, design messages) and
 * the conversion to the route 78/79 body. Pure functions: used by the client
 * form and by the server action.
 */

import { eventDays, isoToZonedInput, isoToZonedTime, timeNear, zonedInputToIso } from "./time";
import type { EventDetail, MusicSettingsFull, RefundPolicy, RepeatFreq, TierKind } from "./types";

export const VENUE_KINDS: TierKind[] = ["guest", "timed", "ga", "drink", "table", "custom"];
export const ORGANIZER_KINDS: TierKind[] = ["early", "waves", "day", "multi", "vippass", "table", "custom"];

export const KIND = {
  guest: { paid: false, door: true, duo: false, group: false },
  timed: { paid: true, door: true, duo: true, group: true },
  ga: { paid: true, door: true, duo: true, group: true },
  drink: { paid: true, door: true, duo: true, group: true },
  table: { paid: true, door: true, duo: false, group: false },
  early: { paid: true, door: false, duo: false, group: false },
  waves: { paid: true, door: false, duo: false, group: false },
  day: { paid: true, door: false, duo: false, group: false },
  multi: { paid: true, door: false, duo: false, group: false },
  vippass: { paid: true, door: false, duo: false, group: false },
  custom: { paid: true, door: false, duo: true, group: true },
} satisfies Record<TierKind, { paid: boolean; door: boolean; duo: boolean; group: boolean }>;

export const DRINK_KINDS = ["softs", "beers", "cocktails", "wine"] as const;
export const ZONES = ["vip_area", "backstage", "fast_lane", "front_stage", "private_bar"] as const;
export const UNTIL_OPTIONS = ["23:30", "00:00", "00:30", "01:00", "01:30"] as const;

export type Mode = "fixed" | "pct";
export type WaveDraft = { id: string | null; name: string; price: string; qty: string; soldCount: number; status: "sold_out" | "on_sale" | "upcoming" | null };

export type TierDraft = {
  key: string;
  id: string | null;
  kind: TierKind;
  name: string;
  price: string;
  door: string;
  qty: string;
  soldCount: number;
  validUntil: string;
  drinksType: "glass" | "bucket" | "bottle";
  drinksCount: number;
  drinksKinds: string[];
  drinksDescription: string;
  admits: number;
  qrMode: "group" | "per_guest";
  earlyEnd: string;
  earlyQty: string;
  waves: WaveDraft[];
  validDays: string[];
  zones: string[];
  perks: string;
  /** Note; "What's included" for custom; "Table package" for table. */
  description: string;
  studentOn: boolean;
  studentMode: Mode;
  studentValue: string;
  fastTrack: boolean;
  groupOn: boolean;
  groupSize: number;
  groupMode: Mode;
  groupValue: string;
  duoOn: boolean;
  duoMode: Mode;
  duoValue: string;
  /** Kept from the server, not edited by the form. */
  salesStartAt: string | null;
  salesEndAt: string | null;
  freeForLadies: boolean;
  /** Read-only link to the same tier on the other dates of a series (§ G.16). */
  seriesTierKey: string | null;
};

export type PlaceMode = "own" | "partner" | "google";
export type GooglePlace = { placeId: string | null; name: string; address: string | null; city: string | null; lat: number; lng: number };
export type PartnerVenue = { id: string; name: string; sub: string | null };

export type FormState = {
  placeMode: PlaceMode;
  ownVenueId: string | null;
  partnerVenue: PartnerVenue | null;
  googlePlace: GooglePlace | null;
  heroImageUrl: string | null;
  gallery: { url: string; mediaType: "image" | "video" }[];
  title: string;
  shortDescription: string;
  description: string;
  tagIds: string[];
  minAge: "18" | "21" | "all";
  dressCode: string;
  houseRules: string;
  otherPolicies: { title: string; description: string }[];
  start: string;
  end: string;
  doorsOpen: string;
  lastEntry: string;
  repeat: "none" | RepeatFreq;
  repeatEnd: "never" | "date";
  repeatUntil: string;
  tiers: TierDraft[];
  payAtVenue: boolean;
  approvalMode: "auto" | "manual";
  maxTicketsPerOrder: number;
  refundKind: "inherit" | RefundPolicy["kind"];
  refundDetails: string;
  musicMode: MusicSettingsFull["musicMode"];
  suggestionsCloseAt: string;
  suggestionsPerUser: number;
  votingOpens: MusicSettingsFull["votingOpens"];
  votingOpensAt: string;
  managedBy: MusicSettingsFull["managedBy"];
  venueQr: boolean;
  staff: { memberId: string; role: "entry" | "music" }[];
  doorNotes: string;
  publishMode: "draft" | "scheduled" | "published";
  publishAt: string;
  visibility: "public" | "members";
  notifyFollowers: boolean;
  waitlistEnabled: boolean;
  sharingEnabled: boolean;
};

export const HOUSE_RULES_TITLE = "House rules";

let seq = 0;
export const newKey = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Cents → "20" / "20,5" style entry string. */
export function centsToInput(c: number | null | undefined) {
  if (c === null || c === undefined) return "";
  const v = c / 100;
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ",");
}

/** "20,50" → 2050 cents (NaN when not a number). */
export function inputToCents(v: string): number {
  const x = parseFloat(String(v).replace(",", ".").replace(/[^0-9.]/g, ""));
  return Number.isNaN(x) ? NaN : Math.round(x * 100);
}

const intOf = (v: string) => {
  const x = parseInt(String(v).replace(/[^0-9]/g, ""), 10);
  return Number.isNaN(x) ? NaN : x;
};

export function newTier(kind: TierKind, name: string, days: string[]): TierDraft {
  return {
    key: newKey(),
    id: null,
    kind,
    name,
    price: "",
    door: "",
    qty: "",
    soldCount: 0,
    validUntil: kind === "timed" ? "00:30" : "",
    drinksType: "glass",
    drinksCount: 2,
    drinksKinds: ["softs", "beers"],
    drinksDescription: "",
    admits: kind === "table" ? 6 : 4,
    qrMode: kind === "table" ? "group" : "per_guest",
    earlyEnd: "",
    earlyQty: "",
    waves: kind === "waves" ? [
      { id: null, name: "Phase 1", price: "", qty: "", soldCount: 0, status: null },
      { id: null, name: "Phase 2", price: "", qty: "", soldCount: 0, status: null },
    ] : [],
    validDays: kind === "multi" ? days.slice() : days.slice(0, 1),
    zones: kind === "vippass" ? ["vip_area", "fast_lane"] : [],
    perks: "",
    description: "",
    studentOn: false,
    studentMode: "pct",
    studentValue: "15",
    fastTrack: kind === "table" || kind === "vippass",
    groupOn: false,
    groupSize: 5,
    groupMode: "pct",
    groupValue: "15",
    duoOn: false,
    duoMode: "pct",
    duoValue: "10",
    salesStartAt: null,
    salesEndAt: null,
    freeForLadies: false,
    seriesTierKey: null,
  };
}

export function emptyForm(opts: { partnerType: "venue" | "organizer"; ownVenueId: string | null }): FormState {
  return {
    placeMode: opts.partnerType === "venue" ? "own" : "partner",
    ownVenueId: opts.ownVenueId,
    partnerVenue: null,
    googlePlace: null,
    heroImageUrl: null,
    gallery: [],
    title: "",
    shortDescription: "",
    description: "",
    tagIds: [],
    minAge: "18",
    dressCode: "",
    houseRules: "",
    otherPolicies: [],
    start: "",
    end: "",
    doorsOpen: "",
    lastEntry: "",
    repeat: "none",
    repeatEnd: "never",
    repeatUntil: "",
    tiers: [],
    payAtVenue: false,
    approvalMode: "auto",
    maxTicketsPerOrder: 10,
    refundKind: "inherit",
    refundDetails: "",
    musicMode: "suggest",
    suggestionsCloseAt: "",
    suggestionsPerUser: 3,
    votingOpens: "on_publish",
    votingOpensAt: "",
    managedBy: "team",
    venueQr: true,
    staff: [],
    doorNotes: "",
    publishMode: "draft",
    publishAt: "",
    visibility: "public",
    notifyFollowers: true,
    waitlistEnabled: false,
    sharingEnabled: true,
  };
}

/** Route 76 → form state. `keepIds: false` makes a copy (duplicate fallback). */
export function detailToForm(d: EventDetail, tz: string, opts: { partnerType: "venue" | "organizer"; keepIds: boolean }): FormState {
  const base = emptyForm({ partnerType: opts.partnerType, ownVenueId: null });
  const v = d.venueDetail;
  let placeMode: PlaceMode = opts.partnerType === "venue" ? "own" : "partner";
  if (opts.partnerType === "organizer" && v && !v.registered) placeMode = "google";
  const house = d.policies.find((p) => p.title === HOUSE_RULES_TITLE);
  const m = d.musicSettings;
  const status = d.status;
  return {
    ...base,
    placeMode,
    ownVenueId: opts.partnerType === "venue" ? (v?.id ?? null) : null,
    partnerVenue: placeMode === "partner" && v?.id ? { id: v.id, name: v.name, sub: v.city } : null,
    googlePlace:
      placeMode === "google" && v
        ? { placeId: v.googlePlaceId, name: v.name, address: v.addressLine1, city: v.city, lat: v.lat ?? 0, lng: v.lng ?? 0 }
        : null,
    heroImageUrl: d.heroImageUrl,
    gallery: d.gallery,
    title: d.title,
    shortDescription: d.shortDescription ?? "",
    description: d.description ?? "",
    tagIds: d.tagIds,
    minAge: d.minAge === 21 ? "21" : d.minAge === 18 ? "18" : d.minAge === null ? "all" : "18",
    dressCode: d.dressCode ?? "",
    houseRules: house?.description ?? "",
    otherPolicies: d.policies.filter((p) => p.title !== HOUSE_RULES_TITLE),
    start: isoToZonedInput(d.startsAt, tz),
    end: isoToZonedInput(d.endsAt, tz),
    doorsOpen: isoToZonedTime(d.doorsOpenAt, tz),
    lastEntry: isoToZonedTime(d.lastEntryAt, tz),
    repeat: opts.keepIds && d.recurrence ? d.recurrence.freq : "none",
    repeatEnd: d.recurrence?.until ? "date" : "never",
    repeatUntil: d.recurrence?.until ?? "",
    tiers: d.tiers.map((t) => ({
      ...newTier(t.kind, t.name, []),
      key: newKey(),
      id: opts.keepIds ? t.id || null : null,
      seriesTierKey: opts.keepIds ? t.seriesTierKey : null,
      price: t.kind === "guest" ? "" : centsToInput(t.priceCents),
      door: centsToInput(t.doorPriceCents),
      qty: t.capacity === null ? "" : String(t.capacity),
      soldCount: opts.keepIds ? (t.soldCount ?? 0) : 0,
      validUntil: t.validUntil ?? "",
      drinksType: t.drinks?.type ?? "glass",
      drinksCount: t.drinks?.count ?? 2,
      drinksKinds: t.drinks?.kinds ?? ["softs", "beers"],
      drinksDescription: t.drinks?.description ?? "",
      admits: t.admitsCount > 1 ? t.admitsCount : t.kind === "table" ? 6 : 4,
      qrMode: t.qrMode,
      earlyEnd: isoToZonedInput(t.salesEndAt, tz),
      earlyQty: t.salesEndAfterQty === null ? "" : String(t.salesEndAfterQty),
      waves: t.waves.map((w) => ({ id: opts.keepIds ? w.id : null, name: w.name, price: centsToInput(w.priceCents), qty: String(w.capacity), soldCount: opts.keepIds ? w.soldCount : 0, status: opts.keepIds ? w.status : null })),
      validDays: t.validDays,
      zones: t.zones,
      perks: t.kind === "vippass" ? t.benefits.join(", ") : "",
      description: t.description ?? "",
      studentOn: !!t.studentPrice,
      studentMode: t.studentPrice?.mode ?? "pct",
      studentValue: t.studentPrice ? (t.studentPrice.mode === "fixed" ? centsToInput(t.studentPrice.value) : String(t.studentPrice.value)) : "15",
      fastTrack: t.fastTrack,
      groupOn: !!t.groupPack,
      groupSize: t.groupPack?.size ?? 5,
      groupMode: t.groupPack?.mode ?? "pct",
      groupValue: t.groupPack ? (t.groupPack.mode === "fixed" ? centsToInput(t.groupPack.value) : String(t.groupPack.value)) : "15",
      duoOn: !!t.duo,
      duoMode: t.duo?.mode ?? "pct",
      duoValue: t.duo ? (t.duo.mode === "fixed" ? centsToInput(t.duo.value) : String(t.duo.value)) : "10",
      salesStartAt: t.kind === "early" ? null : t.salesStartAt,
      salesEndAt: t.kind === "early" ? null : t.salesEndAt,
      freeForLadies: t.freeForLadies,
    })),
    payAtVenue: d.payAtVenueEnabled,
    approvalMode: d.approvalMode,
    maxTicketsPerOrder: d.maxTicketsPerOrder ?? 10,
    refundKind: d.refundPolicy?.kind ?? "inherit",
    refundDetails: d.refundPolicy?.details ?? "",
    musicMode: m?.musicMode ?? "suggest",
    suggestionsCloseAt: isoToZonedInput(m?.suggestionsCloseAt, tz),
    suggestionsPerUser: m?.suggestionsPerUser ?? 3,
    votingOpens: m?.votingOpens ?? "on_publish",
    votingOpensAt: isoToZonedInput(m?.votingOpensAt, tz),
    managedBy: m?.managedBy ?? "both",
    venueQr: m ? !m.votingRequiresTicket : true,
    staff: (d.staff ?? []).map((s) => ({ memberId: s.memberId, role: s.role })),
    doorNotes: d.doorNotes ?? "",
    publishMode: !opts.keepIds ? "draft" : status === "scheduled" ? "scheduled" : status === "draft" ? "draft" : "published",
    publishAt: opts.keepIds ? isoToZonedInput(d.publishAt, tz) : "",
    visibility: d.visibility,
    notifyFollowers: opts.keepIds ? d.notifyFollowers : true,
    waitlistEnabled: d.waitlistEnabled,
    sharingEnabled: d.sharingEnabled,
  };
}

/* ---------------------------------------------------------------- checks */

export type TierError = { key: TierErrorKey; vars?: Record<string, string | number> };
export type TierErrorKey =
  | "errPrice"
  | "errDoor"
  | "errPriceBelowDoor"
  | "errQty"
  | "errBucket"
  | "errBottle"
  | "errTablePackage"
  | "errCustom"
  | "errStudent"
  | "errDuo"
  | "errGroup"
  | "errWaveRows"
  | "errWavePrice"
  | "errWaveQty"
  | "errDays"
  | "errDay"
  | "errUntil"
  | "errEarlyEnd"
  | "errDrinkKinds"
  | "errQtyBelowSold";

function optionTotal(mode: Mode, value: string, unit: number, n: number) {
  if (mode === "fixed") return inputToCents(value);
  const pct = parseFloat(value.replace(",", "."));
  return Number.isNaN(pct) ? NaN : Math.round(unit * n * (1 - pct / 100));
}

function badOption(mode: Mode, value: string, unit: number, n: number) {
  if (mode === "pct") {
    const pct = parseFloat(value.replace(",", "."));
    return Number.isNaN(pct) || pct < 1 || pct > 90;
  }
  const v = inputToCents(value);
  return Number.isNaN(v) || v <= 0 || (!Number.isNaN(unit) && v >= unit * n);
}

export function optionPrice(t: TierDraft, which: "student" | "duo" | "group") {
  const unit = inputToCents(t.price);
  if (which === "student") return optionTotal(t.studentMode, t.studentValue, unit, 1);
  if (which === "duo") return optionTotal(t.duoMode, t.duoValue, unit, 2);
  return optionTotal(t.groupMode, t.groupValue, unit, t.groupSize);
}

export const sharedDrink = (t: TierDraft) => t.kind === "drink" && t.drinksType !== "glass";
export const duoAllowed = (t: TierDraft) => KIND[t.kind].duo && !sharedDrink(t);
export const groupAllowed = (t: TierDraft) => KIND[t.kind].group && !(t.kind === "drink" && t.drinksType !== "glass");

export function tierErrors(t: TierDraft): TierError[] {
  const k = KIND[t.kind];
  const errs: TierError[] = [];
  const price = t.kind === "waves" ? inputToCents(t.waves[0]?.price ?? "") : inputToCents(t.price);
  const door = inputToCents(t.door);
  if (k.paid && (Number.isNaN(price) || price <= 0)) errs.push({ key: "errPrice" });
  if (k.door && Number.isNaN(door)) errs.push({ key: "errDoor" });
  if (k.paid && !Number.isNaN(door) && !Number.isNaN(price) && price > 0 && price >= door) errs.push({ key: "errPriceBelowDoor" });
  if (t.kind !== "waves") {
    // Empty quantity = no limit (API capacity null, 1.35.0).
    const q = t.qty.trim() === "" ? null : intOf(t.qty);
    if (q !== null && (Number.isNaN(q) || q <= 0)) errs.push({ key: "errQty" });
    else if (q !== null && q < t.soldCount) errs.push({ key: "errQtyBelowSold", vars: { sold: t.soldCount } });
  }
  if (t.kind === "timed" && !/^\d{2}:\d{2}$/.test(t.validUntil)) errs.push({ key: "errUntil" });
  if (t.kind === "drink" && t.drinksType === "glass" && t.drinksKinds.length === 0) errs.push({ key: "errDrinkKinds" });
  if (t.kind === "drink" && t.drinksType === "bucket" && !t.drinksDescription.trim()) errs.push({ key: "errBucket" });
  if (t.kind === "drink" && t.drinksType === "bottle" && !t.drinksDescription.trim()) errs.push({ key: "errBottle" });
  if (t.kind === "table" && !t.description.trim()) errs.push({ key: "errTablePackage" });
  if (t.kind === "custom" && !t.description.trim()) errs.push({ key: "errCustom" });
  if (t.kind === "early" && !t.earlyEnd && Number.isNaN(intOf(t.earlyQty))) errs.push({ key: "errEarlyEnd" });
  if (t.kind === "waves") {
    if (t.waves.length < 2) errs.push({ key: "errWaveRows" });
    let prev = 0;
    t.waves.forEach((w) => {
      const p = inputToCents(w.price);
      if (Number.isNaN(p) || p <= prev) errs.push({ key: "errWavePrice", vars: { name: w.name || "—" } });
      const q = intOf(w.qty);
      if (Number.isNaN(q) || q <= 0 || q < w.soldCount) errs.push({ key: "errWaveQty", vars: { name: w.name || "—" } });
      prev = Number.isNaN(p) ? prev : p;
    });
  }
  if (t.kind === "multi" && t.validDays.length < 2) errs.push({ key: "errDays" });
  if (t.kind === "day" && t.validDays.length !== 1) errs.push({ key: "errDay" });
  if (k.paid && t.studentOn && badOption(t.studentMode, t.studentValue, price, 1)) errs.push({ key: "errStudent" });
  if (duoAllowed(t) && t.duoOn && badOption(t.duoMode, t.duoValue, price, 2)) errs.push({ key: "errDuo" });
  if (groupAllowed(t) && t.groupOn && badOption(t.groupMode, t.groupValue, price, t.groupSize)) errs.push({ key: "errGroup" });
  return errs;
}

export type FormIssue =
  | "title"
  | "start"
  | "end"
  | "endBeforeStart"
  | "place"
  | "cover"
  | "tiers"
  | "tierErrors"
  | "publishAt"
  | "doorsOpen"
  | "lastEntry"
  | "shortDescription"
  | "repeatUntil"
  | "votingOpensAt"
  | "refundDetails";

/** Section-level problems. `forPublish` adds the § G.8a "ready to publish" checks. */
export function formIssues(f: FormState, tz: string, forPublish: boolean): FormIssue[] {
  const out: FormIssue[] = [];
  const startIso = zonedInputToIso(f.start, tz);
  const endIso = zonedInputToIso(f.end, tz);
  if (!f.title.trim()) out.push("title");
  if (f.shortDescription.length > 140) out.push("shortDescription");
  if (!startIso) out.push("start");
  if (forPublish && startIso && new Date(startIso).getTime() <= Date.now()) out.push("start");
  if (!endIso) out.push("end");
  else if (startIso && new Date(endIso).getTime() < new Date(startIso).getTime() + 30 * 60000) out.push("endBeforeStart");
  if (f.doorsOpen && !/^\d{2}:\d{2}$/.test(f.doorsOpen)) out.push("doorsOpen");
  if (f.lastEntry && endIso && startIso) {
    const le = timeNear(startIso, f.lastEntry, "after", tz);
    if (!le || new Date(le).getTime() > new Date(endIso).getTime()) out.push("lastEntry");
  }
  if (f.repeat !== "none" && f.repeatEnd === "date" && (!f.repeatUntil || f.repeatUntil <= f.start.slice(0, 10))) out.push("repeatUntil");
  if ((f.musicMode === "vote" || f.musicMode === "both") && f.votingOpens === "at_time" && !f.votingOpensAt) out.push("votingOpensAt");
  if (f.refundKind === "custom" && !f.refundDetails.trim()) out.push("refundDetails");
  const hasPlace = f.placeMode === "own" ? !!f.ownVenueId : f.placeMode === "partner" ? !!f.partnerVenue : !!f.googlePlace;
  if (forPublish && !hasPlace) out.push("place");
  if (forPublish && !f.heroImageUrl) out.push("cover");
  if (forPublish && f.tiers.length === 0) out.push("tiers");
  if (f.tiers.some((t) => tierErrors(t).length > 0)) out.push("tierErrors");
  if (forPublish && f.publishMode === "scheduled") {
    const p = zonedInputToIso(f.publishAt, tz);
    if (!p || new Date(p).getTime() < Date.now() + 5 * 60000 || (startIso && new Date(p).getTime() >= new Date(startIso).getTime())) out.push("publishAt");
  }
  return [...new Set(out)];
}

export const SECTION_OF: Record<FormIssue, string> = {
  title: "details",
  shortDescription: "details",
  start: "date",
  end: "date",
  endBeforeStart: "date",
  doorsOpen: "date",
  lastEntry: "date",
  repeatUntil: "date",
  place: "hosting",
  cover: "media",
  tiers: "tickets",
  tierErrors: "tickets",
  refundDetails: "tickets",
  votingOpensAt: "music",
  publishAt: "publishing",
};

/* ------------------------------------------------------------------ body */

const nullIfEmpty = (s: string) => (s.trim() ? s.trim() : null);

function optBody(on: boolean, mode: Mode, value: string) {
  if (!on) return null;
  return { mode, value: mode === "fixed" ? inputToCents(value) : Math.round(parseFloat(value.replace(",", "."))) };
}

export function tierBody(t: TierDraft, currency: string, tz: string, days: string[]) {
  const k = KIND[t.kind];
  const waves = t.kind === "waves"
    ? t.waves.map((w) => ({ ...(w.id ? { id: w.id } : {}), name: w.name.trim() || "—", priceCents: inputToCents(w.price), capacity: intOf(w.qty) }))
    : [];
  const priceCents = !k.paid ? 0 : t.kind === "waves" ? (waves[0]?.priceCents ?? 0) : inputToCents(t.price);
  const door = inputToCents(t.door);
  const shared = sharedDrink(t);
  const admits = t.kind === "table" || shared ? t.admits : 1;
  return {
    ...(t.id ? { id: t.id } : {}),
    kind: t.kind,
    name: t.name.trim(),
    description: nullIfEmpty(t.description),
    priceCents,
    salePriceCents: null,
    doorPriceCents: Number.isNaN(door) ? null : door,
    currency,
    capacity: t.kind === "waves" ? waves.reduce((s, w) => s + (Number.isNaN(w.capacity) ? 0 : w.capacity), 0) : t.qty.trim() === "" ? null : intOf(t.qty),
    isFree: priceCents === 0,
    freeForLadies: t.freeForLadies,
    benefits: t.kind === "vippass" && t.perks.trim() ? t.perks.split(",").map((x) => x.trim()).filter(Boolean) : [],
    salesStartAt: t.salesStartAt,
    salesEndAt: t.kind === "early" ? zonedInputToIso(t.earlyEnd, tz) : t.salesEndAt,
    salesEndAfterQty: t.kind === "early" && !Number.isNaN(intOf(t.earlyQty)) ? intOf(t.earlyQty) : null,
    opensNextOnEnd: t.kind === "early",
    validUntil: (t.kind === "timed" || t.kind === "guest") && /^\d{2}:\d{2}$/.test(t.validUntil) ? t.validUntil : null,
    drinks: t.kind === "drink"
      ? t.drinksType === "glass"
        ? { type: "glass", count: t.drinksCount, kinds: t.drinksKinds, description: null }
        : { type: t.drinksType, count: null, kinds: [], description: nullIfEmpty(t.drinksDescription) }
      : null,
    admitsCount: admits,
    qrMode: admits > 1 ? t.qrMode : "per_guest",
    waves,
    validDays: t.kind === "day" || t.kind === "multi" ? t.validDays.filter((d) => days.includes(d)) : [],
    zones: t.kind === "vippass" ? t.zones : [],
    studentPrice: k.paid ? optBody(t.studentOn, t.studentMode, t.studentValue) : null,
    fastTrack: k.paid && t.fastTrack,
    groupPack: groupAllowed(t) && t.groupOn ? { size: t.groupSize, ...optBody(true, t.groupMode, t.groupValue)! } : null,
    duo: duoAllowed(t) ? optBody(t.duoOn, t.duoMode, t.duoValue) : null,
  };
}

/** The keys of a tier that today's server (phase 3/4) understands. */
export const LEGACY_TIER_KEYS = ["id", "name", "description", "priceCents", "doorPriceCents", "currency", "capacity", "isFree", "freeForLadies", "benefits", "salesStartAt", "salesEndAt"];
/** The keys of an event body that today's server understands (phase 3, § L.1, § R.3). */
export const LEGACY_EVENT_KEYS = [
  "title", "description", "startsAt", "endsAt", "venueId", "venueName", "addressLine1", "city", "location", "googlePlaceId",
  "heroImageUrl", "publish", "currency", "approvalMode", "sharingEnabled", "policies", "ticketTiers", "tagIds", "galleryItems",
  "musicSettings", "doorsOpenAt", "lastEntryAt", "minAge", "payAtVenueEnabled", "maxTicketsPerOrder",
];

export function eventBody(f: FormState, opts: { tz: string; currency: string; isCreate: boolean; publish: "draft" | "scheduled" | "published"; notifyFollowers: boolean; includeStaff: boolean }) {
  const { tz } = opts;
  const startsAt = zonedInputToIso(f.start, tz);
  const endsAt = zonedInputToIso(f.end, tz);
  const days = eventDays(startsAt, endsAt, tz);
  const policies = [...(f.houseRules.trim() ? [{ title: HOUSE_RULES_TITLE, description: f.houseRules.trim() }] : []), ...f.otherPolicies];
  const place =
    f.placeMode === "google" && f.googlePlace
      ? {
          venueId: null,
          venueName: f.googlePlace.name,
          addressLine1: f.googlePlace.address,
          city: f.googlePlace.city,
          location: { lat: f.googlePlace.lat, lng: f.googlePlace.lng },
          googlePlaceId: f.googlePlace.placeId,
        }
      : { venueId: f.placeMode === "own" ? f.ownVenueId : (f.partnerVenue?.id ?? null) };
  const music = {
    musicMode: f.musicMode,
    suggestionsCloseAt: f.musicMode === "suggest" || f.musicMode === "both" ? zonedInputToIso(f.suggestionsCloseAt, tz) : null,
    suggestionsPerUser: f.suggestionsPerUser,
    votingRequiresTicket: !f.venueQr,
    votingOpens: f.votingOpens,
    votingOpensAt: f.votingOpens === "at_time" ? zonedInputToIso(f.votingOpensAt, tz) : null,
    managedBy: f.managedBy,
  };
  return {
    title: f.title.trim(),
    shortDescription: nullIfEmpty(f.shortDescription),
    description: nullIfEmpty(f.description),
    startsAt,
    endsAt,
    doorsOpenAt: f.doorsOpen ? timeNear(startsAt, f.doorsOpen, "before", tz) : null,
    lastEntryAt: f.lastEntry ? timeNear(startsAt, f.lastEntry, "after", tz) : null,
    ...place,
    heroImageUrl: f.heroImageUrl,
    galleryItems: f.gallery.map((g) => ({ url: g.url, mediaType: g.mediaType, caption: null })),
    tagIds: f.tagIds,
    minAge: f.minAge === "all" ? null : Number(f.minAge),
    dressCode: nullIfEmpty(f.dressCode),
    policies,
    currency: opts.currency,
    approvalMode: f.approvalMode,
    payAtVenueEnabled: f.payAtVenue,
    maxTicketsPerOrder: f.maxTicketsPerOrder,
    refundPolicy: f.refundKind === "inherit" ? null : { kind: f.refundKind, details: nullIfEmpty(f.refundDetails) },
    waitlistEnabled: f.waitlistEnabled,
    sharingEnabled: f.sharingEnabled,
    musicSettings: music,
    ...(opts.includeStaff ? { staff: f.staff } : {}),
    doorNotes: nullIfEmpty(f.doorNotes),
    visibility: f.visibility,
    notifyFollowers: opts.notifyFollowers,
    publish: opts.publish === "published",
    publishAt: opts.publish === "scheduled" ? zonedInputToIso(f.publishAt, tz) : null,
    ...(opts.isCreate && f.repeat !== "none" ? { recurrence: { freq: f.repeat, until: f.repeatEnd === "date" ? f.repeatUntil || null : null } } : {}),
    ticketTiers: f.tiers.map((t) => tierBody(t, opts.currency, tz, days)),
  };
}

export type EventBody = ReturnType<typeof eventBody>;

/* ------------------------------------------------------- series (272) */

/**
 * Keys of the 79 body that route 272 `fields` must not carry: the spec refuses
 * `startsAt`, `endsAt`, `publishAt`, `venueId`. The place, publishing and the
 * absolute door times are per date too (doors and last entry move with the start).
 */
export const SERIES_EXCLUDED_KEYS = [
  "startsAt", "endsAt", "publishAt", "venueId",
  "venueName", "addressLine1", "city", "location", "googlePlaceId",
  "publish", "notifyFollowers", "doorsOpenAt", "lastEntryAt",
] as const;

/**
 * Route 272 `fields` for "This and all future dates", derived from the 79 body.
 * Times of day go as `startTime` (HH:MM, local) + `durationMinutes`. Tiers are
 * matched by `seriesTierKey`; per-date values (ids, sales windows, valid days)
 * are left out. When an existing tier has no `seriesTierKey`, tiers are not sent
 * at all (`tiersIncluded: false`) so nothing gets duplicated or removed.
 */
export function seriesFields(body: EventBody, f: FormState): { fields: Record<string, unknown>; tiersIncluded: boolean } {
  const out: Record<string, unknown> = { ...body };
  for (const k of SERIES_EXCLUDED_KEYS) delete out[k];
  delete out.recurrence;
  delete out.ticketTiers;

  const time = /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2})/.exec(f.start)?.[1];
  if (time) out.startTime = time;
  if (body.startsAt && body.endsAt) {
    const minutes = Math.round((new Date(body.endsAt).getTime() - new Date(body.startsAt).getTime()) / 60000);
    if (minutes > 0) out.durationMinutes = minutes;
  }

  const music: Record<string, unknown> = { ...body.musicSettings };
  delete music.suggestionsCloseAt;
  delete music.votingOpensAt;
  if (music.votingOpens === "at_time") delete music.votingOpens;
  out.musicSettings = music;

  const tiersIncluded = f.tiers.every((t) => !t.id || t.seriesTierKey);
  if (tiersIncluded) {
    out.ticketTiers = body.ticketTiers.map((tier, i) => {
      const x: Record<string, unknown> = { ...tier, waves: tier.waves.map((w) => ({ name: w.name, priceCents: w.priceCents, capacity: w.capacity })) };
      for (const k of ["id", "salesStartAt", "salesEndAt", "validDays"]) delete x[k];
      const key = f.tiers[i]?.seriesTierKey;
      if (key) x.seriesTierKey = key;
      return x;
    });
  }
  return { fields: JSON.parse(JSON.stringify(out)) as Record<string, unknown>, tiersIncluded };
}
