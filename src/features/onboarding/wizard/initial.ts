import "server-only";

import type { Locale } from "@/i18n/define";
import type { RawOnboarding } from "./data";
import { COUNTRIES, VENUE_TYPES, defaultState, restoreState, type VenueTypeKey, type WizardState } from "./model";

/** Older servers create a stub organizer named "Organizer ab12cd" at provisioning: never prefill it. */
const isStubName = (n: string | null | undefined) => !n || /^Organi[sz]er [A-Za-z0-9]{6}$/.test(n.trim());

const s = (v: string | null | undefined) => (typeof v === "string" ? v : "");

/**
 * The wizard's starting point: the saved draft (route 64 `draft.data`) when
 * there is one, else a prefill from the user's profile and, on older servers,
 * the organizer/venue already attached to the account.
 */
export function initialWizardState({ raw, isNew, locale, loginEmail, clerkName, kind }: { raw: RawOnboarding | null; isNew: boolean; locale: Locale; loginEmail: string; clerkName: string; kind?: "venue" | "organizer" }): WizardState {
  const base = defaultState(raw?.personal?.language === "en" || raw?.personal?.language === "fr" ? raw.personal.language : locale);
  if (kind) base.kind = kind;
  if (raw?.draft?.data) return restoreState(raw.draft.data, base);

  const p = raw?.personal;
  const st: WizardState = {
    ...base,
    displayName: s(p?.displayName) || clerkName,
    occupation: s(p?.occupation),
    phone: s(p?.phone),
    avatarUrl: s(p?.avatarUrl),
    email: isNew ? "" : loginEmail,
  };
  if (isNew) return st;

  const o = raw?.organizer;
  if (o && !isStubName(o.name)) {
    Object.assign(st, {
      name: o.name,
      tagline: s(o.tagline),
      about: s(o.about),
      email: s(o.email) || loginEmail,
      publicPhone: s(o.phone),
      website: s(o.websiteUrl),
      instagram: s(o.instagramHandle),
      tiktok: s(o.tiktokHandle),
      facebook: s(o.facebookHandle),
      logoUrl: s(o.logoUrl),
      coverUrl: s(o.coverImageUrl),
      homeCity: s(o.city),
    } satisfies Partial<WizardState>);
  }
  const v = raw?.venue;
  if (v && !isStubName(v.name)) {
    const country = s(v.countryCode).toUpperCase();
    Object.assign(st, {
      kind: "venue",
      name: st.name || v.name,
      venueType: (VENUE_TYPES as readonly string[]).includes(s(v.venueType)) ? (v.venueType as VenueTypeKey) : "",
      about: st.about || s(v.description),
      address: s(v.addressLine1),
      city: s(v.city),
      postalCode: s(v.postalCode),
      region: s(v.region),
      countryCode: (COUNTRIES as readonly string[]).includes(country) ? country : st.countryCode,
      capacity: typeof v.capacity === "number" ? String(v.capacity) : "",
      lat: typeof v.lat === "number" ? v.lat : null,
      lng: typeof v.lng === "number" ? v.lng : null,
    } satisfies Partial<WizardState>);
  }
  return st;
}
