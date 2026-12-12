"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Ban, Check, MoreHorizontal } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatMoney } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Button, IconButton } from "@/ui/Button";
import { Chip, ChipRow } from "@/ui/Chip";
import { SearchInput } from "@/ui/Field";
import { Menu, type MenuItem } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { EmptyState } from "@/ui/States";
import { ChoiceCards, Checkbox } from "@/ui/Toggle";
import { useToast } from "@/ui/Toast";
import { checkInTickets } from "@/features/bookings/actions";
import { collectPayment, moreGuests, undoCheckin } from "./actions";
import { DOOR_STATUSES, type DoorCounts, type DoorGuest, type DoorGuestPage, type DoorStatus } from "./types";

const due = (g: DoorGuest) => !g.cancelledAt && (g.paymentStatus === "unpaid" || g.paymentStatus === "due");

export function GuestList({
  eventId,
  initial,
  q,
  status,
  timeZone,
  canCheckIn,
  canCollect,
  showEvent,
}: {
  eventId: string;
  initial: DoorGuestPage;
  q: string;
  status: DoorStatus;
  timeZone: string;
  canCheckIn: boolean;
  canCollect: boolean;
  showEvent: boolean;
}) {
  const t = useT("wsDoor");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [text, setText] = useState(q);
  const [collect, setCollect] = useState<DoorGuest | null>(null);
  const [method, setMethod] = useState<"cash" | "card_terminal">("cash");
  const [thenIn, setThenIn] = useState(true);
  const [confirm, setConfirm] = useState<DoorGuest | null>(null);
  const [condOk, setCondOk] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  // New server data (refresh, filters): reset the list.
  useEffect(() => {
    setItems(initial.items);
    setCursor(initial.nextCursor);
  }, [initial]);

  function setParam(key: string, value: string | null) {
    const p = new URLSearchParams(sp.toString());
    if (value) p.set(key, value);
    else p.delete(key);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  }

  function onSearch(v: string) {
    setText(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setParam("q", v.trim() || null), 350);
  }

  async function more() {
    if (!cursor) return;
    setLoadingMore(true);
    const r = await moreGuests({ eventId, q, status, cursor });
    setLoadingMore(false);
    if (!r.ok) {
      toast(t("errGeneric"), "danger");
      return;
    }
    setItems((prev) => [...prev, ...r.data.items]);
    setCursor(r.data.nextCursor);
  }

  async function checkIn(g: DoorGuest, conditionChecked: boolean) {
    const ev = g.eventId ?? eventId;
    if (ev === "tonight") return;
    setBusy(g.id);
    const r = await checkInTickets({ eventId: ev, ticketIds: [g.id], conditionChecked });
    setBusy(null);
    setConfirm(null);
    setCondOk(false);
    if (!r.ok) {
      toast(r.code === "missing" ? t("unavailable") : t("errGeneric"), "danger");
      return;
    }
    const res = r.data[0];
    const name = g.holderName ?? t("guest");
    if (res?.result === "checked_in") toast(t("codeIn", { name }), "success");
    else if (res?.result === "banned") toast(t("codeBanned", { name }), "danger");
    else if (res?.result === "payment_due") toast(t("codeDue", { name, amount: formatMoney(g.dueCents ?? g.chargedPriceCents, g.currency ?? "EUR", locale) }), "danger");
    else toast(res?.code === "already_checked_in" ? t("codeAlready") : t("errGeneric"), "danger");
    router.refresh();
  }

  function startCheckIn(g: DoorGuest) {
    const needs = g.option === "student" || g.option === "duo" || g.flags.includes("check_student_id") || g.flags.includes("duo_together");
    if (needs) setConfirm(g);
    else void checkIn(g, false);
  }

  async function undo(g: DoorGuest) {
    if (!g.checkinId) return;
    setBusy(g.id);
    const r = await undoCheckin(g.checkinId);
    setBusy(null);
    if (!r.ok) {
      toast(r.code === "missing" ? t("unavailable") : t("errGeneric"), "danger");
      return;
    }
    toast(t("undone"), "success");
    router.refresh();
  }

  async function submitCollect() {
    if (!collect) return;
    setBusy(collect.id);
    const r = await collectPayment({ ticketId: collect.id, method, amountCents: collect.dueCents ?? collect.chargedPriceCents ?? 0, checkInAfterPayment: thenIn });
    setBusy(null);
    if (!r.ok) {
      toast(r.code === "door_method_disabled" ? t("methodOff") : r.code === "missing" ? t("unavailable") : t("errGeneric"), "danger");
      return;
    }
    toast(t("paid", { name: collect.holderName ?? t("guest") }), "success");
    setCollect(null);
    router.refresh();
  }

  const counts: DoorCounts | null = initial.counts;
  const statusChip = (g: DoorGuest) => {
    if (g.isBanned) return <Badge tone="danger">{t("st_banned")}</Badge>;
    if (g.cancelledAt) return <Badge tone="danger">{t("st_cancelled")}</Badge>;
    if (g.checkedInAt) return <Badge tone="success">{t("st_in", { time: formatDate(g.checkedInAt, "time", locale, timeZone) })}</Badge>;
    if (g.reservationTickets && g.reservationTickets > 1 && g.reservationCheckedIn) return <Badge tone="brand">{t("st_part", { n: g.reservationCheckedIn, total: g.reservationTickets })}</Badge>;
    return <Badge tone="neutral">{t("st_no")}</Badge>;
  };
  const payChip = (g: DoorGuest) => {
    if (g.cancelledAt) return null;
    if (due(g)) return <Badge tone="warning">{t("pay_due", { amount: formatMoney(g.dueCents ?? g.chargedPriceCents, g.currency ?? "EUR", locale) })}</Badge>;
    if (g.isGuestList || g.paymentStatus === "free") return <Badge tone="neutral">{t("pay_free")}</Badge>;
    if (g.paidVia === "door") return <Badge tone="success">{g.doorMethod === "cash" ? t("pay_doorCash") : t("pay_doorCard")}</Badge>;
    if (g.paymentStatus === "refunded") return <Badge tone="danger">{t("pay_refunded")}</Badge>;
    return <Badge tone="success">{t("pay_online")}</Badge>;
  };

  return (
    <div className="flex flex-col gap-4">
      <SearchInput value={text} onChange={(e) => onSearch(e.target.value)} placeholder={t("searchPh")} aria-label={t("searchAria")} maxLength={100} />
      <ChipRow label={t("filtersAria")}>
        {DOOR_STATUSES.map((s) => (
          <Chip key={s} on={status === s} count={counts?.[s] ?? undefined} onClick={() => setParam("status", s === "all" ? null : s)}>
            {t(`flt_${s}`)}
          </Chip>
        ))}
      </ChipRow>

      {items.length === 0 ? (
        <EmptyState compact title={q || status !== "all" ? t("noMatch") : t("noGuests")}>
          {q || status !== "all" ? null : t("noGuestsBody")}
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
          {items.map((g) => {
            const menu: MenuItem[] = [];
            if (g.reservationId) menu.push({ label: t("openBooking"), href: `/workspace/bookings/${g.reservationId}` });
            if (g.guestId) menu.push({ label: t("openGuest"), href: `/workspace/guests?guest=${encodeURIComponent(g.guestId)}` });
            if (canCheckIn && g.checkedInAt && g.checkinId) menu.push({ label: t("undo"), onSelect: () => void undo(g), danger: true });
            const sub = [
              g.ticketTypeName,
              g.reservationTickets && g.reservationTickets > 1 ? t("groupOf", { count: g.reservationTickets }) : null,
              g.validBefore ? t("validBefore", { time: formatDate(g.validBefore, "time", locale, timeZone) }) : null,
              showEvent ? g.eventTitle : null,
            ].filter(Boolean);
            return (
              <li key={g.id} className="flex flex-wrap items-center gap-3 py-3.5">
                <Avatar name={g.holderName ?? g.buyerName} size={40} />
                <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
                  <span className="flex items-center gap-1.5 truncate text-sm font-extrabold text-ink">
                    {g.isBanned ? <Ban size={14} className="text-danger" aria-hidden /> : null}
                    {g.holderName ?? g.buyerName ?? t("guest")}
                    {g.flags.includes("fast_track") ? <Badge tone="live" size="sm">{t("fastTrack")}</Badge> : null}
                  </span>
                  <span className="truncate text-xs text-muted">{sub.join(" · ")}</span>
                  {g.checkedInBy ? <span className="truncate text-xs text-muted">{t("by", { name: g.checkedInBy })}</span> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {payChip(g)}
                  {statusChip(g)}
                </div>
                <div className="ml-auto flex items-center gap-2">
                  {canCollect && due(g) && !g.isBanned ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setMethod("cash");
                        setThenIn(true);
                        setCollect(g);
                      }}
                    >
                      {t("collect")}
                    </Button>
                  ) : null}
                  {canCheckIn && !g.checkedInAt && !g.cancelledAt && !g.isBanned && !due(g) ? (
                    <Button size="sm" icon={<Check size={14} aria-hidden />} loading={busy === g.id} disabled={busy !== null} onClick={() => startCheckIn(g)}>
                      {t("checkIn")}
                    </Button>
                  ) : null}
                  {menu.length > 0 ? (
                    <Menu
                      label={t("moreActions")}
                      items={menu}
                      trigger={({ toggle }) => (
                        <IconButton size="sm" aria-label={t("moreActions")} onClick={toggle}>
                          <MoreHorizontal size={16} aria-hidden />
                        </IconButton>
                      )}
                    />
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {cursor ? (
        <div className="flex justify-center">
          <Button variant="secondary" loading={loadingMore} onClick={() => void more()}>
            {t("showMore")}
          </Button>
        </div>
      ) : null}
      {items.length > 0 && initial.total !== null ? <p className="m-0 text-center text-xs text-muted">{t("shown", { n: items.length, total: initial.total })}</p> : null}

      <Modal
        open={collect !== null}
        onClose={() => setCollect(null)}
        closeLabel={tc("close")}
        title={t("collectTitle", { name: collect?.holderName ?? t("guest") })}
        sub={collect ? t("collectSub", { amount: formatMoney(collect.dueCents ?? collect.chargedPriceCents, collect.currency ?? "EUR", locale) }) : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCollect(null)}>
              {tc("cancel")}
            </Button>
            <Button loading={busy !== null} onClick={() => void submitCollect()}>
              {t("collectCta")}
            </Button>
          </>
        }
      >
        <ChoiceCards
          label={t("collectMethod")}
          value={method}
          onChange={setMethod}
          options={[
            { value: "cash", title: t("cash") },
            { value: "card_terminal", title: t("cardTerminal"), description: t("cardTerminalSub") },
          ]}
        />
        <Checkbox checked={thenIn} onChange={setThenIn} label={t("thenCheckIn")} />
      </Modal>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        closeLabel={tc("close")}
        title={t("conditionTitle")}
        sub={confirm?.option === "duo" || confirm?.flags.includes("duo_together") ? t("conditionDuo") : t("conditionStudent")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {tc("cancel")}
            </Button>
            <Button disabled={!condOk} loading={busy !== null} onClick={() => confirm && void checkIn(confirm, true)}>
              {t("checkIn")}
            </Button>
          </>
        }
      >
        <Checkbox checked={condOk} onChange={setCondOk} label={t("conditionCheck")} />
      </Modal>
    </div>
  );
}
