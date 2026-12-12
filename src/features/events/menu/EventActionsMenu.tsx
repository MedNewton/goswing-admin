"use client";

import { Ban, ClipboardList, Copy, Eye, MoreHorizontal, Pause, Play, QrCode, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Button, IconButton, Menu, Modal, Notice, Select, Spinner, Textarea, useToast, type MenuItem } from "@/ui";
import { cancelEventAction, cancelPreviewAction, setSalesAction, type CancelPreview } from "../actions";
import { eventCapabilities } from "../status";
import type { EventListItem } from "../types";
import { DuplicateModal } from "./DuplicateModal";
import { ShareModal } from "./ShareModal";
import { useViewAsGuest } from "./ViewAsGuestButton";

export type MenuEvent = Pick<
  EventListItem,
  "id" | "title" | "slug" | "startsAt" | "status" | "displayStatus" | "isGuestEvent" | "canEdit" | "salesPaused" | "venueApprovalStatus"
> & { sharingEnabled?: boolean; hostingVenueName?: string | null };

type Open = null | "share" | "duplicate" | "sales" | "cancel";

/** The event "More" menu (list rows, cards and the event view) with its dialogs. */
export function EventActionsMenu({ event, tz, variant = "icon", showLinks = true, showGuestView = true }: { event: MenuEvent; tz: string; variant?: "icon" | "button"; showLinks?: boolean; showGuestView?: boolean }) {
  const t = useT("wsEvents");
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  const can = eventCapabilities(event);
  const viewAsGuest = useViewAsGuest(event);

  const items: MenuItem[] = [];
  if (showLinks && !event.isGuestEvent) {
    items.push(
      { label: t("menuDoor"), href: `/workspace/door?event=${event.id}`, icon: <ScanLine size={16} aria-hidden /> },
      { label: t("menuBookings"), href: `/workspace/bookings?event=${event.id}`, icon: <ClipboardList size={16} aria-hidden /> },
    );
  }
  if (showGuestView && event.status !== "cancelled") items.push({ label: t("menuViewGuest"), onSelect: () => void viewAsGuest(), icon: <Eye size={16} aria-hidden /> });
  const second: MenuItem[] = [];
  if (can.duplicate) second.push({ label: t("menuDuplicate"), onSelect: () => setOpen("duplicate"), icon: <Copy size={16} aria-hidden /> });
  if (can.share) second.push({ label: t("menuShare"), onSelect: () => setOpen("share"), icon: <QrCode size={16} aria-hidden /> });
  if (can.pause) {
    second.push({
      label: event.salesPaused ? t("menuResume") : t("menuPause"),
      onSelect: () => setOpen("sales"),
      icon: event.salesPaused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />,
      disabled: !can.pauseSupported,
      hint: can.pauseSupported ? undefined : t("soon"),
    });
  }
  if (second.length) {
    if (items.length) items.push({ kind: "divider" });
    items.push(...second);
  }
  if (can.cancel) {
    if (items.length) items.push({ kind: "divider" });
    items.push({ label: t("menuCancel"), onSelect: () => setOpen("cancel"), icon: <Ban size={16} aria-hidden />, danger: true });
  }
  if (!items.length) return null;

  return (
    <>
      <Menu
        label={t("moreFor", { name: event.title })}
        width={250}
        items={items}
        trigger={({ open: isOpen, toggle }) =>
          variant === "icon" ? (
            <IconButton size="sm" aria-label={t("moreFor", { name: event.title })} aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle}>
              <MoreHorizontal size={18} aria-hidden />
            </IconButton>
          ) : (
            <Button variant="secondary" size="lg" icon={<MoreHorizontal size={16} aria-hidden />} aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle}>
              {t("more")}
            </Button>
          )
        }
      />
      {open === "share" ? <ShareModal open onClose={close} event={event} tz={tz} /> : null}
      {open === "duplicate" ? <DuplicateModal open onClose={close} choices={[{ id: event.id, title: event.title, startsAt: event.startsAt }]} initialId={event.id} tz={tz} /> : null}
      {open === "sales" ? <SalesModal onClose={close} eventId={event.id} paused={Boolean(event.salesPaused)} /> : null}
      {open === "cancel" ? <CancelModal onClose={close} event={event} /> : null}
    </>
  );
}

