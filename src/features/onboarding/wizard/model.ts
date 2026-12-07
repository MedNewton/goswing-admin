/**
 * Onboarding wizard state (design partner-onboarding). Stored as-is in the
 * draft (route 230 `data`) and in sessionStorage, so keep it plain JSON.
 */

export type PartnerKind = "venue" | "organizer";
export type Step = 1 | 2 | 3 | 4 | 5;

export const VENUE_TYPES = ["club", "bar", "rooftop", "concert_hall", "lounge", "restaurant", "other"] as const;
export type VenueTypeKey = (typeof VENUE_TYPES)[number];

export const ORGANIZER_TYPES = ["collective", "promoter", "artist", "student_union", "other"] as const;
export type OrganizerTypeKey = (typeof ORGANIZER_TYPES)[number];

/** "Good to know" chips. `id_required` is a venue flag, the others are amenities (N.9). */
export const AMENITIES = ["id_required", "cloakroom", "card_payment", "accessible", "smoking_area", "terrace", "vip_area", "food", "parking"] as const;
export type AmenityKey = (typeof AMENITIES)[number];

export const MIN_AGES = ["all", "18", "21"] as const;
export type MinAgeKey = (typeof MIN_AGES)[number];

export const DRESS_CODES = ["none", "smart_casual", "chic"] as const;
export type DressCodeKey = (typeof DRESS_CODES)[number];

/** 0 = Monday … 6 = Sunday (phase 4 § D.1). */
export const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export const COUNTRIES = ["FR", "MA", "BE", "CH", "LU", "MC", "ES", "IT", "PT", "DE", "NL", "GB"] as const;

export const MAX_GENRES = 5;
export const MAX_PHOTOS = 12;
export const MAX_RULES = 10;
export const MAX_PREFERRED_VENUES = 20;

export type DayHours = { on: boolean; opens: string; closes: string };
export type VenueRef = { id: string; name: string; city: string | null };

export type WizardState = {
  v: 1;
  step: Step;
  kind: PartnerKind;
  // Step 2 · about you
  displayName: string;
  occupation: string;
  phone: string;
  avatarUrl: string;
  language: "fr" | "en";
  // Step 3 · public page
  name: string;
  tagline: string;
  about: string;
  logoUrl: string;
  coverUrl: string;
  gallery: string[];
  musicTagIds: string[];
  email: string;
  publicPhone: string;
  website: string;
  instagram: string;
  tiktok: string;
  facebook: string;
  // Step 4a · venue
  venueType: VenueTypeKey | "";
  capacity: string;
  priceLevel: 1 | 2 | 3 | 4;
  placeLabel: string;
  googlePlaceId: string;
  address: string;
  city: string;
  postalCode: string;
  region: string;
  countryCode: string;
  lat: number | null;
  lng: number | null;
  hours: DayHours[];
  minAge: MinAgeKey;
  dressCode: DressCodeKey;
  amenities: AmenityKey[];
  houseRules: string[];
  // Step 4b · organizer
  organizerType: OrganizerTypeKey;
  homeCity: string;
  eventsPerMonth: string;
  preferredVenues: VenueRef[];
};

export function defaultState(language: "fr" | "en"): WizardState {
  return {
    v: 1,
    step: 1,
    kind: "venue",
    displayName: "",
    occupation: "",
    phone: "",
    avatarUrl: "",
    language,
    name: "",
    tagline: "",
    about: "",
    logoUrl: "",
    coverUrl: "",
    gallery: [],
    musicTagIds: [],
    email: "",
    publicPhone: "",
    website: "",
    instagram: "",
    tiktok: "",
    facebook: "",
    venueType: "",
    capacity: "",
    priceLevel: 2,
    placeLabel: "",
    googlePlaceId: "",
    address: "",
    city: "",
    postalCode: "",
    region: "",
    countryCode: "FR",
    lat: null,
    lng: null,
    hours: DAYS.map(() => ({ on: false, opens: "23:00", closes: "05:00" })),
    minAge: "18",
    dressCode: "none",
    amenities: [],
    houseRules: [""],
    organizerType: "collective",
    homeCity: "",
    eventsPerMonth: "",
    preferredVenues: [],
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d);
const str = (v: unknown, d: string, max = 2000) => (typeof v === "string" ? v.slice(0, max) : d);
const strs = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);

