"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Mail, MoreHorizontal, XCircle } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Badge } from "@/ui/Badge";
import { Button, IconButton } from "@/ui/Button";
import { Select, Textarea } from "@/ui/Field";
import { Menu } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { Checkbox } from "@/ui/Toggle";
import { useToast } from "@/ui/Toast";
import { approveBooking, cancelBooking, checkInTickets, resendTickets, type CheckinItemResult } from "./actions";
import { DeclineModal } from "./BookingsTable";
import { OPTION_KEY, type BT } from "./status";
import type { AdminTicket, BookingRow, DisplayStatus } from "./types";

type CancelReason = "guest_request" | "event_changed" | "duplicate" | "other";

const CANCELLABLE: DisplayStatus[] = ["confirmed", "payAtVenue", "partlyRefunded", "pendingApproval", "refundRequested"];

/** Header actions of the booking page: resend, approve / decline, cancel. */
export function BookingHeaderActions({ row, canManage }: { row: BookingRow; canManage: boolean }) {
  const t = useT("wsBookings");
  const tc = useT("common");
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"resend" | "approve" | "cancel" | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [declineRow, setDeclineRow] = useState<BookingRow | null>(null);
  const [reason, setReason] = useState<CancelReason>("guest_request");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);

  async function resend() {
    setBusy("resend");
    const r = await resendTickets(row.id);
    setBusy(null);
    if (!r.ok) {
      toast(r.code === "missing" ? t("resendUnavailable") : r.code === "no_email" ? t("resendNoEmail") : t("errGeneric"), "danger");
      return;
    }
    toast(t("resent"), "success");
  }

  async function approve() {
    setBusy("approve");
    const r = await approveBooking(row.id);
    setBusy(null);
    if (!r.ok) {
      toast(r.code === "invalid_state" ? t("errInvalidState") : t("errGeneric"), "danger");
      return;
    }
    toast(t("approved", { ref: row.ref }), "success");
    router.refresh();
  }

  async function cancel() {
    setBusy("cancel");
    const r = await cancelBooking(row.id, { reason, note: note.trim() || null, notifyGuest: notify });
    setBusy(null);
    if (!r.ok) {
      toast(r.code === "missing" ? t("cancelUnavailable") : r.code === "invalid_state" || r.code === "already_checked_in" ? t("errCancelState") : t("errGeneric"), "danger");
      return;
    }
    toast(t("cancelled", { ref: row.ref }), "success");
    setCancelOpen(false);
    router.refresh();
  }

  const pending = row.status === "pendingApproval";
  const canCancel = canManage && CANCELLABLE.includes(row.status) && !pending;
  const canResend = !["cancelled", "declined", "refunded", "pendingApproval", "awaitingPayment"].includes(row.status);

  return (
    <>
      {canResend ? (
        <Button variant="secondary" icon={<Mail size={16} aria-hidden />} loading={busy === "resend"} onClick={() => void resend()}>
          {t("resendTickets")}
        </Button>
      ) : null}
      {pending && canManage ? (
        <>
          <Button variant="secondary" onClick={() => setDeclineRow(row)}>
            {t("decline")}
          </Button>
          <Button icon={<Check size={16} aria-hidden />} loading={busy === "approve"} onClick={() => void approve()}>
            {t("approve")}
          </Button>
        </>
      ) : null}
      {canCancel ? (
        <Menu
          label={t("moreActions")}
          width={240}
          items={[{ label: t("cancelBooking"), icon: <XCircle size={16} aria-hidden />, onSelect: () => setCancelOpen(true), danger: true }]}
          trigger={({ toggle }) => (
            <IconButton aria-label={t("moreActions")} onClick={toggle} tone="white">
              <MoreHorizontal size={18} aria-hidden />
            </IconButton>
          )}
        />
      ) : null}
      <DeclineModal row={declineRow} onClose={() => setDeclineRow(null)} />
      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        closeLabel={tc("close")}
        tone="danger"
        title={t("cancelTitle", { ref: row.ref })}
        sub={t("cancelSub")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>
              {t("keepBooking")}
            </Button>
            <Button variant="danger" loading={busy === "cancel"} onClick={() => void cancel()}>
              {t("cancelCta")}
            </Button>
          </>
        }
      >
        <Select label={t("cancelReason")} value={reason} onChange={(e) => setReason(e.target.value as CancelReason)}>
          <option value="guest_request">{t("creason_guest_request")}</option>
          <option value="event_changed">{t("creason_event_changed")}</option>
          <option value="duplicate">{t("creason_duplicate")}</option>
          <option value="other">{t("creason_misc")}</option>
        </Select>
        <Textarea label={t("cancelNote")} optional={tc("optional")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} counter />
        <Checkbox checked={notify} onChange={setNotify} label={t("cancelNotify")} description={row.buyerEmail ?? undefined} />
      </Modal>
    </>
  );
}

