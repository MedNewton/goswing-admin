"use client";

import { AlertTriangle, ChevronDown, ChevronUp, Copy, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatMoney } from "@/i18n/format";
import { Button, Chip, Field, Input, Segmented, Select, Textarea, Toggle, cn } from "@/ui";
import { KIND_KEY } from "../labels";
import {
  DRINK_KINDS,
  KIND,
  UNTIL_OPTIONS,
  ZONES,
  duoAllowed,
  groupAllowed,
  inputToCents,
  newKey,
  newTier,
  optionPrice,
  sharedDrink,
  tierErrors,
  type FormState,
  type Mode,
  type TierDraft,
} from "../formModel";
import { dateOnly } from "../time";
import type { TierKind } from "../types";
import { GroupLabel, Panel, Stepper } from "./bits";

const DESC_KEY = {
  guest: "dGuest",
  timed: "dTimed",
  ga: "dGa",
  drink: "dDrink",
  table: "dTable",
  early: "dEarly",
  waves: "dWaves",
  day: "dDay",
  multi: "dMulti",
  vippass: "dVippass",
  custom: "dCustom",
} as const satisfies Record<TierKind, string>;

const TONE: Record<TierKind, string> = {
  guest: "bg-success-soft text-success",
  timed: "bg-[#E8F1FF] text-[#1D4ED8]",
  ga: "bg-brand-soft text-brand-ink",
  drink: "bg-[#FDEFE3] text-[#B54708]",
  table: "bg-[#FDE7EF] text-[#A3124A]",
  early: "bg-[#FFF6D6] text-[#8A6100]",
  waves: "bg-[#E8F1FF] text-[#1D4ED8]",
  day: "bg-brand-soft text-brand-ink",
  multi: "bg-success-soft text-success",
  vippass: "bg-[#FDE7EF] text-[#A3124A]",
  custom: "bg-surface-2 text-ink-2",
};

const ICON: Record<TierKind, string> = { guest: "✓", timed: "◷", ga: "▣", drink: "◈", table: "♛", early: "☀", waves: "≋", day: "①", multi: "⧉", vippass: "★", custom: "✎" };

const DRINK_KEY = { softs: "dkSofts", beers: "dkBeers", cocktails: "dkCocktails", wine: "dkWine" } as const;
const ZONE_KEY = { vip_area: "zVip", backstage: "zBackstage", fast_lane: "zFastLane", front_stage: "zFrontStage", private_bar: "zPrivateBar" } as const;

type Props = {
  f: FormState;
  set: (patch: Partial<FormState>) => void;
  kinds: TierKind[];
  currency: string;
  days: string[];
  isEdit: boolean;
  showErrors: boolean;
};