function SalesModal({ onClose, eventId, paused }: { onClose: () => void; eventId: string; paused: boolean }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const confirm = () =>
    start(async () => {
      const r = await setSalesAction(eventId, !paused);
      if (r.ok) {
        toast(r.data.salesPaused ? t("pausedToast") : t("resumedToast"), "success");
        onClose();
        router.refresh();
        return;
      }
      toast(r.code === "missing" ? t("actionMissing") : r.code === "forbidden" ? t("forbidden") : t("actionError"), "danger");
    });
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={paused ? t("resumeTitle") : t("pauseTitle")}
      closeLabel={tc("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button variant={paused ? "primary" : "dark"} loading={pending} onClick={confirm}>
            {paused ? t("resumeConfirm") : t("pauseConfirm")}
          </Button>
        </>
      }
    >
      <p className="m-0 text-sm leading-relaxed text-ink-2">{paused ? t("resumeBody") : t("pauseBody")}</p>
    </Modal>
  );
}

const REASONS = [
  ["artist_cancelled", "reasonArtist"],
  ["venue_issue", "reasonVenue"],
  ["low_sales", "reasonLow"],
  ["weather", "reasonWeather"],
  ["other", "reasonOther"],
] as const;

function CancelModal({ onClose, event }: { onClose: () => void; event: MenuEvent }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const toast = useToast();
  const router = useRouter();
  const [preview, setPreview] = useState<CancelPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [reason, setReason] = useState<string>("artist_cancelled");
  const [message, setMessage] = useState(() => t("cancelMessageDefault", { title: event.title }));
  const [error, setError] = useState<string | null>(null);
  const [key] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`));
  const [pending, start] = useTransition();

  useEffect(() => {
    let alive = true;
    void cancelPreviewAction(event.id).then((r) => {
      if (!alive) return;
      if (r.ok) setPreview(r.data);
      setLoadingPreview(false);
    });
    return () => {
      alive = false;
    };
  }, [event.id]);

  const confirm = () => {
    if (!message.trim()) {
      setError(t("cancelMessageRequired"));
      return;
    }
    setError(null);
    start(async () => {
      const r = await cancelEventAction(event.id, reason, message, key);
      if (r.ok) {
        toast(t("cancelledToast"), "success");
        onClose();
        router.refresh();
        return;
      }
      toast(r.code === "event_live" ? t("cancelLive") : r.code === "forbidden" ? t("forbidden") : r.code === "missing" ? t("actionMissing") : t("actionError"), "danger");
    });
  };

  const venueName = preview?.hostingVenueName ?? event.hostingVenueName ?? null;

  return (
    <Modal
      open
      onClose={onClose}
      tone="danger"
      title={t("cancelTitle")}
      closeLabel={tc("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("cancelKeep")}
          </Button>
          <Button variant="danger" loading={pending} onClick={confirm}>
            {t("cancelConfirm")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {loadingPreview ? (
          <div className="flex h-[76px] items-center justify-center rounded-tile bg-danger-soft">
            <Spinner />
          </div>
        ) : (
          <Notice tone="danger" title={preview ? t("cancelBookings", { count: preview.reservationsCount }) : t("cancelBannerGeneric")}>
            {t("cancelBannerSub")}
            {venueName ? ` ${t("cancelVenueNote", { venue: venueName })}` : null}
          </Notice>
        )}
        <Select label={t("cancelReason")} value={reason} onChange={(e) => setReason(e.target.value)}>
          {REASONS.map(([v, k]) => (
            <option key={v} value={v}>
              {t(k)}
            </option>
          ))}
        </Select>
        <Textarea label={t("cancelMessage")} value={message} maxLength={2000} error={error ?? undefined} onChange={(e) => setMessage(e.target.value)} required />
      </div>
    </Modal>
  );
}
