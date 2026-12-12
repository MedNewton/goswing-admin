"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Ticket } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatMoney } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Input, Select } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import { checkInByCode } from "./actions";

export type PickerEvent = { id: string; title: string; when: string; group: "tonight" | "upcoming" | "past" };

/** Event picker: "All events tonight", then Tonight / Upcoming / Past groups. */
export function EventPicker({ value, events, tab }: { value: string; events: PickerEvent[]; tab: string }) {
  const t = useT("wsDoor");
  const router = useRouter();
  const [pending, start] = useTransition();
  const groups: PickerEvent["group"][] = ["tonight", "upcoming", "past"];
  const anyTonight = events.some((e) => e.group === "tonight");
  return (
    <Select
      label={t("pickEvent")}
      fieldClassName="min-w-0 max-w-[420px] flex-1"
      value={value}
      disabled={pending}
      onChange={(e) => {
        const p = new URLSearchParams();
        p.set("event", e.target.value);
        if (tab !== "guests") p.set("tab", tab);
        start(() => router.push(`/workspace/door?${p.toString()}`));
      }}
    >
      {anyTonight ? <option value="tonight">{t("allTonight")}</option> : null}
      {groups.map((g) => {
        const list = events.filter((e) => e.group === g);
        if (list.length === 0) return null;
        return (
          <optgroup key={g} label={t(`group_${g}`)}>
            {list.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title} · {e.when}
              </option>
            ))}
          </optgroup>
        );
      })}
    </Select>
  );
}

/** Refreshes the server data every `seconds` while the tab is visible. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);
  return null;
}

/** "Type a ticket code" box: manual check-in without the app scanner. */
export function ManualCheckin({ eventId }: { eventId: string }) {
  const t = useT("wsDoor");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const v = code.trim();
    if (v.length < 3) return;
    setBusy(true);
    const r = await checkInByCode({ eventId, ticketCode: v });
    setBusy(false);
    if (!r.ok) {
      const msg =
        r.code === "not_found"
          ? t("codeUnknown")
          : r.code === "already_checked_in"
            ? t("codeAlready")
            : r.code === "wrong_event"
              ? t("codeWrongEvent")
              : r.code === "released"
                ? t("codeVoided")
                : r.code === "missing"
                  ? t("unavailable")
                  : t("errGeneric");
      toast(msg, "danger");
      return;
    }
    const d = r.data;
    const name = d.holderName ?? t("guest");
    if (d.result === "banned") toast(t("codeBanned", { name }), "danger");
    else if (d.result === "payment_due") toast(t("codeDue", { name, amount: formatMoney(d.dueCents, d.currency ?? "EUR", locale) }), "danger");
    else toast(t("codeIn", { name }), "success");
    setCode("");
    router.refresh();
  }

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Input
        label={t("codeLabel")}
        hint={t("codeHint")}
        fieldClassName="min-w-[220px] flex-1"
        leading={<Ticket size={16} aria-hidden />}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="GS-9A31-002"
        autoComplete="off"
        maxLength={64}
      />
      <Button type="submit" loading={busy} disabled={code.trim().length < 3}>
        {t("checkIn")}
      </Button>
    </form>
  );
}
