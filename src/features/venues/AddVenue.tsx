"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Input, Select } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { createVenue } from "./actions";
import { AddressSearch } from "./AddressSearch";
import { useErrorText } from "./feedback";
import type { PickedAddress } from "./places";
import { VENUE_CATEGORIES } from "./types";

type Manual = { addressLine1: string; postalCode: string; city: string; countryCode: string };

/** "+ Add a venue" button and modal (route 82). */
export function AddVenue() {
  const t = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("club");
  const [capacity, setCapacity] = useState("");
  const [picked, setPicked] = useState<PickedAddress | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manual, setManual] = useState<Manual>({ addressLine1: "", postalCode: "", city: "", countryCode: "FR" });
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const cap = capacity.trim() ? Number(capacity) : null;
  const capBad = cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > 100_000);
  const hasAddress = manualMode ? !!(manual.addressLine1.trim() && manual.city.trim()) : !!picked;
  const valid = !!name.trim() && hasAddress && !capBad;

  function reset() {
    setName("");
    setType("club");
    setCapacity("");
    setPicked(null);
    setManualMode(false);
    setManual({ addressLine1: "", postalCode: "", city: "", countryCode: "FR" });
    setTried(false);
  }

  async function submit() {
    setTried(true);
    if (!valid) return;
    setBusy(true);
    const address = manualMode
      ? { addressLine1: manual.addressLine1.trim(), postalCode: manual.postalCode.trim() || null, city: manual.city.trim(), area: null, region: null, countryCode: manual.countryCode, lat: null, lng: null, googlePlaceId: null }
      : { addressLine1: picked!.addressLine1 ?? picked!.formatted, postalCode: picked!.postalCode, city: picked!.city, area: picked!.area, region: picked!.region, countryCode: picked!.countryCode, lat: picked!.lat, lng: picked!.lng, googlePlaceId: picked!.placeId };
    const r = await createVenue({ name: name.trim(), venueType: type, capacity: cap, ...address });
    setBusy(false);
    if (!r.ok) {
      toast(errorText(r), "danger");
      return;
    }
    toast(t("venueAdded"), "success");
    setOpen(false);
    reset();
    if (r.data.id) router.push(`/workspace/venues/${r.data.id}/edit`);
    else router.refresh();
  }

  return (
    <>
      <Button size="lg" icon={<Plus size={18} />} onClick={() => setOpen(true)}>
        {t("addVenue")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("addVenueTitle")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {c("cancel")}
            </Button>
            <Button loading={busy} onClick={() => void submit()}>
              {t("addVenueSubmit")}
            </Button>
          </>
        }
      >
        <Input label={t("venueName")} required value={name} maxLength={200} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? c("errorRequired") : undefined} />
        <Select label={t("category")} value={type} onChange={(e) => setType(e.target.value)}>
          {VENUE_CATEGORIES.map((k) => (
            <option key={k} value={k}>
              {t(`cat_${k}`)}
            </option>
          ))}
        </Select>
        {manualMode ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input fieldClassName="sm:col-span-2" label={t("street")} required value={manual.addressLine1} onChange={(e) => setManual({ ...manual, addressLine1: e.target.value })} error={tried && !manual.addressLine1.trim() ? c("errorRequired") : undefined} />
            <Input label={t("postalCode")} value={manual.postalCode} onChange={(e) => setManual({ ...manual, postalCode: e.target.value })} />
            <Input label={t("city")} required value={manual.city} onChange={(e) => setManual({ ...manual, city: e.target.value })} error={tried && !manual.city.trim() ? c("errorRequired") : undefined} />
            <Select fieldClassName="sm:col-span-2" label={t("country")} value={manual.countryCode} onChange={(e) => setManual({ ...manual, countryCode: e.target.value })}>
              <option value="FR">{t("countryFR")}</option>
              <option value="MA">{t("countryMA")}</option>
              <option value="BE">{t("countryBE")}</option>
              <option value="CH">{t("countryCH")}</option>
            </Select>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <AddressSearch label={`${t("address")} *`} onPick={setPicked} onUnavailable={() => setManualMode(true)} />
            {picked ? <p className="m-0 text-xs font-bold text-success">{[picked.addressLine1, picked.postalCode, picked.city].filter(Boolean).join(", ")}</p> : tried ? <p role="alert" className="m-0 text-xs font-bold text-danger">{t("addressPick")}</p> : null}
          </div>
        )}
        <button type="button" className="self-start border-none bg-transparent p-0 text-[13px] font-extrabold text-brand-ink" onClick={() => setManualMode((m) => !m)}>
          {manualMode ? t("addressUseSearch") : t("addressManual")}
        </button>
        <Input label={t("capacity")} inputMode="numeric" placeholder="300" value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/[^\d]/g, ""))} error={capBad ? t("errCapacity") : undefined} />
      </Modal>
    </>
  );
}
