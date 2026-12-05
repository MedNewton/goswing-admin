"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { SearchIcon, ShieldIcon, UsersIcon } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { QrScanner, isCameraScanSupported } from "@/components/door/QrScanner";
import {
  checkInAction,
  collectPaymentAction,
  listGuestsAction,
  undoCheckinAction,
  type CheckinRefusal,
} from "@/lib/actions/door";
import type { GuestPage, GuestStatusFilter } from "@/lib/data/door";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { getClientLocale, translate } from "@/lib/i18n/client";
import type { Locale, TranslationKey } from "@/lib/i18n";
import { formatDateTime, formatMoney, formatTime } from "@/lib/utils/format";
import type { CheckinOutcome, DoorPaymentStatus, DoorTicket, Guest } from "@/types";

type DoorState =
  | { kind: "checked_in"; outcome: CheckinOutcome; code: Submitted }
  | { kind: "payment_due"; outcome: CheckinOutcome; code: Submitted }
  | { kind: "paid"; outcome: CheckinOutcome; code: Submitted }
  | { kind: "undone"; holderName: string | null }
  | { kind: "refused"; refusal: CheckinRefusal; code: Submitted };

type Submitted = { qrValue?: string; ticketCode?: string; display: string };

const PAYMENT_LABELS: Record<DoorPaymentStatus, TranslationKey> = {
  paid: "door.payment.paid",
  unpaid: "door.payment.unpaid",
  free: "door.payment.free",
  refunded: "door.payment.refunded",
  unknown: "door.payment.unknown",
};

const PAYMENT_VARIANTS: Record<DoorPaymentStatus, "success" | "warning" | "info" | "error" | "secondary"> = {
  paid: "success",
  unpaid: "warning",
  free: "info",
  refunded: "error",
  unknown: "secondary",
};

const STATUS_FILTERS: Array<{ value: GuestStatusFilter; label: TranslationKey }> = [
  { value: "all", label: "door.filter.all" },
  { value: "not_checked_in", label: "door.filter.notCheckedIn" },
  { value: "checked_in", label: "door.filter.checkedIn" },
  { value: "unpaid", label: "door.filter.unpaid" },
];

/**
 * Manual entry is sent as `ticketCode`, unless it looks like the content of
 * a ticket QR (handheld scanners type it into the field), then `qrValue`.
 */
function looksLikeQrValue(value: string): boolean {
  return value.length > 24 || /[:;=/?&]/.test(value);
}

/** Client-side copy of the status filter, in case the server ignores it. */
function matchesFilter(guest: Guest, filter: GuestStatusFilter): boolean {
  if (filter === "checked_in") return guest.checkedInAt !== null;
  if (filter === "not_checked_in") return guest.checkedInAt === null;
  if (filter === "unpaid") return guest.paymentStatus === "unpaid";
  return true;
}

/** Fields from the payment response win; missing ones keep the scan's values. */
function mergeTicket(before: DoorTicket, after: DoorTicket): DoorTicket {
  return {
    id: after.id ?? before.id,
    ticketCode: after.ticketCode ?? before.ticketCode,
    ticketTypeName: after.ticketTypeName ?? before.ticketTypeName,
    holderName: after.holderName ?? before.holderName,
    paymentStatus: after.paymentStatus === "unknown" ? "paid" : after.paymentStatus,
    chargedPriceCents: after.chargedPriceCents ?? before.chargedPriceCents,
    currency: after.currency ?? before.currency,
    checkedInAt: after.checkedInAt ?? before.checkedInAt,
  };
}

function centsToInput(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2);
}

