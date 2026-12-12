"use client";

import { Check } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Select } from "@/ui/Field";
import { Toggle } from "@/ui/Toggle";
import { cn } from "@/ui/cn";
import type { Permission } from "@/workspace/context";
import { PERM_KEY } from "./labels";
import { PERMISSIONS, type EventAccess, type PickableEvent } from "./types";

const TEXT_KEY: Record<Permission, "invEntryText" | "invMusicText" | "invSocialText"> = { entry: "invEntryText", music: "invMusicText", social: "invSocialText" };

/**
 * Entry / Music / Social checkboxes (design invite modal). `single` = the legacy
 * one-permission model: picking one replaces the other, Social is unavailable.
 */
export function PermissionChecks({ value, onChange, partnerName, single, disabled }: { value: Permission[]; onChange: (v: Permission[]) => void; partnerName: string; single?: boolean; disabled?: boolean }) {
  const t = useT("wsTeam");
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-none p-0">
      <legend className="mb-2 p-0 text-[13px] font-extrabold text-ink">{t("permissionsLabel")}</legend>
      {PERMISSIONS.map((p) => {
        const on = value.includes(p);
        const off = (disabled ?? false) || ((single ?? false) && p === "social");
        return (
          <button
            key={p}
            type="button"
            role="checkbox"
            aria-checked={on}
            disabled={off}
            onClick={() => onChange(single ? [p] : on ? value.filter((x) => x !== p) : [...value, p])}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-panel border-[1.5px] px-3.5 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45",
              on ? "border-brand bg-brand-soft" : "border-line-soft bg-surface hover:border-line-strong",
            )}
          >
            <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-lg border-2", on ? "border-brand bg-brand text-white" : "border-line-strong bg-surface")}>
              {on ? <Check size={14} strokeWidth={3.2} /> : null}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-extrabold text-ink">{t(PERM_KEY[p])}</span>
              <span className="text-[13px] text-muted">{t(TEXT_KEY[p], { name: partnerName })}</span>
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}

/** "Admin of this workspace" switch card. */
export function AdminSwitch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useT("wsTeam");
  return (
    <div className="rounded-panel border-[1.5px] border-line-soft px-4 py-3.5">
      <Toggle checked={checked} onChange={onChange} disabled={disabled} label={t("adminToggle")} description={t("adminToggleText")} />
    </div>
  );
}

/** Events select + picker for "Only events I pick…". */
export function EventAccessField({ value, onChange, events }: { value: EventAccess; onChange: (v: EventAccess) => void; events: PickableEvent[] }) {
  const t = useT("wsTeam");
  const locale = useLocale();
  const picked = value === "all" ? [] : value;
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Select label={t("eventsLabel")} value={value === "all" ? "all" : "pick"} onChange={(e) => onChange(e.target.value === "all" ? "all" : picked)}>
        <option value="all">{t("eventsAllOption")}</option>
        <option value="pick">{t("eventsPickOption")}</option>
      </Select>
      {value !== "all" ? (
        events.length === 0 ? (
          <p className="m-0 rounded-tile bg-bg px-4 py-3 text-[13px] text-muted">{t("noEvents")}</p>
        ) : (
          <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-none p-0">
            <legend className="mb-1.5 p-0 text-xs font-bold text-muted">{t("eventsPickLegend")}</legend>
            <div className="flex max-h-60 flex-col gap-1 overflow-y-auto rounded-tile bg-bg p-2">
              {events.map((e) => {
                const on = picked.includes(e.id);
                return (
                  <label key={e.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-field px-2.5 hover:bg-surface">
                    <input type="checkbox" checked={on} onChange={() => onChange(on ? picked.filter((x) => x !== e.id) : [...picked, e.id])} className="size-5 shrink-0 accent-brand" />
                    <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink">{e.title}</span>
                    {e.startsAt ? <span className="shrink-0 text-xs text-muted">{formatDate(e.startsAt, "dayShort", locale)}</span> : null}
                  </label>
                );
              })}
            </div>
            <p className="m-0 text-xs text-muted">{t("eventsPickHint")}</p>
          </fieldset>
        )
      ) : null}
    </div>
  );
}
