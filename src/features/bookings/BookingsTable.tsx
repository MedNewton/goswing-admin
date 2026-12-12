"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatMoney, formatRelative } from "@/i18n/format";
import { Badge } from "@/ui/Badge";
import { Button, ButtonLink } from "@/ui/Button";
import { Menu } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { Select, Textarea } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import { approveBooking, declineBooking } from "./actions";
import { guestLabel, paymentLabel, STATUS_UI, statusLabel, ticketsLabel } from "./status";
import type { BookingRow } from "./types";

type Reason = "event_full" | "guest_list_closed" | "group_too_large" | "other";

/** Decline flow (§ J.5): reason + optional message to the guest. */
export function DeclineModal({ row, onClose }: { row: BookingRow | null; onClose: () => void }) {
  const t = useT("wsBookings");
  const tc = useT("common");
  const toast = useToast();
  const router = useRouter();
  const [reason, setReason] = useState<Reason>("event_full");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!row) return;
    setBusy(true);
    const r = await declineBooking(row.id, { reason, message: message.trim() || null });
    setBusy(false);
    if (!r.ok) {
      toast(r.code === "missing" ? t("declineUnavailable") : r.code === "invalid_state" ? t("errInvalidState") : t("errGeneric"), "danger");
      return;
    }
    toast(t("declined"), "success");
    onClose();
    router.refresh();
  }
  return (
    <Modal
      open={!!row}
      onClose={onClose}
      closeLabel={tc("close")}
      title={t("declineTitle", { ref: row?.ref ?? "" })}
      sub={t("declineSub")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button variant="danger" loading={busy} onClick={() => void submit()}>
            {t("declineCta")}
          </Button>
        </>
      }
    >
      <Select label={t("declineReason")} value={reason} onChange={(e) => setReason(e.target.value as Reason)}>
        <option value="event_full">{t("reason_event_full")}</option>
        <option value="guest_list_closed">{t("reason_guest_list_closed")}</option>
        <option value="group_too_large">{t("reason_group_too_large")}</option>
        <option value="other">{t("reason_misc")}</option>
      </Select>
      <Textarea label={t("declineMessage")} optional={tc("optional")} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} counter placeholder={t("declineMessagePh")} />
    </Modal>
  );
}

function RowActions({ row, onDecline }: { row: BookingRow; onDecline: (r: BookingRow) => void }) {
  const t = useT("wsBookings");
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function approve() {
    setBusy(true);
    const r = await approveBooking(row.id);
    setBusy(false);
    if (!r.ok) {
      toast(r.code === "invalid_state" ? t("errInvalidState") : t("errGeneric"), "danger");
      return;
    }
    toast(t("approved", { ref: row.ref }), "success");
    router.refresh();
  }
  return (
    <span className="flex items-center justify-end gap-1.5">
      <ButtonLink href={`/workspace/bookings/${row.id}`} variant="secondary" size="sm" className="h-9 px-3 text-xs">
        {t("view")}
      </ButtonLink>
      {row.status === "pendingApproval" ? (
        <>
          <Button size="sm" className="h-9 px-3.5 text-xs" loading={busy} onClick={() => void approve()}>
            {t("approve")}
          </Button>
          <Menu
            label={t("moreActions")}
            width={220}
            items={[{ label: t("declineCta"), danger: true, onSelect: () => onDecline(row) }]}
            trigger={({ open, toggle }) => (
              <button type="button" onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label={t("moreActions")} className="flex size-9 items-center justify-center rounded-full border-[1.5px] border-line-strong bg-surface text-ink">
                <MoreHorizontal size={16} />
              </button>
            )}
          />
        </>
      ) : null}
    </span>
  );
}

/** Bookings table (wide screens) and stacked rows (phones). */
export function BookingsTable({ rows }: { rows: BookingRow[] }) {
  const t = useT("wsBookings");
  const locale = useLocale();
  const [declining, setDeclining] = useState<BookingRow | null>(null);

  const cells = rows.map((r) => ({ r, g: guestLabel(r, t), tix: ticketsLabel(r, t), pay: paymentLabel(r, t), st: statusLabel(r, t), amt: formatMoney(r.totalCents, r.currency, locale), when: formatRelative(r.orderedAt, locale) }));

  return (
    <>
      <div className="min-w-0 overflow-x-auto max-md:hidden">
        <table className="w-full min-w-[980px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-xs font-extrabold uppercase tracking-[0.04em] text-muted">
              <th className="px-2 py-2.5">{t("colBooking")}</th>
              <th className="px-2 py-2.5">{t("colGuest")}</th>
              <th className="px-2 py-2.5">{t("colEvent")}</th>
              <th className="px-2 py-2.5">{t("colTickets")}</th>
              <th className="px-2 py-2.5 text-right">{t("colAmount")}</th>
              <th className="px-2 py-2.5">{t("colPayment")}</th>
              <th className="px-2 py-2.5">{t("colStatus")}</th>
              <th className="px-2 py-2.5">{t("colBooked")}</th>
              <th className="px-2 py-2.5">
                <span className="sr-only">{t("colActions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {cells.map(({ r, g, tix, pay, st, amt, when }) => (
              <tr key={r.id} className="align-middle">
                <td className="border-t border-line-soft px-2 py-3 font-extrabold">
                  <Link href={`/workspace/bookings/${r.id}`} className="whitespace-nowrap no-underline">
                    {r.ref}
                  </Link>
                </td>
                <td className="max-w-[220px] border-t border-line-soft px-2 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-extrabold">{g.name}</span>
                    {g.sub ? <span className="truncate text-xs text-muted">{g.sub}</span> : null}
                  </span>
                </td>
                <td className="max-w-[200px] border-t border-line-soft px-2 py-3 text-ink-2">
                  <span className="line-clamp-2">{r.eventTitle}</span>
                </td>
                <td className="max-w-[240px] border-t border-line-soft px-2 py-3">
                  <span className="line-clamp-2">{tix}</span>
                </td>
                <td className="whitespace-nowrap border-t border-line-soft px-2 py-3 text-right font-extrabold tabular">{amt}</td>
                <td className="whitespace-nowrap border-t border-line-soft px-2 py-3 text-muted">{pay}</td>
                <td className="border-t border-line-soft px-2 py-3">
                  <Badge tone={STATUS_UI[r.status].tone} size="sm">
                    {st}
                  </Badge>
                </td>
                <td className="whitespace-nowrap border-t border-line-soft px-2 py-3 text-muted">{when}</td>
                <td className="border-t border-line-soft px-2 py-3">
                  <RowActions row={r} onDecline={setDeclining} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 md:hidden">
        {cells.map(({ r, g, tix, st, amt, when }) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-tile bg-bg p-3.5">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <span className="flex min-w-0 flex-col">
                <Link href={`/workspace/bookings/${r.id}`} className="truncate text-[15px] font-extrabold text-ink no-underline">
                  {g.name}
                </Link>
                <span className="truncate text-xs text-muted">
                  {r.ref} · {r.eventTitle}
                </span>
              </span>
              <span className="shrink-0 font-extrabold tabular">{amt}</span>
            </div>
            <span className="text-[13px] text-ink-2">{tix}</span>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2">
                <Badge tone={STATUS_UI[r.status].tone} size="sm">
                  {st}
                </Badge>
                <span className="truncate text-xs text-muted">{when}</span>
              </span>
              <RowActions row={r} onDecline={setDeclining} />
            </div>
          </li>
        ))}
      </ul>
      <DeclineModal row={declining} onClose={() => setDeclining(null)} />
    </>
  );
}