function resultMessage(results: CheckinItemResult[], t: BT) {
  const ok = results.filter((r) => r.result === "checked_in").length;
  const due = results.filter((r) => r.result === "payment_due").length;
  const banned = results.some((r) => r.result === "banned");
  if (banned) return { text: t("checkinBanned"), tone: "danger" as const };
  if (due > 0) return { text: t("checkinDue", { count: due }), tone: "danger" as const };
  if (ok === 0) {
    const code = results.find((r) => r.code)?.code;
    return { text: code === "already_checked_in" ? t("checkinAlready") : t("checkinFailed"), tone: "danger" as const };
  }
  return { text: t("checkinDone", { count: ok }), tone: "success" as const };
}

/** Ticket list with per-ticket check-in and "Check in all" (route 315 / 182). */
export function TicketList({ tickets, eventId, timeZone, canCheckIn, eventOver }: { tickets: AdminTicket[]; eventId: string; timeZone: string; canCheckIn: boolean; eventOver: boolean }) {
  const t = useT("wsBookings");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [checked, setChecked] = useState(false);

  const open = tickets.filter((x) => !x.checkedInAt && !x.cancelledAt);
  const needsCheck = (ids: string[]) => tickets.some((x) => ids.includes(x.id) && (x.option === "student" || x.option === "duo"));

  async function run(ids: string[], conditionChecked: boolean) {
    setBusy(ids.length === 1 ? (ids[0] ?? null) : "all");
    const r = await checkInTickets({ eventId, ticketIds: ids.slice(0, 20), conditionChecked });
    setBusy(null);
    setConfirm(null);
    setChecked(false);
    if (!r.ok) {
      toast(r.code === "missing" ? t("checkinUnavailable") : t("checkinFailed"), "danger");
      return;
    }
    const m = resultMessage(r.data, t);
    toast(m.text, m.tone);
    router.refresh();
  }

  function start(ids: string[]) {
    if (needsCheck(ids)) setConfirm(ids);
    else void run(ids, false);
  }

  const status = (x: AdminTicket) => {
    if (x.cancelledAt) return <Badge tone="neutral">{t("tk_cancelled")}</Badge>;
    if (x.checkedInAt) return <Badge tone="brand">{t("tk_checkedIn", { time: formatDate(x.checkedInAt, "time", locale, timeZone) })}</Badge>;
    if (x.paymentStatus === "unpaid" || x.paymentStatus === "due") return <Badge tone="warning">{t("tk_toPay")}</Badge>;
    if (!x.holderName) return <Badge tone="warning">{t("tk_noName")}</Badge>;
    return <Badge tone="success">{t("tk_valid")}</Badge>;
  };

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {tickets.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 rounded-tile bg-bg px-4 py-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-extrabold text-ink">{x.holderName ?? t("guestUnnamed")}</span>
              <span className="truncate text-xs text-muted">
                {[x.ticketCode, x.ticketTypeName, x.option && x.option !== "single" ? t(OPTION_KEY[x.option]) : null, x.checkedInBy ? t("tk_by", { name: x.checkedInBy }) : null].filter(Boolean).join(" · ")}
              </span>
            </div>
            {status(x)}
            {canCheckIn && !eventOver && !x.checkedInAt && !x.cancelledAt ? (
              <Button size="sm" variant="secondary" loading={busy === x.id} disabled={busy !== null} onClick={() => start([x.id])}>
                {t("checkIn")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {canCheckIn && !eventOver && open.length > 1 ? (
        <div>
          <Button variant="dark" icon={<Check size={16} aria-hidden />} loading={busy === "all"} disabled={busy !== null} onClick={() => start(open.map((x) => x.id))}>
            {t("checkInAll", { count: open.length })}
          </Button>
        </div>
      ) : null}
      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        closeLabel={tc("close")}
        title={t("conditionTitle")}
        sub={t("conditionSub")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {tc("cancel")}
            </Button>
            <Button disabled={!checked} loading={busy !== null} onClick={() => confirm && void run(confirm, true)}>
              {t("checkIn")}
            </Button>
          </>
        }
      >
        <Checkbox checked={checked} onChange={setChecked} label={t("conditionCheck")} />
      </Modal>
    </>
  );
}
