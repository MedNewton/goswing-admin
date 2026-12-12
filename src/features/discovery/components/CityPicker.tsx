"use client";

import { ChevronDown } from "lucide-react";
import { Menu } from "@/ui";

/** The underlined city in "Happening in Paris": a menu of city links (route 126). */
export function CityPicker({ city, cities, hrefFor, label }: { city: string; cities: { city: string; count: number | null }[]; hrefFor: Record<string, string>; label: string }) {
  return (
    <Menu
      label={label}
      align="start"
      width={240}
      items={cities.map((c) => ({ label: c.city, href: hrefFor[c.city] ?? "/", hint: c.count ? String(c.count) : undefined }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${label}: ${city}`}
          className="inline-flex max-w-full items-center gap-1 border-none bg-transparent p-0 font-[inherit] text-[length:inherit] font-extrabold tracking-[inherit] text-brand underline decoration-4 underline-offset-8"
        >
          <span className="truncate">{city}</span>
          <ChevronDown aria-hidden className="size-[0.6em] shrink-0" strokeWidth={3} />
        </button>
      )}
    />
  );
}
