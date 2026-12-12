"use client";

import { CalendarClock, Square } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatNumber } from "@/i18n/format";
import { Badge, Button, Card, CardHeader, Input, Modal, Notice, Segmented, cn, useToast } from "@/ui";
import { setSeriesEndAction, stopSeriesAction } from "../actions";
import { reasonKey, seriesErrorKey, seriesSummary } from "../seriesText";
import { FREQ_KEY, STATUS_PILL } from "../status";
import { isoToZonedDate, isoToZonedTime } from "../time";
import type { EventSeries, SeriesResult } from "../types";
import { KV } from "../ui";

const VISIBLE = 8;

/** Event view: the series this date belongs to (route 271), with "change end date" (272) and "stop" (273). */
export function SeriesCard({ series, currentId, canManage, tz }: { series: EventSeries; currentId: string; canManage: boolean; tz: string }) {
  const t = useT("wsEvents");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState<null | "end" | "stop">(null);
  const [showAll, setShowAll] = useState(false);
  const [result, setResult] = useState<{ r: SeriesResult; dates: Map<string, string> } | null>(null);

  const occ = series.occurrences;
  const current = occ.findIndex((o) => o.eventId === currentId);
  const from = occ.length <= VISIBLE ? 0 : Math.min(Math.max(0, current - 2), occ.length - VISIBLE);
  const rows = showAll ? occ : occ.slice(from, from + VISIBLE);
  const freq = t(FREQ_KEY[series.freq]);
  const untilLabel = series.until ? t("seriesUntil", { date: formatDate(`${series.until}T12:00:00Z`, "full", locale, "UTC") }) : t("seriesKeepsRepeating");

  /** After 272 / 273: keep the per-date result on screen, and leave this page if its date was deleted. */
  const done = (r: SeriesResult, toastKey: "seriesEndSaved" | "seriesStoppedToast") => {
    const dates = new Map(occ.map((o) => [o.eventId, `${formatDate(o.startsAt, "day", locale, tz)} · ${isoToZonedTime(o.startsAt, tz)}`]));
    setOpen(null);
    toast(`${t(toastKey)} · ${seriesSummary(t, r)}`, "success");
    if (r.deleted.includes(currentId)) {
      const stay = occ.find((o) => o.eventId !== currentId && !r.deleted.includes(o.eventId));
      router.push(stay ? `/workspace/events/${stay.eventId}` : "/workspace/events");
      return;
    }
    setResult({ r, dates });
    router.refresh();
  };

  return (
    <Card>
      <CardHeader
        title={t("seriesTitle")}
        sub={t("seriesSub", { freq, count: occ.length })}
        actions={series.isStopped ? <Badge tone="neutral">{t("seriesStopped")}</Badge> : null}
      />
      <div className="flex flex-col">
        <KV k={t("seriesEnds")} v={untilLabel} />
      </div>
      {series.isStopped ? <Notice tone="info">{t("seriesStoppedNote")}</Notice> : null}

      {result ? <ResultNotice result={result} /> : null}

      {occ.length ? (
        <ul aria-label={t("seriesDatesLabel")} className="m-0 flex list-none flex-col gap-1.5 p-0">
          {rows.map((o) => {
            const isCurrent = o.eventId === currentId;
            const pill = STATUS_PILL[o.displayStatus];
            return (
              <li key={o.eventId}>
                <Link
                  href={`/workspace/events/${o.eventId}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-tile px-3.5 py-2.5 no-underline",
                    isCurrent ? "bg-brand-soft ring-1 ring-brand" : "bg-bg hover:bg-surface-2",
                  )}
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-extrabold text-ink">
                      {formatDate(o.startsAt, "day", locale, tz)} · {isoToZonedTime(o.startsAt, tz)}
                    </span>
                    {isCurrent ? <span className="text-xs font-bold text-brand-ink">{t("seriesThisDate")}</span> : null}
                  </span>
                  {o.ticketsSold !== null ? <span className="whitespace-nowrap text-xs font-bold text-ink-2 tabular">{t("seriesSold", { sold: formatNumber(o.ticketsSold, locale) })}</span> : null}
                  <Badge tone={pill.tone} size="sm">
                    {t(pill.label)}
                  </Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">{t("seriesNoDates")}</p>
      )}
      {occ.length > VISIBLE ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="self-start border-none bg-transparent p-0 text-sm font-extrabold text-brand-ink">
          {showAll ? t("seriesShowLess") : t("seriesShowAll", { count: occ.length })}
        </button>
      ) : null}

      {canManage && !series.isStopped ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<CalendarClock size={14} aria-hidden />} onClick={() => setOpen("end")}>
            {t("seriesChangeEnd")}
          </Button>
          <Button variant="ghost" size="sm" icon={<Square size={14} aria-hidden />} onClick={() => setOpen("stop")} className="text-danger">
            {t("seriesStop")}
          </Button>
        </div>
      ) : null}

      {open === "end" ? <EndModal series={series} tz={tz} onClose={() => setOpen(null)} onDone={(r) => done(r, "seriesEndSaved")} /> : null}
      {open === "stop" ? <StopModal seriesId={series.seriesId} onClose={() => setOpen(null)} onDone={(r) => done(r, "seriesStoppedToast")} /> : null}
    </Card>
  );
}

function ResultNotice({ result }: { result: { r: SeriesResult; dates: Map<string, string> } }) {
  const t = useT("wsEvents");
  const { r, dates } = result;
  const rows: { id: string; label: string }[] = [
    ...r.skipped.map((s) => ({ id: s.eventId, label: t("resRowSkipped", { reason: t(reasonKey(s.reason)) }) })),
    ...r.kept.map((id) => ({ id, label: t("resRowKept") })),
    ...r.deleted.map((id) => ({ id, label: t("resRowDeleted") })),
  ];
  return (
    <Notice tone={r.skipped.length || r.kept.length ? "warning" : "success"} title={seriesSummary(t, r)}>
      {rows.length ? (
        <span className="flex flex-col gap-1">
          <span className="sr-only">{t("seriesResultTitle")}</span>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {rows.map((x, i) => (
              <li key={`${x.id}-${i}`} className="min-w-0">
                {r.deleted.includes(x.id) || !dates.has(x.id) ? (
                  <b>{dates.get(x.id) ?? "—"}</b>
                ) : (
                  <Link href={`/workspace/events/${x.id}`} className="font-bold text-ink underline">
                    {dates.get(x.id)}
                  </Link>
                )}{" "}
                · {x.label}
              </li>
            ))}
          </ul>
          {r.kept.length ? <span>{t("seriesKeptHint")}</span> : null}
        </span>
      ) : null}
    </Notice>
  );
}

function addYears(day: string, years: number) {
  const [y, m, d] = day.split("-");
  return `${Number(y) + years}-${m}-${d}`;
}

function EndModal({ series, tz, onClose, onDone }: { series: EventSeries; tz: string; onClose: () => void; onDone: (r: SeriesResult) => void }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const toast = useToast();
  const [mode, setMode] = useState<"never" | "date">(series.until ? "date" : "never");
  const [until, setUntil] = useState(series.until ?? "");
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  const first = isoToZonedDate(series.occurrences[0]?.startsAt, tz);
  const [max] = useState(() => addYears(isoToZonedDate(new Date().toISOString(), tz), 2));

  const save = () => {
    const value = mode === "date" ? until : null;
    if (value !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || (first && value <= first) || value > max)) {
      setError(true);
      return;
    }
    setError(false);
    start(async () => {
      const r = await setSeriesEndAction(series.seriesId, value, series.freq);
      if (r.ok) onDone(r.data);
      else toast(r.code === "validation_failed" ? t("seriesEndInvalid") : t(seriesErrorKey(r.code)), "danger");
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={t("seriesEndTitle")}
      closeLabel={tc("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button loading={pending} onClick={save}>
            {t("seriesEndSave")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm leading-relaxed text-ink-2">{t("seriesEndBody")}</p>
        <Segmented
          label={t("seriesEnds")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "never", label: t("seriesKeepsRepeating") },
            { value: "date", label: t("seriesEndOnDate") },
          ]}
          className="self-start"
        />
        {mode === "date" ? (
          <Input
            type="date"
            label={t("seriesEndDate")}
            min={first || undefined}
            max={max}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
            error={error ? t("seriesEndInvalid") : undefined}
          />
        ) : null}
      </div>
    </Modal>
  );
}

function StopModal({ seriesId, onClose, onDone }: { seriesId: string; onClose: () => void; onDone: (r: SeriesResult) => void }) {
  const t = useT("wsEvents");
  const tc = useT("common");
  const toast = useToast();
  const [pending, start] = useTransition();
  const confirm = () =>
    start(async () => {
      const r = await stopSeriesAction(seriesId);
      if (r.ok) onDone(r.data);
      else toast(t(seriesErrorKey(r.code)), "danger");
    });
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      tone="danger"
      title={t("seriesStopTitle")}
      closeLabel={tc("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("seriesStopKeep")}
          </Button>
          <Button variant="danger" loading={pending} onClick={confirm}>
            {t("seriesStopConfirm")}
          </Button>
        </>
      }
    >
      <ul className="m-0 flex flex-col gap-2 pl-5 text-sm leading-relaxed text-ink-2">
        <li>{t("seriesStopBody")}</li>
        <li>{t("seriesStopDeleted")}</li>
        <li>{t("seriesStopKept")}</li>
      </ul>
    </Modal>
  );
}
