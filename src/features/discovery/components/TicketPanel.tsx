"use client";

import { Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatMoney } from "@/i18n/format";
import { Button, Checkbox, cn } from "@/ui";
import { LEGAL, eventDeepLink } from "../config";
import type { TicketTier } from "../types";
import { AppHandoffDialog } from "./AppHandoff";
import { QrCode } from "./QrCode";
import { rich } from "./Rich";

const HARD_MAX = 10;

function tierState(t: TicketTier) {
  if (!t.isOnSale) return "off" as const;
  if (t.seatsAvailable !== null && t.seatsAvailable <= 0) return "soldOut" as const;
  return "ok" as const;
}

/**
 * Ticket picker of the event page (§ C.3). Selection only: the Book button
 * hands off to the app (payments in the app, test mode → no fees or Stripe
 * line shown here).
 */
export function TicketPanel({
  tiers,
  eventKey,
  eventTitle,
  whenText,
  maxTicketsPerOrder,
}: {
  tiers: TicketTier[];
  /** Slug or id used in the deep link. */
  eventKey: string;
  eventTitle: string;
  whenText: string;
  maxTicketsPerOrder: number | null;
}) {
  const t = useT("eventPage");
  const locale = useLocale();
  const firstOk = tiers.find((x) => tierState(x) === "ok") ?? null;
  const [tierId, setTierId] = useState<string | null>(firstOk?.id ?? null);
  const [optionId, setOptionId] = useState<string | null>(firstOk?.options[0]?.id ?? null);
  const [qty, setQty] = useState(1);
  const [accepted, setAccepted] = useState(false);
  const [booking, setBooking] = useState(false);

  const tier = tiers.find((x) => x.id === tierId) ?? null;
  const option = tier?.options.find((o) => o.id === optionId) ?? null;
  const max = useMemo(() => {
    if (!tier) return 1;
    const caps = [HARD_MAX, tier.maxPerOrder, maxTicketsPerOrder, tier.seatsAvailable].filter((n): n is number => typeof n === "number" && n > 0);
    return Math.max(1, Math.min(...caps));
  }, [tier, maxTicketsPerOrder]);
  const quantity = Math.min(qty, max);
  const unit = option?.priceCents ?? tier?.priceCents ?? 0;
  const currency = tier?.currency ?? "EUR";
  const money = (c: number) => (c === 0 ? t("free") : formatMoney(c, currency, locale));
  const total = unit * quantity;
  const saving = tier?.doorPriceCents && tier.doorPriceCents > unit && !option ? (tier.doorPriceCents - unit) * quantity : 0;
  const anyCheaper = tiers.some((x) => x.doorPriceCents !== null && x.doorPriceCents > x.priceCents);
  const kindLabel = (k: string | null) => {
    if (!k || k === "custom") return null;
    const label = t(`kind_${k}` as Parameters<typeof t>[0]);
    return label.startsWith("kind_") ? null : label;
  };

  const pick = (x: TicketTier) => {
    setTierId(x.id);
    setOptionId(x.options[0]?.id ?? null);
    setQty(1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-2xl font-extrabold tracking-[-0.02em]">{t("tickets")}</h2>
        {anyCheaper ? <span className="rounded-full bg-success-soft px-3 py-1.5 text-xs font-extrabold text-success">{t("cheaperThanDoor")}</span> : null}
      </div>

      <div role="radiogroup" aria-label={t("tickets")} className="flex flex-col gap-2.5">
        {tiers.map((x) => {
          const st = tierState(x);
          const on = x.id === tierId;
          const kind = kindLabel(x.kind);
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={st !== "ok"}
              onClick={() => pick(x)}
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-[20px] border-2 bg-surface px-4 py-3.5 text-left font-[inherit] text-ink transition-colors",
                on ? "border-brand bg-[#F7F4FF]" : "border-line hover:border-line-strong",
                st !== "ok" && "cursor-not-allowed opacity-60",
              )}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold">{x.name}</span>
                  {kind ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand-ink">{kind}</span> : null}
                </span>
                {x.description ? <span className="text-[13px] leading-snug text-muted">{x.description}</span> : null}
                {x.benefits.length ? (
                  <span className="flex flex-wrap gap-1.5 pt-0.5">
                    {x.benefits.slice(0, 4).map((b) => (
                      <span key={b} className="rounded-full bg-bg px-2 py-0.5 text-[11px] font-bold text-ink-2">
                        {b}
                      </span>
                    ))}
                  </span>
                ) : null}
                {st === "soldOut" ? (
                  <span className="text-xs font-extrabold text-danger">{t("soldOut")}</span>
                ) : st === "off" ? (
                  <span className="text-xs font-extrabold text-muted">{t("notOnSale")}</span>
                ) : x.seatsAvailable !== null && x.seatsAvailable <= 20 ? (
                  <span className="text-xs font-extrabold text-warning">{t("left", { count: x.seatsAvailable })}</span>
                ) : null}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5">
                <span className="text-base font-extrabold">{money(x.priceCents)}</span>
                {x.regularPriceCents ? <span className="text-xs text-muted line-through">{formatMoney(x.regularPriceCents, x.currency, locale)}</span> : null}
                {x.doorPriceCents !== null && x.doorPriceCents > x.priceCents ? <span className="text-xs text-muted">{t("door", { price: formatMoney(x.doorPriceCents, x.currency, locale) })}</span> : null}
              </span>
            </button>
          );
        })}
      </div>

      {tier && tier.options.length > 1 ? (
        <div role="radiogroup" aria-label={t("whoFor")} className="flex flex-col gap-2">
          <span className="text-sm font-extrabold">{t("whoFor")}</span>
          {tier.options.map((o) => {
            const on = o.id === optionId;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setOptionId(o.id)}
                className={cn("flex min-h-11 items-center justify-between gap-3 rounded-[14px] border-2 px-3.5 text-left font-[inherit] text-sm font-extrabold text-ink", on ? "border-brand bg-[#F7F4FF]" : "border-line bg-surface")}
              >
                <span>{o.label}</span>
                {o.priceCents !== null ? <span className="shrink-0">{money(o.priceCents)}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {tier ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span id="qty-label" className="text-sm font-extrabold">
              {t("quantity")}
            </span>
            <div role="group" aria-labelledby="qty-label" className="flex items-center gap-3">
              <button type="button" aria-label={t("fewer")} disabled={quantity <= 1} onClick={() => setQty(Math.max(1, quantity - 1))} className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-line bg-surface text-ink disabled:opacity-40">
                <Minus size={18} aria-hidden />
              </button>
              <span aria-live="polite" className="tabular min-w-6 text-center text-lg font-extrabold">
                {quantity}
              </span>
              <button type="button" aria-label={t("more")} disabled={quantity >= max} onClick={() => setQty(Math.min(max, quantity + 1))} className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-line bg-surface text-ink disabled:opacity-40">
                <Plus size={18} aria-hidden />
              </button>
            </div>
          </div>
          {tier.allowsGroupBooking && quantity > 1 ? <p className="m-0 rounded-[14px] bg-brand-soft px-3.5 py-2.5 text-[13px] font-bold text-brand-ink">{t("group")}</p> : null}
          <div className="flex flex-col gap-1.5 border-t border-line-soft pt-3">
            {saving > 0 ? (
              <div className="flex justify-between gap-3 text-sm font-bold text-success">
                <span>{t("youSave")}</span>
                <span className="tabular">{formatMoney(saving, currency, locale)}</span>
              </div>
            ) : null}
            <div className="flex justify-between gap-3 text-lg font-extrabold">
              <span>{t("total")}</span>
              <span className="tabular">{money(total)}</span>
            </div>
          </div>
          <Checkbox
            checked={accepted}
            onChange={setAccepted}
            label={rich(t, "acceptTerms", {
              terms: (
                <Link href={LEGAL.terms} target="_blank">
                  {t("termsOfUse")}
                </Link>
              ),
              sale: (
                <Link href={LEGAL.sale} target="_blank">
                  {t("termsOfSale")}
                </Link>
              ),
            })}
          />
          <Button size="lg" className="w-full" disabled={!accepted} aria-describedby={accepted ? undefined : "book-hint"} onClick={() => setBooking(true)}>
            {total === 0 ? t("bookFree") : t("book", { total: money(total) })}
          </Button>
          {!accepted ? (
            <p id="book-hint" className="m-0 -mt-2 text-center text-xs text-muted">
              {t("acceptFirst")}
            </p>
          ) : null}
          <p className="m-0 text-xs leading-relaxed text-muted">
            {t("withdrawal")}{" "}
            <Link href={LEGAL.refunds} className="font-bold">
              {t("refundsLink")}
            </Link>
          </p>
          <p className="m-0 text-xs leading-relaxed text-muted">{t("finishInApp")}</p>
          <AppHandoffDialog
            open={booking}
            onClose={() => setBooking(false)}
            title={t("bookTitle")}
            body={t("bookBody")}
            deepLink={eventDeepLink(eventKey, { t: tier.id, q: quantity, o: option?.id })}
            sms={{ eventSlug: eventKey, ticketTypeId: tier.id, quantity }}
            summary={
              <div className="flex items-center justify-between gap-3 rounded-[18px] bg-bg px-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <b className="truncate">{t("bookSummary", { qty: quantity, tier: option ? `${tier.name} · ${option.label}` : tier.name })}</b>
                  <span className="truncate text-[13px] text-muted">
                    {eventTitle} · {whenText}
                  </span>
                </span>
                <span className="shrink-0 text-lg font-extrabold">{money(total)}</span>
              </div>
            }
          />
        </>
      ) : (
        <p className="m-0 text-sm text-muted">{t("noTickets")}</p>
      )}
    </div>
  );
}

/** "Your tickets live in the app" card under the ticket panel. */
export function AppQrCard({ deepLink }: { deepLink: string }) {
  const t = useT("eventPage");
  const te = useT("explore");
  return (
    <div className="hidden items-center gap-4 rounded-[20px] bg-bg p-4 sm:flex">
      <QrCode value={deepLink} label={te("qrAlt")} size={88} />
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-extrabold">{t("appCardTitle")}</span>
        <span className="text-[13px] text-muted">{t("appCardBody")}</span>
      </span>
    </div>
  );
}

/**
 * Phones: sticky bottom "Book" bar, hidden while the ticket panel itself is
 * on screen. Scrolls to the panel.
 */
export function StickyBookBar({ targetId, label, priceText }: { targetId: string; label: string; priceText: string | null }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setVisible(!entry?.isIntersecting), { rootMargin: "0px 0px -20% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [targetId]);
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-surface/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(20,18,31,0.08)] backdrop-blur transition-transform lg:hidden",
        visible ? "translate-y-0" : "pointer-events-none translate-y-full",
      )}
      aria-hidden={!visible}
    >
      <div className="mx-auto flex max-w-[640px] items-center justify-between gap-3">
        {priceText ? <span className="min-w-0 truncate text-[15px] font-extrabold">{priceText}</span> : <span />}
        <a
          href={`#${targetId}`}
          tabIndex={visible ? undefined : -1}
          onClick={(e) => {
            const el = document.getElementById(targetId);
            if (el) {
              e.preventDefault();
              el.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          className="inline-flex h-12 shrink-0 items-center rounded-full bg-brand px-6 text-[15px] font-extrabold text-white no-underline hover:bg-brand-ink hover:text-white"
        >
          {label}
        </a>
      </div>
    </div>
  );
}
