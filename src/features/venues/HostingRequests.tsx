"use client";

/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Select, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { Checkbox } from "@/ui/Toggle";
import { approveHosting, declineHosting } from "./actions";
import { useErrorText } from "./feedback";
import type { HostingRequest } from "./types";

const REASONS = ["date_not_available", "not_a_fit", "capacity_too_large", "other"] as const;

/** Incoming hosting requests with Approve / Decline (routes 277 / 278). */
export function HostingRequestList({ requests, timeZone }: { requests: HostingRequest[]; timeZone: string }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const [approving, setApproving] = useState<HostingRequest | null>(null);
  const [declining, setDeclining] = useState<HostingRequest | null>(null);
  const [opts, setOpts] = useState({ useVenueDoorTeam: true, showOnVenuePage: true, shareRevenue: false });
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("date_not_available");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const meta = (r: HostingRequest) =>
    [r.organizerName, r.startsAt ? `${formatDate(r.startsAt, "day", locale, timeZone)} · ${formatDate(r.startsAt, "time", locale, timeZone)}` : null, r.venueName].filter(Boolean).join(" · ");
  const titleOf = (r: HostingRequest) => r.eventTitle ?? t("hostNewEvent");

  function openApprove(r: HostingRequest) {
    setOpts({ useVenueDoorTeam: true, showOnVenuePage: true, shareRevenue: false });
    setMessage("");
    setApproving(r);
  }
  function openDecline(r: HostingRequest) {
    setReason("date_not_available");
    setMessage("");
    setTried(false);
    setDeclining(r);
  }

  async function approve() {
    if (!approving) return;
    setBusy(true);
    const r = await approveHosting(approving.id, { ...opts, message });
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    toast(t("hostApproved"), "success");
    setApproving(null);
    router.refresh();
  }

  async function decline() {
    if (!declining) return;
    setTried(true);
    if (!message.trim()) return;
    setBusy(true);
    const r = await declineHosting(declining.id, reason, message);
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    toast(t("hostDeclined"), "success");
    setDeclining(null);
    router.refresh();
  }

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {requests.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3.5 rounded-[20px] bg-bg p-3.5">
            {r.heroImageUrl ? <img src={r.heroImageUrl} alt="" className="size-14 shrink-0 rounded-tile object-cover" /> : <span aria-hidden className="art-stripes size-14 shrink-0 rounded-tile" />}
            <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
              <span className="truncate text-[15px] font-extrabold text-ink">{titleOf(r)}</span>
              <span className="text-[13px] text-muted">{meta(r)}</span>
              {r.expectedGuests ? <span className="text-xs font-bold text-muted">{t("hostExpected", { count: r.expectedGuests })}</span> : null}
            </span>
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => openDecline(r)}>
                {t("decline")}
              </Button>
              <Button onClick={() => openApprove(r)}>{t("approve")}</Button>
            </span>
          </li>
        ))}
      </ul>

      <Modal
        open={approving !== null}
        onClose={() => setApproving(null)}
        title={t("approveTitle")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setApproving(null)}>
              {c("cancel")}
            </Button>
            <Button loading={busy} onClick={() => void approve()}>
              {t("approve")}
            </Button>
          </>
        }
      >
        {approving ? (
          <>
            <p className="m-0 text-sm font-extrabold text-ink">
              {titleOf(approving)} · {meta(approving)}
            </p>
            {approving.message ? <p className="m-0 rounded-tile bg-bg p-3 text-sm leading-relaxed text-ink-3">“{approving.message}”</p> : null}
            <div className="flex flex-col gap-3">
              <Checkbox checked={opts.useVenueDoorTeam} onChange={(v) => setOpts({ ...opts, useVenueDoorTeam: v })} label={t("hostOptDoor")} />
              <Checkbox checked={opts.showOnVenuePage} onChange={(v) => setOpts({ ...opts, showOnVenuePage: v })} label={t("hostOptShow")} />
              <Checkbox checked={opts.shareRevenue} onChange={(v) => setOpts({ ...opts, shareRevenue: v })} label={t("hostOptShare")} />
            </div>
            <Textarea label={t("hostMessage")} optional={c("optional")} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
          </>
        ) : null}
      </Modal>

      <Modal
        open={declining !== null}
        onClose={() => setDeclining(null)}
        title={t("declineTitle")}
        tone="danger"
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeclining(null)}>
              {c("cancel")}
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void decline()}>
              {t("decline")}
            </Button>
          </>
        }
      >
        {declining ? <p className="m-0 text-sm font-extrabold text-ink">{titleOf(declining)} · {meta(declining)}</p> : null}
        <Select label={t("declineReason")} value={reason} onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}>
          {REASONS.map((k) => (
            <option key={k} value={k}>
              {k === "other" ? t("reasonOther") : t(`reason_${k}`)}
            </option>
          ))}
        </Select>
        <Textarea label={t("hostMessage")} required maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} error={tried && !message.trim() ? c("errorRequired") : undefined} />
      </Modal>
    </>
  );
}