/** Merge an untrusted saved state (draft / sessionStorage) onto the defaults, field by field. */
export function restoreState(raw: unknown, base: WizardState): WizardState {
  if (!isObj(raw)) return base;
  const r = raw;
  const step = typeof r.step === "number" && r.step >= 1 && r.step <= 5 ? (Math.floor(r.step) as Step) : base.step;
  const hours = Array.isArray(r.hours) && r.hours.length === 7
    ? r.hours.map((h, i) => (isObj(h) ? { on: h.on === true, opens: str(h.opens, "23:00", 5), closes: str(h.closes, "05:00", 5) } : base.hours[i]!))
    : base.hours;
  const venues = Array.isArray(r.preferredVenues)
    ? r.preferredVenues.filter(isObj).filter((x) => typeof x.id === "string" && typeof x.name === "string").slice(0, MAX_PREFERRED_VENUES).map((x) => ({ id: x.id as string, name: x.name as string, city: typeof x.city === "string" ? x.city : null }))
    : [];
  const price = typeof r.priceLevel === "number" && [1, 2, 3, 4].includes(r.priceLevel) ? (r.priceLevel as 1 | 2 | 3 | 4) : base.priceLevel;
  const rules = strs(r.houseRules, MAX_RULES);
  return {
    v: 1,
    step,
    kind: oneOf(["venue", "organizer"] as const, r.kind, base.kind),
    displayName: str(r.displayName, base.displayName, 120),
    occupation: str(r.occupation, base.occupation, 100),
    phone: str(r.phone, base.phone, 40),
    avatarUrl: str(r.avatarUrl, base.avatarUrl, 1000),
    language: oneOf(["fr", "en"] as const, r.language, base.language),
    name: str(r.name, base.name, 100),
    tagline: str(r.tagline, base.tagline, 200),
    about: str(r.about, base.about, 2000),
    logoUrl: str(r.logoUrl, base.logoUrl, 1000),
    coverUrl: str(r.coverUrl, base.coverUrl, 1000),
    gallery: strs(r.gallery, MAX_PHOTOS),
    musicTagIds: strs(r.musicTagIds, MAX_GENRES),
    email: str(r.email, base.email, 200),
    publicPhone: str(r.publicPhone, base.publicPhone, 40),
    website: str(r.website, base.website, 300),
    instagram: str(r.instagram, base.instagram, 100),
    tiktok: str(r.tiktok, base.tiktok, 100),
    facebook: str(r.facebook, base.facebook, 100),
    venueType: typeof r.venueType === "string" && (VENUE_TYPES as readonly string[]).includes(r.venueType) ? (r.venueType as VenueTypeKey) : base.venueType,
    capacity: str(r.capacity, base.capacity, 6),
    priceLevel: price,
    placeLabel: str(r.placeLabel, base.placeLabel, 300),
    googlePlaceId: str(r.googlePlaceId, base.googlePlaceId, 300),
    address: str(r.address, base.address, 300),
    city: str(r.city, base.city, 120),
    postalCode: str(r.postalCode, base.postalCode, 20),
    region: str(r.region, base.region, 120),
    countryCode: str(r.countryCode, base.countryCode, 2),
    lat: typeof r.lat === "number" && Number.isFinite(r.lat) ? r.lat : null,
    lng: typeof r.lng === "number" && Number.isFinite(r.lng) ? r.lng : null,
    hours,
    minAge: oneOf(MIN_AGES, r.minAge, base.minAge),
    dressCode: oneOf(DRESS_CODES, r.dressCode, base.dressCode),
    amenities: strs(r.amenities, AMENITIES.length).filter((a): a is AmenityKey => (AMENITIES as readonly string[]).includes(a)),
    houseRules: rules.length > 0 ? rules : [""],
    organizerType: oneOf(ORGANIZER_TYPES, r.organizerType, base.organizerType),
    homeCity: str(r.homeCity, base.homeCity, 120),
    eventsPerMonth: str(r.eventsPerMonth, base.eventsPerMonth, 3),
    preferredVenues: venues,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isEmail = (v: string) => EMAIL_RE.test(v.trim());

export function isWebsite(v: string) {
  const s = v.trim();
  if (!s) return true;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.hostname.includes(".");
  } catch {
    return false;
  }
}

/** Field keys with an error, per step. */
export type FieldError = "displayName" | "name" | "email" | "website" | "venueType" | "address" | "city" | "homeCity" | "capacity" | "eventsPerMonth";

export function validateStep(s: WizardState, step: Step): FieldError[] {
  const errs: FieldError[] = [];
  if (step === 2 && !s.displayName.trim()) errs.push("displayName");
  if (step === 3) {
    if (!s.name.trim()) errs.push("name");
    if (!isEmail(s.email)) errs.push("email");
    if (!isWebsite(s.website)) errs.push("website");
  }
  if (step === 4 && s.kind === "venue") {
    if (!s.venueType) errs.push("venueType");
    if (!s.address.trim()) errs.push("address");
    if (!s.city.trim()) errs.push("city");
    if (s.capacity && !/^\d{1,6}$/.test(s.capacity.trim())) errs.push("capacity");
  }
  if (step === 4 && s.kind === "organizer") {
    if (!s.homeCity.trim()) errs.push("homeCity");
    if (s.eventsPerMonth && !/^\d{1,3}$/.test(s.eventsPerMonth.trim())) errs.push("eventsPerMonth");
  }
  return errs;
}

/** First step (1..4) that is not valid, or null when steps 1–4 are complete. */
export function firstInvalidStep(s: WizardState): Step | null {
  for (const step of [2, 3, 4] as const) if (validateStep(s, step).length > 0) return step;
  return null;
}