export function DoorPageClient({
  eventId,
  currency,
  initialGuests,
  initialGuestsError,
}: {
  eventId: string;
  currency: string | null;
  initialGuests: GuestPage | null;
  initialGuestsError: string | null;
}) {
  const [locale, setLocale] = useState<Locale>("fr");
  const [cameraSupported, setCameraSupported] = useState(false);
  useEffect(() => {
    setLocale(getClientLocale());
    setCameraSupported(isCameraScanSupported());
  }, []);

  const inputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [state, setState] = useState<DoorState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  // Payment form (payment_due state)
  const [method, setMethod] = useState<"cash" | "card_terminal">("cash");
  const [amount, setAmount] = useState("");
  const [checkInAfterPayment, setCheckInAfterPayment] = useState(true);
  const [paying, setPaying] = useState(false);
  const [undoing, setUndoing] = useState(false);

  // Guest list
  const [guests, setGuests] = useState<Guest[]>(initialGuests?.guests ?? []);
  const [nextCursor, setNextCursor] = useState<string | null>(initialGuests?.nextCursor ?? null);
  const [hasMore, setHasMore] = useState(initialGuests?.hasMore ?? false);
  const [guestsError, setGuestsError] = useState<string | null>(initialGuestsError);
  const [guestsLoading, setGuestsLoading] = useState(false);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<GuestStatusFilter>("all");
  const firstLoad = useRef(true);
  const guestRequest = useRef(0);

  const money = (cents: number | null, ticketCurrency?: string | null) =>
    cents === null ? "—" : formatMoney(cents, ticketCurrency ?? currency ?? "MAD");

  const loadGuests = useCallback(
    async (opts: { append?: boolean; cursor?: string | null } = {}) => {
      const id = ++guestRequest.current;
      setGuestsLoading(true);
      const res = await listGuestsAction(eventId, {
        q,
        status: statusFilter,
        cursor: opts.append ? opts.cursor : null,
      });
      if (id !== guestRequest.current) return;
      setGuestsLoading(false);
      if (!res.success) {
        setGuestsError(actionErrorMessage(locale, res));
        return;
      }
      setGuestsError(null);
      setGuests((prev) => (opts.append ? [...prev, ...res.guests] : res.guests));
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    },
    [eventId, q, statusFilter, locale],
  );

  // Re-query when the search or filter changes (debounced).
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    const timer = setTimeout(() => void loadGuests(), 300);
    return () => clearTimeout(timer);
  }, [loadGuests]);

  const focusInput = () => setTimeout(() => inputRef.current?.focus(), 0);

  const submit = useCallback(
    async (submitted: Submitted) => {
      setSubmitting(true);
      setActionError(null);
      const res = await checkInAction(eventId, {
        qrValue: submitted.qrValue,
        ticketCode: submitted.ticketCode,
      });
      setSubmitting(false);
      if (res.success) {
        const outcome = res.outcome;
        if (outcome.result === "payment_due") {
          setAmount(centsToInput(outcome.ticket.chargedPriceCents));
          setMethod("cash");
          setCheckInAfterPayment(true);
          setState({ kind: "payment_due", outcome, code: submitted });
        } else {
          setState({ kind: "checked_in", outcome, code: submitted });
        }
        void loadGuests();
      } else {
        setState({ kind: "refused", refusal: res, code: submitted });
      }
      setCode("");
      focusInput();
    },
    [eventId, loadGuests],
  );

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    const value = code.trim();
    if (!value || submitting) return;
    void submit(
      looksLikeQrValue(value)
        ? { qrValue: value, display: value }
        : { ticketCode: value, display: value },
    );
  };

  const handleScan = useCallback(
    (value: string) => {
      void submit({ qrValue: value, display: value });
    },
    [submit],
  );

  const handleUndo = (checkinId: string, holderName: string | null) => {
    setUndoing(true);
    setActionError(null);
    void undoCheckinAction(checkinId).then((res) => {
      setUndoing(false);
      if (!res.success) {
        setActionError(actionErrorMessage(locale, res));
        return;
      }
      setState({ kind: "undone", holderName });
      void loadGuests();
      focusInput();
    });
  };

  const handleCollect = (outcome: CheckinOutcome, submitted: Submitted) => {
    const ticketId = outcome.ticket.id;
    if (!ticketId) {
      setActionError(translate(locale, "door.errorNoTicketId"));
      return;
    }
    const amountCents = Math.round(Number(amount.replace(",", ".")) * 100);
    if (!Number.isFinite(amountCents) || amountCents < 0) {
      setActionError(translate(locale, "door.errorAmount"));
      return;
    }
    setPaying(true);
    setActionError(null);
    void collectPaymentAction(ticketId, { method, amountCents, checkInAfterPayment }).then((res) => {
      setPaying(false);
      if (!res.success) {
        setActionError(actionErrorMessage(locale, res));
        return;
      }
      // Route 184 may answer with the bare ticket: keep what we knew.
      const merged: CheckinOutcome = {
        ...res.outcome,
        ticket: mergeTicket(outcome.ticket, res.outcome.ticket),
        reservation: res.outcome.reservation ?? outcome.reservation,
      };
      const checkedIn = checkInAfterPayment && (merged.ticket.checkedInAt !== null || res.outcome.result === "checked_in");
      setState({ kind: checkedIn ? "checked_in" : "paid", outcome: merged, code: submitted });
      void loadGuests();
      focusInput();
    });
  };

  const checkInGuest = (guest: Guest) => {
    if (!guest.ticketCode) return;
    void submit({ ticketCode: guest.ticketCode, display: guest.ticketCode });
  };

  const visibleGuests = guests.filter((g) => matchesFilter(g, statusFilter));

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      {/* Check-in panel */}
      <div className="space-y-6">
        <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gray-950 text-white shadow-sm">
              <ShieldIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gray-500">
                {translate(locale, "door.eyebrow")}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-gray-950">{translate(locale, "door.title")}</h2>
              <p className="mt-1 text-sm text-gray-500">{translate(locale, "door.description")}</p>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} className="mt-6 flex gap-2">
            <input
              ref={inputRef}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={translate(locale, "door.codePlaceholder")}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="block w-full rounded-xl border border-gray-300 bg-white px-4 py-3 font-mono text-base tracking-wide placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            />
            <Button type="submit" size="lg" disabled={submitting || !code.trim()}>
              {submitting ? translate(locale, "door.checking") : translate(locale, "door.checkIn")}
            </Button>
          </form>
          <p className="mt-2 text-xs text-gray-500">{translate(locale, "door.codeHint")}</p>

          {cameraSupported && (
            <div className="mt-4">
              {cameraOn ? (
                <QrScanner
                  locale={locale}
                  paused={submitting || state?.kind === "payment_due"}
                  onDetect={handleScan}
                  onClose={() => setCameraOn(false)}
                />
              ) : (
                <Button variant="outline" size="sm" type="button" onClick={() => setCameraOn(true)}>
                  {translate(locale, "door.scanWithCamera")}
                </Button>
              )}
            </div>
          )}
        </section>

        {state && (
          <ResultCard
            locale={locale}
            state={state}
            money={money}
            actionError={actionError}
            undoing={undoing}
            onUndo={handleUndo}
            paying={paying}
            method={method}
            setMethod={setMethod}
            amount={amount}
            setAmount={setAmount}
            checkInAfterPayment={checkInAfterPayment}
            setCheckInAfterPayment={setCheckInAfterPayment}
            onCollect={handleCollect}
            onCheckInNow={(submitted) => void submit(submitted)}
            onDismiss={() => {
              setState(null);
              setActionError(null);
              focusInput();
            }}
          />
        )}
      </div>

      {/* Guest list */}
      <section className="rounded-[2rem] border border-gray-200 bg-white shadow-lg shadow-gray-100">
        <div className="flex flex-col gap-4 border-b border-gray-100 px-6 py-5">
          <div className="flex items-center gap-2">
            <UsersIcon className="h-5 w-5 text-gray-500" />
            <h2 className="text-lg font-semibold text-gray-950">{translate(locale, "door.guestsTitle")}</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={translate(locale, "door.searchPlaceholder")}
                className="block w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as GuestStatusFilter)}
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
            >
              {STATUS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {translate(locale, f.label)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {guestsError && <p className="mx-6 mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{guestsError}</p>}

        {visibleGuests.length === 0 && !guestsLoading ? (
          <p className="px-6 py-12 text-center text-sm text-gray-500">{translate(locale, "door.noGuests")}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visibleGuests.map((guest, index) => (
              <li
                key={guest.ticketId ?? guest.ticketCode ?? `guest-${index}`}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-gray-900">
                    {guest.holderName ?? translate(locale, "door.unnamedGuest")}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
                    {guest.ticketCode && <span className="font-mono">{guest.ticketCode}</span>}
                    {guest.ticketTypeName && <span>• {guest.ticketTypeName}</span>}
                    {guest.bookingRef && <span>• {guest.bookingRef}</span>}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Badge variant={PAYMENT_VARIANTS[guest.paymentStatus]}>
                      {translate(locale, PAYMENT_LABELS[guest.paymentStatus])}
                      {guest.paymentStatus === "unpaid" && guest.chargedPriceCents !== null
                        ? ` • ${money(guest.chargedPriceCents, guest.currency)}`
                        : ""}
                    </Badge>
                    {guest.checkedInAt ? (
                      <Badge variant="checkedIn">
                        {translate(locale, "door.checkedInAt")} {formatTime(guest.checkedInAt)}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">{translate(locale, "door.notCheckedIn")}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {!guest.checkedInAt && guest.ticketCode && (
                    <Button size="sm" onClick={() => checkInGuest(guest)} disabled={submitting}>
                      {guest.paymentStatus === "unpaid"
                        ? translate(locale, "door.checkInAndPay")
                        : translate(locale, "door.checkIn")}
                    </Button>
                  )}
                  {guest.checkedInAt && guest.checkinId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleUndo(guest.checkinId!, guest.holderName)}
                      disabled={undoing}
                    >
                      {translate(locale, "door.undo")}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 text-sm text-gray-500">
          <span>
            {visibleGuests.length} {translate(locale, "door.guestsShown")}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => void loadGuests()} disabled={guestsLoading}>
              {guestsLoading ? translate(locale, "common.loading") : translate(locale, "door.refresh")}
            </Button>
            {hasMore && nextCursor && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void loadGuests({ append: true, cursor: nextCursor })}
                disabled={guestsLoading}
              >
                {translate(locale, "door.loadMore")}
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function ResultCard({
  locale,
  state,
  money,
  actionError,
  undoing,
  onUndo,
  paying,
  method,
  setMethod,
  amount,
  setAmount,
  checkInAfterPayment,
  setCheckInAfterPayment,
  onCollect,
  onCheckInNow,
  onDismiss,
}: {
  locale: Locale;
  state: DoorState;
  money: (cents: number | null, currency?: string | null) => string;
  actionError: string | null;
  undoing: boolean;
  onUndo: (checkinId: string, holderName: string | null) => void;
  paying: boolean;
  method: "cash" | "card_terminal";
  setMethod: (m: "cash" | "card_terminal") => void;
  amount: string;
  setAmount: (v: string) => void;
  checkInAfterPayment: boolean;
  setCheckInAfterPayment: (v: boolean) => void;
  onCollect: (outcome: CheckinOutcome, submitted: Submitted) => void;
  onCheckInNow: (submitted: Submitted) => void;
  onDismiss: () => void;
}) {
  const tone =
    state.kind === "checked_in"
      ? "border-emerald-300 bg-emerald-50"
      : state.kind === "payment_due" || state.kind === "paid"
        ? "border-amber-300 bg-amber-50"
        : state.kind === "undone"
          ? "border-gray-300 bg-gray-50"
          : state.refusal.kind === "already_checked_in"
            ? "border-sky-300 bg-sky-50"
            : "border-red-300 bg-red-50";

  let heading: string;
  let body: ReactNode = null;

  if (state.kind === "undone") {
    heading = translate(locale, "door.result.undone");
    body = state.holderName ? <p className="text-sm text-gray-700">{state.holderName}</p> : null;
  } else if (state.kind === "refused") {
    const r = state.refusal;
    const headings: Record<CheckinRefusal["kind"], TranslationKey> = {
      already_checked_in: "door.result.alreadyCheckedIn",
      wrong_event: "door.result.wrongEvent",
      not_found: "door.result.notFound",
      released: "door.result.released",
      forbidden: "door.result.forbidden",
      error: "door.result.error",
    };
    heading = translate(locale, headings[r.kind]);
    body = (
      <div className="space-y-1 text-sm text-gray-700">
        {r.holderName && <p className="font-medium">{r.holderName}</p>}
        {r.kind === "already_checked_in" && r.checkedInAt && (
          <p>
            {translate(locale, "door.result.alreadyCheckedInAt")} {formatDateTime(r.checkedInAt)}
          </p>
        )}
        {r.kind === "wrong_event" && (
          <p>
            {translate(locale, "door.result.wrongEventFor")} {r.otherEventTitle ?? "—"}
          </p>
        )}
        {r.kind === "released" && <p>{translate(locale, "door.result.releasedHint")}</p>}
        {r.kind === "error" && <p>{r.error}</p>}
        <p className="break-all font-mono text-xs text-gray-500">{state.code.display}</p>
      </div>
    );
  } else {
    const { outcome } = state;
    const t = outcome.ticket;
    heading =
      state.kind === "checked_in"
        ? translate(locale, "door.result.checkedIn")
        : state.kind === "paid"
          ? translate(locale, "door.result.paid")
          : translate(locale, "door.result.paymentDue");
    body = (
      <div className="space-y-3">
        <div className="text-sm text-gray-700">
          <p className="text-lg font-semibold text-gray-950">{t.holderName ?? translate(locale, "door.unnamedGuest")}</p>
          <p>
            {[t.ticketTypeName, t.ticketCode].filter(Boolean).join(" • ")}
          </p>
          {outcome.reservation?.ticketsTotal != null && (
            <p className="mt-1">
              {translate(locale, "door.result.booking")} {outcome.reservation.bookingRef ?? ""}:{" "}
              {outcome.reservation.ticketsCheckedIn ?? 0}/{outcome.reservation.ticketsTotal}{" "}
              {translate(locale, "door.result.ticketsIn")}
            </p>
          )}
          {state.kind === "checked_in" && t.checkedInAt && (
            <p className="mt-1 text-xs text-gray-500">{formatDateTime(t.checkedInAt)}</p>
          )}
        </div>

        {state.kind === "payment_due" && (
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-white p-4">
            <p className="text-sm font-medium text-gray-900">
              {translate(locale, "door.amountDue")}: {money(t.chargedPriceCents, t.currency)}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-gray-700">{translate(locale, "door.method")}</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as "cash" | "card_terminal")}
                  className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="cash">{translate(locale, "door.method.cash")}</option>
                  <option value="card_terminal">{translate(locale, "door.method.card")}</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium text-gray-700">{translate(locale, "door.amountCollected")}</span>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="decimal"
                  className="block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={checkInAfterPayment}
                onChange={(e) => setCheckInAfterPayment(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              {translate(locale, "door.checkInAfterPayment")}
            </label>
            <Button onClick={() => onCollect(outcome, state.code)} disabled={paying || !amount.trim()}>
              {paying ? translate(locale, "common.saving") : translate(locale, "door.collect")}
            </Button>
          </div>
        )}

        {state.kind === "paid" && (
          <Button onClick={() => onCheckInNow(state.code)}>{translate(locale, "door.checkInNow")}</Button>
        )}

        {state.kind === "checked_in" && outcome.checkinId && (
          <Button variant="outline" size="sm" onClick={() => onUndo(outcome.checkinId!, t.holderName)} disabled={undoing}>
            {undoing ? translate(locale, "common.loading") : translate(locale, "door.undo")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <section className={`rounded-[2rem] border-2 p-6 shadow-lg shadow-gray-100 ${tone}`} aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-semibold text-gray-950">{heading}</h3>
        <button type="button" onClick={onDismiss} className="text-sm font-medium text-gray-500 hover:text-gray-800">
          {translate(locale, "door.next")}
        </button>
      </div>
      <div className="mt-3">{body}</div>
      {actionError && <p className="mt-3 text-sm text-red-700">{actionError}</p>}
    </section>
  );
}
