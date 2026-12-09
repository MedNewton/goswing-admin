"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatRelative } from "@/i18n/format";
import { Button, Spinner } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { connectGoogle, disconnectGoogle, syncGoogle } from "../actions";
import { AddressSearch } from "../AddressSearch";
import { useErrorText } from "../feedback";
import type { AdminVenue } from "../types";

type Google = NonNullable<AdminVenue["google"]>;

/**
 * Venue edit › Contact: Google Business Profile (routes 289–291, owner/admin).
 * Connected: last sync, "Sync now", "Disconnect". Not connected: pick the
 * Google place (defaults to the one saved with the address) and connect.
 */
export function GoogleCard({ venueId, googlePlaceId, initial }: { venueId: string; googlePlaceId: string | null; initial: AdminVenue["google"] }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const baseError = useErrorText();
  const router = useRouter();
  const [g, setG] = useState<Google>(initial ?? { connected: false, syncedAt: null, lastSyncStatus: null });
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [place, setPlace] = useState<{ id: string; label: string | null } | null>(googlePlaceId ? { id: googlePlaceId, label: null } : null);
  const [searching, setSearching] = useState(!googlePlaceId);

  const errorText = (r: { code: string }) => {
    switch (r.code) {
      case "google_sync_disabled":
        return t("googleErrDisabled");
      case "google_sync_failed":
        return t("googleErrFailed");
      case "rate_limited":
        return t("googleErrRateLimited");
      case "google_not_connected":
        return t("googleErrNotConnected");
      case "google_place_not_found":
        return t("googleErrPlaceNotFound");
      case "google_place_in_use":
        return t("googleErrPlaceInUse");
      case "not_found":
        return t("googleErrVenueGone");
      default:
        return baseError(r);
    }
  };

  const syncedText = (n: number | null) => (n && n > 0 ? t("googleSyncedReviews", { count: n, n }) : t("googleSyncedOk"));

  async function connect() {
    if (!place) return;
    setBusy("connect");
    const r = await connectGoogle(venueId, place.id);
    setBusy(null);
    if (!r.ok) return toast(errorText(r), "danger");
    setG({ connected: true, syncedAt: r.data.syncedAt, lastSyncStatus: r.data.syncedAt ? "ok" : null });
    toast(t("googleConnectedToast"), "success");
    router.refresh();
  }

  async function sync() {
    setBusy("sync");
    const r = await syncGoogle(venueId);
    setBusy(null);
    if (!r.ok) {
      if (r.code === "google_not_connected") setG((x) => ({ ...x, connected: false }));
      if (r.code === "google_sync_failed") setG((x) => ({ ...x, lastSyncStatus: "failed" }));
      return toast(errorText(r), "danger");
    }
    setG((x) => ({ ...x, syncedAt: r.data.syncedAt ?? new Date().toISOString(), lastSyncStatus: "ok" }));
    toast(syncedText(r.data.newReviews), "success");
    router.refresh();
  }

  async function disconnect() {
    setBusy("disconnect");
    const r = await disconnectGoogle(venueId);
    setBusy(null);
    setConfirm(false);
    if (!r.ok) return toast(errorText(r), "danger");
    setG({ connected: false, syncedAt: null, lastSyncStatus: null });
    setSearching(!place);
    toast(t("googleDisconnected"), "success");
    router.refresh();
  }

  return (
    <>
      {g.connected ? (
        <div className="flex flex-wrap items-center gap-3.5 rounded-panel bg-success-soft p-4">
          <span className="flex min-w-0 flex-[1_1_260px] flex-col gap-0.5">
            <strong className="text-[15px] font-extrabold text-success">{t("googleConnectedTitle")}</strong>
            <span className="text-[13px] text-success">{g.syncedAt ? t("googleSyncInfoWhen", { when: formatRelative(g.syncedAt, locale) }) : t("googleSyncInfo")}</span>
            {g.lastSyncStatus === "failed" ? <span className="text-[13px] font-bold text-warning">{t("googleLastFailed")}</span> : null}
          </span>
          <span className="flex flex-wrap items-center gap-1">
            <button type="button" aria-busy={busy === "sync" || undefined} disabled={busy !== null} onClick={sync} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 text-sm font-extrabold text-success hover:bg-bg disabled:cursor-not-allowed disabled:opacity-60">
              {busy === "sync" ? <Spinner /> : null}
              {t("googleSyncNow")}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => setConfirm(true)} className="inline-flex h-11 items-center whitespace-nowrap rounded-full px-4 text-sm font-extrabold text-danger hover:bg-white/60 disabled:cursor-not-allowed disabled:opacity-60">
              {t("googleDisconnect")}
            </button>
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-panel bg-bg p-4">
          <span className="flex min-w-0 flex-col gap-0.5">
            <strong className="text-[15px] font-extrabold text-ink">{t("googleNotConnectedTitle")}</strong>
            <span className="text-[13px] text-muted">{t("googleNotConnectedBody")}</span>
          </span>
          {searching ? (
            <AddressSearch id={`google-place-${venueId}`} label={t("googleSearchPlace")} placeholder={t("googleSearchPh")} onPick={(a) => setPlace({ id: a.placeId, label: a.formatted })} />
          ) : (
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-2">
              <span className="min-w-0 truncate">{place?.label ?? t("googleUseAddressPlace")}</span>
              <button type="button" onClick={() => setSearching(true)} className="shrink-0 font-extrabold text-brand-ink">
                {t("googleOtherPlace")}
              </button>
            </span>
          )}
          <Button className="self-start" loading={busy === "connect"} disabled={!place || busy !== null} onClick={connect}>
            {t("googleConnect")}
          </Button>
        </div>
      )}

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        tone="danger"
        size="sm"
        title={t("googleDisconnectTitle")}
        sub={t("googleDisconnectSub")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              {c("cancel")}
            </Button>
            <Button variant="danger" loading={busy === "disconnect"} onClick={disconnect}>
              {t("googleDisconnect")}
            </Button>
          </>
        }
      />
    </>
  );
}
