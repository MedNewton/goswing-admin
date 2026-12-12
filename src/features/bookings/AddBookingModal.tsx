"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatMoney } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Field, Input, Select } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Checkbox, ChoiceCards } from "@/ui/Toggle";
import { Notice } from "@/ui/States";
import { useToast } from "@/ui/Toast";
import { addBooking, ticketTypesFor } from "./actions";
import type { TicketTypeOption } from "./types";

type Option = "single" | "duo" | "student" | "groupPack";
type Pay = "free" | "payAtVenue";

const ERR: Record<string, "errSoldOut" | "errTierUnavailable" | "errOptionUnavailable" | "errPayAtVenueOff" | "errMaxPerOrder" | "errBanned" | "errEventEnded"> = {
  sold_out: "errSoldOut",
  ticket_type_unavailable: "errTierUnavailable",
  option_not_available: "errOptionUnavailable",
  pay_at_venue_disabled: "errPayAtVenueOff",
  max_per_order: "errMaxPerOrder",
  guest_banned: "errBanned",
  event_ended: "errEventEnded",
};

/** "+ Add a booking" (route 311). Test mode: free (guest list / comp) or pay at the venue only. */
export function AddBookingButton({ events, timeZone, defaultEventId }: { events: { id: string; title: string; startsAt: string }[]; timeZone: string; defaultEventId?: string }) {
  const t = useT("wsBookings");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [eventId, setEventId] = useState(defaultEventId && events.some((e) => e.id === defaultEventId) ? defaultEventId : (events[0]?.id ?? ""));
  const [tiers, setTiers] = useState<TicketTypeOption[] | null>(null);
  const [payAtVenue, setPayAtVenue] = useState(false);
  const [tierErr, setTierErr] = useState(false);
  const [tierId, setTierId] = useState("");
  const [option, setOption] = useState<Option>("single");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [qty, setQty] = useState(1);
  const [pay, setPay] = useState<Pay>("free");
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (!open || !eventId) return;
    let live = true;
    setTiers(null);
    setTierErr(false);
    void ticketTypesFor(eventId).then((r) => {
      if (!live) return;
      if (!r.ok) {
        setTierErr(true);
        setTiers([]);
        return;
      }
      setTiers(r.data.tiers);
      setPayAtVenue(r.data.payAtVenueEnabled);
      const firstOk = r.data.tiers.find((x) => x.isOnSale !== false && x.seatsAvailable !== 0) ?? r.data.tiers[0];
      setTierId(firstOk?.id ?? "");
      setOption("single");
    });
    return () => {
      live = false;
    };
  }, [open, eventId]);

  useEffect(() => {
    if (!payAtVenue && pay === "payAtVenue") setPay("free");
  }, [payAtVenue, pay]);

  const tier = tiers?.find((x) => x.id === tierId) ?? null;
  const groupSize = option === "duo" ? 2 : option === "groupPack" ? (tier?.groupPackSize ?? 1) : 1;
  const guests = qty * groupSize;
  const emailOk = email.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameErr = tried && name.trim() === "";
  const emailErr = tried && (!emailOk || (sendEmail && email.trim() === ""));

  function reset() {
    setName("");
    setEmail("");
    setPhone("");
    setQty(1);
    setTried(false);
  }

  async function submit() {
    setTried(true);
    if (!tier || name.trim() === "" || !emailOk || (sendEmail && email.trim() === "")) return;
    setBusy(true);
    const r = await addBooking({
      eventId,
      ticketTypeId: tier.id,
      option,
      quantity: qty,
      guest: { name: name.trim(), email: email.trim() || null, phone: phone.trim() || null },
      paymentMode: pay,
      sendTicketEmail: sendEmail,
    });
    setBusy(false);
    if (!r.ok) {
      const key = ERR[r.code];
      toast(r.code === "missing" ? t("addUnavailable") : key ? t(key) : t("errGeneric"), "danger");
      return;
    }
    toast(t("added"), "success");
    setOpen(false);
    reset();
    router.push(`/workspace/bookings/${r.data.id}`);
  }

  const options: { value: Option; label: string; show: boolean }[] = [
    { value: "single", label: t("who_single"), show: true },
    { value: "duo", label: t("who_duo"), show: !!tier?.duo },
    { value: "student", label: t("who_student"), show: !!tier?.student },
    { value: "groupPack", label: t("who_group", { n: tier?.groupPackSize ?? 0 }), show: !!tier?.groupPackSize },
  ];

  return (
    <>
      <Button icon={<Plus size={16} strokeWidth={2.8} aria-hidden />} onClick={() => setOpen(true)} disabled={events.length === 0} title={events.length === 0 ? t("addNoEvents") : undefined}>
        {t("addBooking")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        closeLabel={tc("close")}
        size="md"
        title={t("addTitle")}
        sub={t("addSub")}
        footer={
          <>
            <span className="mr-auto text-[13px] font-bold text-muted">{t("addGuests", { count: guests })}</span>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button loading={busy} disabled={!tier} onClick={() => void submit()}>
              {t("addCta")}
            </Button>
          </>
        }
      >
        <Select label={t("addEvent")} value={eventId} onChange={(e) => setEventId(e.target.value)}>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {formatDate(e.startsAt, "day", locale, timeZone)}
            </option>
          ))}
        </Select>
        {tierErr ? <Notice tone="warning">{t("addTiersError")}</Notice> : null}
        <Select label={t("addTicketType")} value={tierId} onChange={(e) => { setTierId(e.target.value); setOption("single"); }} disabled={!tiers || tiers.length === 0}>
          {tiers === null ? <option value="">{t("loading")}</option> : null}
          {tiers?.length === 0 && !tierErr ? <option value="">{t("addNoTiers")}</option> : null}
          {tiers?.map((x) => {
            const off = x.isOnSale === false || x.seatsAvailable === 0;
            return (
              <option key={x.id} value={x.id} disabled={off}>
                {x.name} · {x.isFree ? tc("free") : formatMoney(x.priceCents, x.currency, locale)}
                {x.seatsAvailable === 0 ? ` · ${t("soldOut")}` : x.isOnSale === false ? ` · ${t("notOnSale")}` : ""}
              </option>
            );
          })}
        </Select>
        {options.filter((o) => o.show).length > 1 ? (
          <Field label={t("addWho")}>
            <div className="flex flex-wrap gap-2">
              {options
                .filter((o) => o.show)
                .map((o) => (
                  <Chip key={o.value} variant="soft" on={option === o.value} onClick={() => setOption(o.value)}>
                    {o.label}
                  </Chip>
                ))}
            </div>
          </Field>
        ) : null}
        <Input label={t("addGuestName")} required value={name} onChange={(e) => setName(e.target.value)} maxLength={80} error={nameErr ? tc("errorRequired") : undefined} autoComplete="off" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label={t("addEmail")} type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={emailErr ? tc("errorEmail") : undefined} autoComplete="off" />
          <Input label={t("addPhone")} type="tel" optional={tc("optional")} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} autoComplete="off" />
        </div>
        <Select label={t("addQuantity")} value={String(qty)} onChange={(e) => setQty(Number(e.target.value))} fieldClassName="sm:max-w-[200px]">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <ChoiceCards<Pay>
          label={t("addPayment")}
          value={pay}
          onChange={setPay}
          options={[
            { value: "free", title: t("pay_free"), description: t("pay_freeSub") },
            { value: "payAtVenue", title: t("pay_venue"), description: payAtVenue ? t("pay_venueSub") : t("pay_venueOff"), disabled: !payAtVenue },
          ]}
        />
        <Checkbox checked={sendEmail} onChange={setSendEmail} label={t("addSendEmail")} description={t("addSendEmailSub")} />
      </Modal>
    </>
  );
}