export function TicketBuilder({ f, set, kinds, currency, days, isEdit, showErrors }: Props) {
  const tf = useT("wsEventForm");
  const [open, setOpen] = useState<string | null>(null);
  const [picker, setPicker] = useState(f.tiers.length === 0 && !isEdit);
  const setTiers = (tiers: TierDraft[]) => set({ tiers });
  const upd = (key: string, patch: Partial<TierDraft>) => setTiers(f.tiers.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  const add = (kind: TierKind) => {
    const t = newTier(kind, tf(KIND_KEY[kind]), days);
    if (kind === "waves") t.waves = t.waves.map((w, i) => ({ ...w, name: tf("wvPhase", { n: i + 1 }) }));
    setTiers([...f.tiers, t]);
    setOpen(t.key);
    setPicker(false);
  };
  const duplicate = (t: TierDraft) => {
    const copy: TierDraft = { ...t, key: newKey(), id: null, seriesTierKey: null, soldCount: 0, name: tf("tCopyName", { name: t.name }), waves: t.waves.map((w) => ({ ...w, id: null, soldCount: 0, status: null })) };
    const i = f.tiers.findIndex((x) => x.key === t.key);
    const next = f.tiers.slice();
    next.splice(i + 1, 0, copy);
    setTiers(next);
    setOpen(copy.key);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= f.tiers.length) return;
    const next = f.tiers.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    setTiers(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted">{kinds.includes("guest") ? tf("ticketsIntroVenue") : tf("ticketsIntroOrganizer")}</p>
      {f.tiers.length === 0 && !picker ? <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm font-semibold text-muted">{tf("noTickets")}</p> : null}
      {f.tiers.map((t, i) => (
        <TierCard
          key={t.key}
          t={t}
          index={i}
          count={f.tiers.length}
          open={open === t.key}
          onToggle={() => setOpen(open === t.key ? null : t.key)}
          upd={(p) => upd(t.key, p)}
          onDuplicate={() => duplicate(t)}
          onDelete={() => setTiers(f.tiers.filter((x) => x.key !== t.key))}
          onMove={(d) => move(i, d)}
          currency={currency}
          days={days}
          isEdit={isEdit}
          showErrors={showErrors}
        />
      ))}
      {picker ? (
        <div className="flex flex-col gap-3 rounded-panel border-[1.5px] border-dashed border-line-strong p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-brand-ink">{tf("pickerTitle")}</span>
            {f.tiers.length ? (
              <button type="button" aria-label={tf("closePicker")} onClick={() => setPicker(false)} className="inline-flex size-8 items-center justify-center rounded-full border-none bg-bg text-ink">
                <X size={14} aria-hidden />
              </button>
            ) : null}
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {kinds.map((k) => (
              <button key={k} type="button" onClick={() => add(k)} className="flex min-w-0 items-start gap-3 rounded-tile border-[1.5px] border-line bg-surface p-3 text-left hover:border-brand">
                <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-tile text-lg font-extrabold", TONE[k])}>
                  {ICON[k]}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-extrabold text-ink">{tf(KIND_KEY[k])}</span>
                  <span className="text-xs leading-snug text-muted">{tf(DESC_KEY[k])}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="m-0 text-xs text-muted">{tf("pickerHint")}</p>
        </div>
      ) : (
        <Button variant="soft" icon={<Plus size={16} aria-hidden />} onClick={() => setPicker(true)} className="self-start">
          {tf("addTicket")}
        </Button>
      )}
    </div>
  );
}

function TierCard({
  t,
  index,
  count,
  open,
  onToggle,
  upd,
  onDuplicate,
  onDelete,
  onMove,
  currency,
  days,
  isEdit,
  showErrors,
}: {
  t: TierDraft;
  index: number;
  count: number;
  open: boolean;
  onToggle: () => void;
  upd: (p: Partial<TierDraft>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (d: -1 | 1) => void;
  currency: string;
  days: string[];
  isEdit: boolean;
  showErrors: boolean;
}) {
  const tf = useT("wsEventForm");
  const locale = useLocale();
  const k = KIND[t.kind];
  const errs = tierErrors(t);
  const money = (c: number) => (Number.isNaN(c) ? "—" : formatMoney(c, currency, locale));
  const price = t.kind === "waves" ? inputToCents(t.waves[0]?.price ?? "") : inputToCents(t.price);
  const shownPrice = !k.paid ? tf("free") : t.kind === "waves" ? tf("fromPrice", { price: money(price) }) : money(price);
  const door = inputToCents(t.door);
  const qty = t.kind === "waves" ? t.waves.reduce((s, w) => s + (parseInt(w.qty, 10) || 0), 0) : parseInt(t.qty, 10);
  const unlimited = t.kind !== "waves" && t.qty.trim() === "";
  const qtyLine = unlimited
    ? isEdit ? tf("tSoldUnlimited", { sold: t.soldCount }) : tf("tUnlimited")
    : isEdit ? tf("tSoldOf", { sold: t.soldCount, qty: Number.isNaN(qty) ? "—" : qty }) : tf("tAvailable", { qty: Number.isNaN(qty) ? "—" : qty });
  const sold = t.soldCount > 0;
  const dayLabel = (d: string) => formatDate(dateOnly(d).toISOString(), "dayShort", locale, "UTC");
  const included = includedText(t, tf, dayLabel);

  return (
    <div className={cn("flex flex-col gap-4 rounded-panel bg-surface p-4", open ? "border-2 border-brand" : "border-[1.5px] border-line-soft")}>
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-tile text-xl font-extrabold", TONE[t.kind])}>
          {ICON[t.kind]}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-extrabold text-ink">{t.name || tf(KIND_KEY[t.kind])}</span>
          <span className="truncate text-xs font-bold text-muted">
            {tf(KIND_KEY[t.kind])} · {shownPrice}
            {k.door && !Number.isNaN(door) ? ` · ${tf("tDoorShort", { price: money(door) })}` : ""} · {qtyLine}
          </span>
        </div>
        {errs.length && !open ? (
          <span className="inline-flex h-7 items-center gap-1 rounded-full bg-danger-soft px-2.5 text-xs font-extrabold text-danger">
            <AlertTriangle size={12} aria-hidden />
            {tf("tFix")}
          </span>
        ) : null}
        <div className="flex items-center gap-1">
          <button type="button" aria-label={tf("tMoveUp")} disabled={index === 0} onClick={() => onMove(-1)} className="inline-flex size-9 items-center justify-center rounded-full border-none bg-bg text-ink disabled:opacity-35">
            <ChevronUp size={16} aria-hidden />
          </button>
          <button type="button" aria-label={tf("tMoveDown")} disabled={index === count - 1} onClick={() => onMove(1)} className="inline-flex size-9 items-center justify-center rounded-full border-none bg-bg text-ink disabled:opacity-35">
            <ChevronDown size={16} aria-hidden />
          </button>
          <button type="button" aria-label={tf("tDuplicate")} title={tf("tDuplicate")} onClick={onDuplicate} className="inline-flex size-9 items-center justify-center rounded-full border-none bg-bg text-ink">
            <Copy size={15} aria-hidden />
          </button>
          <button
            type="button"
            aria-label={tf("tDelete")}
            title={sold ? tf("tCantDelete") : tf("tDelete")}
            disabled={sold}
            onClick={onDelete}
            className="inline-flex size-9 items-center justify-center rounded-full border-none bg-danger-soft text-danger disabled:bg-surface-2 disabled:text-subtle"
          >
            <Trash2 size={15} aria-hidden />
          </button>
          <Button size="sm" variant={open ? "primary" : "secondary"} onClick={onToggle} aria-expanded={open}>
            {open ? tf("tDone") : tf("tEdit")}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="flex flex-col gap-4">
          {sold ? <p className="m-0 rounded-tile bg-warning-soft px-3.5 py-2.5 text-[13px] font-semibold text-warning">{tf("tSoldNote", { count: t.soldCount })}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label={tf("tName")} value={t.name} maxLength={60} onChange={(e) => upd({ name: e.target.value })} fieldClassName="sm:col-span-2" />
            {k.paid && t.kind !== "waves" ? (
              <Input label={tf("tPrice")} inputMode="decimal" value={t.price} trailing={currency === "EUR" ? "€" : currency} onChange={(e) => upd({ price: e.target.value })} error={showErrors && errs.some((x) => x.key === "errPrice") ? tf("errPrice") : undefined} />
            ) : null}
            {t.kind !== "waves" ? (
              <Input
                label={k.door ? tf("tDoor") : tf("tDoorOptional")}
                inputMode="decimal"
                placeholder={k.door ? tf("tDoorPh") : tf("tDoorPhOptional")}
                value={t.door}
                trailing={currency === "EUR" ? "€" : currency}
                onChange={(e) => upd({ door: e.target.value })}
              />
            ) : null}
            {t.kind !== "waves" ? (
              <Input label={tf("tQty")} inputMode="numeric" placeholder={tf("tUnlimited")} value={t.qty} onChange={(e) => upd({ qty: e.target.value.replace(/[^0-9]/g, "") })} hint={sold ? tf("tQtyMin", { count: t.soldCount }) : tf("tQtyEmpty")} />
            ) : null}
          </div>
          {t.kind !== "waves" ? <p className="m-0 text-xs text-muted">{k.paid ? tf("tPriceHelpPaid") : tf("tPriceHelpFree")}</p> : null}

          <KindBlock t={t} upd={upd} days={days} dayLabel={dayLabel} currency={currency} />

          {k.paid ? <Options t={t} upd={upd} money={money} /> : <p className="m-0 text-xs text-muted">{tf("guestNoOptions")}</p>}

          <div className="rounded-tile bg-bg px-3.5 py-3">
            <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted">{tf("included")}</div>
            <div className="mt-0.5 text-sm font-bold text-ink">{included}</div>
          </div>

          {errs.length ? (
            <ul role="alert" className="m-0 flex list-none flex-col gap-1 rounded-tile bg-danger-soft p-3 text-[13px] font-bold text-danger">
              {errs.map((e, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <AlertTriangle size={14} aria-hidden className="mt-0.5 shrink-0" />
                  {tf(e.key, e.vars)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type TF = ReturnType<typeof useT<"wsEventForm">>;

function includedText(t: TierDraft, tf: TF, dayLabel: (d: string) => string) {
  const parts: string[] = [];
  if (t.kind === "guest") parts.push(t.validUntil ? tf("incFreeBefore", { time: t.validUntil }) : tf("incFree"));
  if (t.kind === "timed") parts.push(tf("incBefore", { time: t.validUntil || "…" }));
  if (t.kind === "ga" || t.kind === "custom") parts.push(t.kind === "custom" ? t.description.trim() || tf("incCustomEmpty") : tf("incEntry"));
  if (t.kind === "drink") {
    if (t.drinksType === "glass") parts.push(tf("incDrinks", { count: t.drinksCount }));
    else parts.push(tf("incShared", { what: t.drinksDescription.trim() || tf(t.drinksType === "bucket" ? "drBucket" : "drBottleShort"), count: t.admits }));
  }
  if (t.kind === "table") parts.push(tf("incTable", { count: t.admits, pkg: t.description.trim() || "…" }));
  if (t.kind === "early") parts.push(tf("incEarly"));
  if (t.kind === "waves") parts.push(tf("incWaves"));
  if (t.kind === "day" || t.kind === "multi") parts.push(tf("incDays", { days: t.validDays.map(dayLabel).join(", ") || "…" }));
  if (t.kind === "vippass") parts.push(tf("incVip", { zones: t.zones.map((z) => tf(ZONE_KEY[z as keyof typeof ZONE_KEY] ?? "zVip")).join(", ") || "…" }) + (t.perks.trim() ? ` · ${t.perks.trim()}` : ""));
  if (KIND[t.kind].paid && t.fastTrack) parts.push(tf("ftShort"));
  return parts.join(" · ");
}

function KindBlock({ t, upd, days, dayLabel, currency }: { t: TierDraft; upd: (p: Partial<TierDraft>) => void; days: string[]; dayLabel: (d: string) => string; currency: string }) {
  const tf = useT("wsEventForm");
  const unit = currency === "EUR" ? "€" : currency;
  if (t.kind === "guest" || t.kind === "timed") {
    return (
      <Panel>
        <Select
          label={t.kind === "guest" ? tf("gUntil") : tf("tmUntil")}
          hint={t.kind === "guest" ? tf("gUntilHint") : tf("tmHint", { time: t.validUntil || "…" })}
          value={t.validUntil}
          onChange={(e) => upd({ validUntil: e.target.value })}
        >
          {t.kind === "guest" ? <option value="">{tf("gNoLimit")}</option> : null}
          {[...new Set([...UNTIL_OPTIONS, ...(t.validUntil ? [t.validUntil] : [])])].sort((a, b) => (a < "12:00" ? `1${a}` : `0${a}`).localeCompare(b < "12:00" ? `1${b}` : `0${b}`)).map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
      </Panel>
    );
  }
  if (t.kind === "drink") {
    const shared = sharedDrink(t);
    return (
      <Panel>
        <Segmented
          label={tf("drType")}
          value={t.drinksType}
          onChange={(v) => upd({ drinksType: v, qrMode: v === "glass" ? "per_guest" : t.qrMode })}
          options={[
            { value: "glass", label: tf("drGlass") },
            { value: "bucket", label: tf("drBucket") },
            { value: "bottle", label: tf("drBottleShort") },
          ]}
          className="self-start"
        />
        {!shared ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <GroupLabel>{tf("drCount")}</GroupLabel>
              <Stepper label={tf("drCount")} value={t.drinksCount} min={1} max={10} onChange={(v) => upd({ drinksCount: v })} />
            </div>
            <div className="flex flex-wrap gap-2">
              {DRINK_KINDS.map((d) => (
                <Chip key={d} variant="soft" on={t.drinksKinds.includes(d)} onClick={() => upd({ drinksKinds: t.drinksKinds.includes(d) ? t.drinksKinds.filter((x) => x !== d) : [...t.drinksKinds, d] })}>
                  {tf(DRINK_KEY[d])}
                </Chip>
              ))}
            </div>
          </>
        ) : (
          <>
            <Input
              label={t.drinksType === "bucket" ? tf("drBucketDesc") : tf("drBottleDesc")}
              placeholder={t.drinksType === "bucket" ? tf("drBucketPh") : tf("drBottlePh")}
              value={t.drinksDescription}
              maxLength={80}
              onChange={(e) => upd({ drinksDescription: e.target.value })}
            />
            {t.drinksType === "bottle" ? <p className="m-0 text-xs text-muted">{tf("drBottleHint")}</p> : null}
            <Admits t={t} upd={upd} />
          </>
        )}
      </Panel>
    );
  }
  if (t.kind === "table") {
    return (
      <Panel>
        <Admits t={t} upd={upd} />
        <Input label={tf("tbPackage")} placeholder={tf("tbPackagePh")} value={t.description} maxLength={120} onChange={(e) => upd({ description: e.target.value })} />
      </Panel>
    );
  }
  if (t.kind === "early") {
    return (
      <Panel>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input type="datetime-local" label={tf("eaEnd")} value={t.earlyEnd} onChange={(e) => upd({ earlyEnd: e.target.value })} />
          <Input label={tf("eaQty")} inputMode="numeric" value={t.earlyQty} onChange={(e) => upd({ earlyQty: e.target.value.replace(/[^0-9]/g, "") })} />
        </div>
        <p className="m-0 text-xs text-muted">{tf("eaHint")}</p>
      </Panel>
    );
  }
  if (t.kind === "waves") {
    const setWave = (i: number, p: Partial<TierDraft["waves"][number]>) => upd({ waves: t.waves.map((w, j) => (j === i ? { ...w, ...p } : w)) });
    return (
      <Panel>
        <GroupLabel hint={tf("wvHint")}>{tf("wvTitle")}</GroupLabel>
        <div className="flex flex-col gap-2">
          {t.waves.map((w, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-2">
              <Input aria-label={tf("wvName")} value={w.name} maxLength={40} onChange={(e) => setWave(i, { name: e.target.value })} />
              <Input aria-label={tf("wvPrice")} inputMode="decimal" placeholder={tf("wvPrice")} trailing={unit} value={w.price} onChange={(e) => setWave(i, { price: e.target.value })} />
              <Input aria-label={tf("wvQty")} inputMode="numeric" placeholder={tf("wvQty")} value={w.qty} onChange={(e) => setWave(i, { qty: e.target.value.replace(/[^0-9]/g, "") })} />
              <button
                type="button"
                aria-label={tf("wvRemove", { name: w.name })}
                disabled={w.soldCount > 0 || t.waves.length <= 2}
                onClick={() => upd({ waves: t.waves.filter((_, j) => j !== i) })}
                className="inline-flex size-9 items-center justify-center rounded-full border-none bg-surface text-ink disabled:opacity-35"
              >
                <X size={14} aria-hidden />
              </button>
              {w.status ? <span className="col-span-4 -mt-1 text-xs font-bold text-muted">{tf(w.status === "sold_out" ? "wvSoldOut" : w.status === "on_sale" ? "wvOnSale" : "wvUpcoming")}{w.soldCount ? ` · ${tf("tSoldOf", { sold: w.soldCount, qty: w.qty || "—" })}` : ""}</span> : null}
            </div>
          ))}
        </div>
        <Button variant="secondary" size="sm" icon={<Plus size={14} aria-hidden />} className="self-start" disabled={t.waves.length >= 6} onClick={() => upd({ waves: [...t.waves, { id: null, name: tf("wvPhase", { n: t.waves.length + 1 }), price: "", qty: "", soldCount: 0, status: null }] })}>
          {tf("wvAdd")}
        </Button>
      </Panel>
    );
  }
  if (t.kind === "day" || t.kind === "multi") {
    const multi = t.kind === "multi";
    return (
      <Panel>
        <GroupLabel hint={multi ? tf("multiHint") : undefined}>{multi ? tf("multiPick") : tf("dayPick")}</GroupLabel>
        {days.length ? (
          <div className="flex flex-wrap gap-2">
            {days.map((d) => {
              const on = t.validDays.includes(d);
              return (
                <Chip key={d} variant="soft" on={on} onClick={() => upd({ validDays: multi ? (on ? t.validDays.filter((x) => x !== d) : [...t.validDays, d].sort()) : [d] })}>
                  {dayLabel(d)}
                </Chip>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-sm text-muted">{tf("dayNoDates")}</p>
        )}
      </Panel>
    );
  }
  if (t.kind === "vippass") {
    return (
      <Panel>
        <GroupLabel>{tf("vipZones")}</GroupLabel>
        <div className="flex flex-wrap gap-2">
          {ZONES.map((z) => (
            <Chip key={z} variant="soft" on={t.zones.includes(z)} onClick={() => upd({ zones: t.zones.includes(z) ? t.zones.filter((x) => x !== z) : [...t.zones, z] })}>
              {tf(ZONE_KEY[z])}
            </Chip>
          ))}
        </div>
        <Input label={tf("vipPerks")} placeholder={tf("vipPerksPh")} value={t.perks} maxLength={120} onChange={(e) => upd({ perks: e.target.value })} />
      </Panel>
    );
  }
  if (t.kind === "custom") {
    return (
      <Panel>
        <Textarea label={tf("cuDesc")} placeholder={tf("cuDescPh")} value={t.description} maxLength={300} counter onChange={(e) => upd({ description: e.target.value })} />
      </Panel>
    );
  }
  return null;
}

function Admits({ t, upd }: { t: TierDraft; upd: (p: Partial<TierDraft>) => void }) {
  const tf = useT("wsEventForm");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GroupLabel>{tf("admits")}</GroupLabel>
        <Stepper label={tf("admits")} value={t.admits} min={2} max={20} onChange={(v) => upd({ admits: v })} />
      </div>
      <Field label={tf("qrLabel")}>
        <Segmented
          label={tf("qrLabel")}
          value={t.qrMode}
          onChange={(v) => upd({ qrMode: v })}
          options={[
            { value: "group", label: tf("qrGroup") },
            { value: "per_guest", label: tf("qrPerGuest") },
          ]}
          className="self-start"
        />
      </Field>
    </>
  );
}

function ModeValue({ mode, value, onMode, onValue, fixedLabel, calc, label }: { mode: Mode; value: string; onMode: (m: Mode) => void; onValue: (v: string) => void; fixedLabel: string; calc: string; label: string }) {
  const tf = useT("wsEventForm");
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={label}
        size="sm"
        value={mode}
        onChange={onMode}
        options={[
          { value: "fixed", label: tf("modeFixed") },
          { value: "pct", label: tf("modePct") },
        ]}
        className="self-start"
      />
      <div className="grid grid-cols-2 items-end gap-3">
        <Input label={mode === "fixed" ? fixedLabel : tf("modePct")} inputMode="decimal" value={value} trailing={mode === "pct" ? "%" : undefined} onChange={(e) => onValue(e.target.value)} />
        <span className="flex h-12 items-center rounded-input bg-surface px-3.5 text-sm font-extrabold text-success tabular">= {calc}</span>
      </div>
    </div>
  );
}

function Options({ t, upd, money }: { t: TierDraft; upd: (p: Partial<TierDraft>) => void; money: (c: number) => string }) {
  const tf = useT("wsEventForm");
  return (
    <div className="flex flex-col gap-3">
      <GroupLabel>{tf("optTitle")}</GroupLabel>
      <Panel>
        <Toggle checked={t.studentOn} onChange={(v) => upd({ studentOn: v })} label={tf("stTitle")} description={tf("stDesc")} />
        {t.studentOn ? (
          <ModeValue label={tf("stTitle")} mode={t.studentMode} value={t.studentValue} onMode={(m) => upd({ studentMode: m })} onValue={(v) => upd({ studentValue: v })} fixedLabel={tf("stValFixed")} calc={money(optionPrice(t, "student"))} />
        ) : null}
      </Panel>
      <Panel>
        <Toggle checked={t.fastTrack} onChange={(v) => upd({ fastTrack: v })} label={tf("ftTitle")} description={tf("ftDesc")} />
      </Panel>
      {groupAllowed(t) ? (
        <Panel>
          <Toggle checked={t.groupOn} onChange={(v) => upd({ groupOn: v })} label={tf("grTitle")} description={tf("grDesc")} />
          {t.groupOn ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <GroupLabel>{tf("grSize")}</GroupLabel>
                <Stepper label={tf("grSize")} value={t.groupSize} min={3} max={20} onChange={(v) => upd({ groupSize: v })} suffix={tf("grPeople")} />
              </div>
              <ModeValue label={tf("grTitle")} mode={t.groupMode} value={t.groupValue} onMode={(m) => upd({ groupMode: m })} onValue={(v) => upd({ groupValue: v })} fixedLabel={tf("grValFixed")} calc={money(optionPrice(t, "group"))} />
            </>
          ) : null}
        </Panel>
      ) : null}
      {duoAllowed(t) ? (
        <Panel>
          <Toggle checked={t.duoOn} onChange={(v) => upd({ duoOn: v })} label={tf("duoTitle")} description={tf("duoDesc")} />
          {t.duoOn ? (
            <ModeValue label={tf("duoTitle")} mode={t.duoMode} value={t.duoValue} onMode={(m) => upd({ duoMode: m })} onValue={(v) => upd({ duoValue: v })} fixedLabel={tf("duoValFixed")} calc={money(optionPrice(t, "duo"))} />
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}
