"use client";

import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button, Checkbox, Field, Input, Modal, Notice, Select, useToast } from "@/ui";
import { duplicateEventAction } from "../actions";
import { isoToZonedDate, isoToZonedTime, zonedInputToIso } from "../time";

export type DuplicateChoice = { id: string; title: string; startsAt: string };

const PARTS = ["tickets", "music", "media", "team"] as const;
type Part = (typeof PARTS)[number];
const PART_KEY: Record<Part, "dupTickets" | "dupMusic" | "dupMedia" | "dupTeam"> = { tickets: "dupTickets", music: "dupMusic", media: "dupMedia", team: "dupTeam" };

/** Duplicate an event as a new draft (route 267). Without the route, the form opens prefilled from the original. */
export function DuplicateModal({ open, onClose, choices, initialId, tz }: { open: boolean; onClose: () => void; choices: DuplicateChoice[]; initialId?: string; tz: string }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [sourceId, setSourceId] = useState(initialId ?? choices[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [copy, setCopy] = useState<Record<Part, boolean>>({ tickets: true, music: true, media: true, team: false });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const source = choices.find((c) => c.id === sourceId) ?? null;
  const today = isoToZonedDate(new Date().toISOString(), tz);

  const submit = () => {
    if (!source) return;
    if (!date || date < today) {
      setError(t("dupDateRequired"));
      return;
    }
    setError(null);
    const time = isoToZonedTime(source.startsAt, tz) || "22:00";
    const startsAt = zonedInputToIso(`${date}T${time}`, tz);
    if (!startsAt) {
      setError(t("dupDateRequired"));
      return;
    }
    const parts = PARTS.filter((p) => copy[p]);
    start(async () => {
      const r = await duplicateEventAction(source.id, startsAt, parts);
      if (r.ok) {
        toast(t("dupDone"), "success");
        onClose();
        router.push(`/workspace/events/${r.data.eventId}/edit`);
        return;
      }
      if (r.code === "missing") {
        onClose();
        const qs = new URLSearchParams({ duplicate: source.id, date, copy: parts.join(",") });
        router.push(`/workspace/events/new?${qs.toString()}`);
        return;
      }
      toast(r.code === "forbidden" ? t("forbidden") : t("actionError"), "danger");
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("dupTitle")}
      sub={t("dupSub")}
      closeLabel={tc("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button icon={<Copy size={16} aria-hidden />} loading={pending} disabled={!source} onClick={submit}>
            {t("dupSubmit")}
          </Button>
        </>
      }
    >
      {choices.length === 0 ? (
        <Notice tone="info">{t("dupNone")}</Notice>
      ) : (
        <div className="flex flex-col gap-4">
          {choices.length > 1 || !initialId ? (
            <Select label={t("dupEvent")} value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} · {formatDate(c.startsAt, "dayShort", locale, tz)}
                </option>
              ))}
            </Select>
          ) : source ? (
            <div className="rounded-tile bg-bg px-3.5 py-3">
              <div className="truncate text-sm font-extrabold text-ink">{source.title}</div>
              <div className="text-xs font-semibold text-muted">{formatDate(source.startsAt, "dayTime", locale, tz)}</div>
            </div>
          ) : null}
          <Input
            type="date"
            label={t("dupDate")}
            hint={t("dupDateHint")}
            min={today}
            value={date}
            error={error ?? undefined}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <Field label={t("dupWhat")} hint={t("dupWhatHint")}>
            <div className="flex flex-col gap-1">
              {PARTS.map((p) => (
                <Checkbox key={p} checked={copy[p]} onChange={(v) => setCopy((c) => ({ ...c, [p]: v }))} label={t(PART_KEY[p])} />
              ))}
            </div>
          </Field>
        </div>
      )}
    </Modal>
  );
}
