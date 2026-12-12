import Link from "next/link";
import { notFound } from "next/navigation";
import { requireWorkspace } from "@/workspace/guards";
import { NewLocked } from "@/workspace/pending/NewLocked";
import { NoAccess, NotAvailableYet } from "@/workspace/states";
import { getLocale, getT } from "@/i18n/server";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import { Page, PageHeader } from "@/ui/Page";
import { Card, CardHeader, Divider } from "@/ui/Card";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Notice } from "@/ui/States";
import { BookingHeaderActions, TicketList } from "@/features/bookings/BookingDetailActions";
import { loadBooking } from "@/features/bookings/server";
import { METHOD_KEY, OPTION_KEY, STATUS_UI, statusLabel } from "@/features/bookings/status";
import type { BookingRow } from "@/features/bookings/types";

const TIMELINE_KEYS = [
  "created",
  "payment_succeeded",
  "payment_failed",
  "approved",
  "declined",
  "tickets_shared",
  "holder_named",
  "checked_in",
  "checkin_undone",
  "door_payment",
  "refund_requested",
  "refunded",
  "refund_request_declined",
  "tickets_resent",
  "cancelled",
  "released",
] as const;
type TimelineKey = (typeof TIMELINE_KEYS)[number];
const DOT: Partial<Record<TimelineKey, string>> = {
  checked_in: "bg-brand",
  payment_succeeded: "bg-success",
  tickets_shared: "bg-success",
  approved: "bg-success",
  door_payment: "bg-success",
  payment_failed: "bg-danger",
  declined: "bg-danger",
  cancelled: "bg-danger",
  refunded: "bg-danger",
  released: "bg-danger",
  refund_requested: "bg-live",
};

const CHANNELS = ["app_ios", "app_android", "web", "staff"] as const;

export default async function WorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const ws = await requireWorkspace();
  if (ws.isPending) return <NewLocked ws={ws} from="bookings" />;
  const { id } = await params;
  const t = await getT("wsBookings");
  const locale = await getLocale();
  const tz = ws.partner.timezone;
  const crumbs = [{ label: t("title"), href: "/workspace/bookings" }];

  const res = await loadBooking(id);
  if (res.status === "notFound") notFound();
  if (res.status === "forbidden") return <NoAccess partnerName={ws.partner.name} />;
  if (res.status === "missing") {
    return (
      <Page>
        <PageHeader crumbs={crumbs} title={t("detailTitle")} />
        <NotAvailableYet />
      </Page>
    );
  }
  if (res.status !== "ok") {
    return (
      <Page>
        <PageHeader crumbs={crumbs} title={t("detailTitle")} />
        <Notice tone="danger" title={t("loadErrorTitle")}>
          {t("loadErrorBody")}
        </Notice>
      </Page>
    );
  }

  const b = res.data;
  const money = (c: number | null) => formatMoney(c, b.money.currency, locale);
  const canManage = ws.role === "owner" || ws.role === "admin";
  const canCheckIn = canManage || ws.permissions.includes("entry");
  const eventOver = b.event.startsAt ? new Date(b.event.startsAt).getTime() + 12 * 3600_000 < Date.now() : false;
  const row: BookingRow = {
    id: b.id,
    ref: b.ref,
    eventId: b.event.id,
    eventTitle: b.event.title,
    buyerName: b.buyer.name,
    buyerEmail: b.buyer.email,
    items: b.items,
    totalCents: b.money.totalCents,
    currency: b.money.currency,
    orderedAt: b.orderedAt,
    status: b.status,
    ticketsTotal: b.ticketsTotal,
    ticketsCheckedIn: b.ticketsCheckedIn,
    guestCount: null,
    isGroup: false,
    isComp: false,
    createdBy: null,
    paymentMethod: b.payment.method,
    cardLastFour: b.payment.cardLastFour,
    paymentLinkSent: false,
  };
  const channel = (CHANNELS as readonly string[]).includes(b.channel ?? "") ? t(`ch_${b.channel as (typeof CHANNELS)[number]}`) : (b.channel ?? "—");
  const method = b.payment.method ? (b.payment.method === "card" && b.payment.cardLastFour ? t("pm_cardLast", { last: b.payment.cardLastFour }) : t(METHOD_KEY[b.payment.method])) : "—";
  const payStatus =
    b.payment.status === "paid" ? t("ps_paid") : b.payment.status === "unpaid" || b.status === "payAtVenue" ? t("ps_atDoor") : b.payment.status === "free" || b.money.totalCents === 0 ? t("ps_free") : b.payment.status === "refunded" ? t("ps_refunded") : (b.payment.status ?? "—");

  const info: [string, string][] = [
    [t("infoRef"), b.ref],
    [t("infoStatus"), statusLabel(b, t)],
    [t("infoBooked"), formatDate(b.orderedAt, "dayTime", locale, tz)],
    [t("infoChannel"), channel],
    ...(b.source ? ([[t("infoSource"), b.source]] as [string, string][]) : []),
  ];
  const sum: [string, string][] = [
    ...b.items.map((i): [string, string] => [`${i.quantity} × ${i.ticketTypeName}${i.option && i.option !== "single" ? ` · ${t(OPTION_KEY[i.option])}` : ""}`, money(i.lineTotalCents)]),
    ...(b.money.serviceFeeCents !== null && b.money.serviceFeeCents > 0 ? ([[t("sumServiceFee"), money(b.money.serviceFeeCents)]] as [string, string][]) : []),
    ...(b.money.refundedCents ? ([[t("sumRefunded"), `−${money(b.money.refundedCents)}`]] as [string, string][]) : []),
  ];

  return (
    <Page>
      <PageHeader
        crumbs={[...crumbs, { label: b.ref }]}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {t("detailHeading", { ref: b.ref })}
            <Badge tone={STATUS_UI[b.status].tone}>{statusLabel(b, t)}</Badge>
          </span>
        }
        sub={[b.event.title, b.event.startsAt ? formatDate(b.event.startsAt, "dayTime", locale, tz) : null, b.event.venueName ? (b.event.isPartnerVenue ? t("partnerVenue", { name: b.event.venueName }) : b.event.venueName) : null].filter(Boolean).join(" · ")}
        actions={<BookingHeaderActions row={row} canManage={canManage} />}
      />

      {b.status === "pendingApproval" ? <Notice tone="warning" title={t("pendingTitle")}>{t("pendingBody")}</Notice> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader
              title={t("ticketsTitle")}
              sub={b.ticketsTotal !== null ? t("ticketsSub", { total: formatNumber(b.ticketsTotal, locale), in: formatNumber(b.ticketsCheckedIn ?? 0, locale) }) : undefined}
            />
            {b.tickets && b.tickets.length > 0 ? (
              <TicketList tickets={b.tickets} eventId={b.event.id} timeZone={tz} canCheckIn={canCheckIn && b.status !== "pendingApproval"} eventOver={eventOver} />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {b.items.map((i, k) => (
                  <li key={k} className="flex items-center justify-between gap-3 rounded-tile bg-bg px-4 py-3 text-sm">
                    <span className="font-extrabold text-ink">
                      {i.quantity} × {i.ticketTypeName}
                      {i.option && i.option !== "single" ? <span className="font-bold text-muted"> · {t(OPTION_KEY[i.option])}</span> : null}
                    </span>
                    <span className="text-muted tabular">{money(i.lineTotalCents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title={t("timelineTitle")} />
            {b.timeline.length === 0 ? (
              <p className="m-0 text-sm text-muted">{t("timelineEmpty")}</p>
            ) : (
              <ol className="m-0 flex list-none flex-col gap-4 p-0">
                {b.timeline.map((e, k) => {
                  const key = (TIMELINE_KEYS as readonly string[]).includes(e.type) ? (e.type as TimelineKey) : null;
                  return (
                    <li key={k} className="flex gap-3">
                      <span className={`mt-1 size-3 shrink-0 rounded-full ${key ? (DOT[key] ?? "bg-brand-tint") : "bg-brand-tint"}`} aria-hidden />
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-extrabold text-ink">
                          {key ? t(`tl_${key}`) : e.type}
                          {e.detail ? <span className="font-bold text-ink-2"> · {e.detail}</span> : null}
                        </span>
                        <span className="text-xs text-muted">{[formatDate(e.at, "dayTime", locale, tz), e.actorName ? t("tlBy", { name: e.actorName }) : null].filter(Boolean).join(" · ")}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <CardHeader title={t("bookedBy")} />
            <div className="flex items-center gap-3">
              <Avatar name={b.buyer.name ?? b.buyer.email} size={48} />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-base font-extrabold text-ink">{b.buyer.name ?? t("guestUnnamed")}</span>
                {b.buyer.visitCount !== null ? <span className="text-xs font-bold text-muted">{t("visits", { count: b.buyer.visitCount })}</span> : null}
              </div>
            </div>
            <dl className="m-0 flex flex-col gap-2 text-sm">
              {b.buyer.email ? <Line k={t("email")} v={b.buyer.email} /> : null}
              {b.buyer.phoneMasked ? <Line k={t("phone")} v={b.buyer.phoneMasked} /> : null}
            </dl>
            {b.buyer.followsPartner ? <Badge tone="brand" size="sm">{t("follows", { name: ws.partner.name })}</Badge> : null}
            {b.buyer.guestId && canManage ? (
              <Link href={`/workspace/guests?guest=${encodeURIComponent(b.buyer.guestId)}`} className="text-sm font-extrabold text-brand-ink no-underline hover:underline">
                {t("openGuest")}
              </Link>
            ) : null}
          </Card>

          <Card>
            <CardHeader title={t("infoTitle")} />
            <dl className="m-0 flex flex-col gap-2 text-sm">
              {info.map(([k, v]) => (
                <Line key={k} k={k} v={v} />
              ))}
            </dl>
          </Card>

          <Card>
            <CardHeader title={t("paymentTitle")} />
            <dl className="m-0 flex flex-col gap-2 text-sm">
              <Line k={t("payMethod")} v={method} />
              <Line k={t("payStatus")} v={payStatus} />
            </dl>
            {!ws.paymentsEnabled ? <p className="m-0 text-xs text-muted">{t("testModeNote")}</p> : null}
          </Card>

          <Card>
            <CardHeader title={t("summaryTitle")} />
            <dl className="m-0 flex flex-col gap-2 text-sm">
              {sum.map(([k, v], i) => (
                <Line key={i} k={k} v={v} />
              ))}
            </dl>
            <Divider />
            <div className="flex items-center justify-between text-base font-extrabold text-ink">
              <span>{t("sumTotal")}</span>
              <span className="tabular">{money(b.money.totalCents)}</span>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted">{k}</dt>
      <dd className="m-0 min-w-0 text-right font-bold text-ink [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}
