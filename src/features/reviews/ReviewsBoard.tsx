"use client";

import { Flag, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatRelative } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Button, IconButton } from "@/ui/Button";
import { Select, Textarea } from "@/ui/Field";
import { Menu } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { Tabs } from "@/ui/Page";
import { EmptyState } from "@/ui/States";
import { Stars } from "@/ui/List";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { useErrorText } from "@/features/venues/feedback";
import type { Result } from "@/features/venues/result";
import { deleteReply, getExportStatus, reportReview, saveReply, startReviewsExport } from "./actions";
import { REPORT_REASONS, type ReportReason, type Review, type ReviewSource } from "./types";

type Tab = "todo" | "replied" | "all";
type Sort = "recent" | "lowest" | "highest";

const SOURCE_STYLE: Record<ReviewSource, string> = {
  gooswing: "bg-brand-soft text-brand-ink",
  google: "bg-success-soft text-success",
  tripadvisor: "bg-warning-soft text-warning",
};
const SOURCE_LABEL: Record<ReviewSource, string> = { gooswing: "GooSwing", google: "Google", tripadvisor: "Tripadvisor" };

function useReviewError() {
  const t = useT("wsReviews");
  const base = useErrorText();
  return (r: { code: string }) => (r.code === "already_reported" ? t("errAlreadyReported") : r.code === "external_review" ? t("errExternal") : base(r));
}

/** The review list: filters, tabs and the review cards (S_WsReviews main column). */
export function ReviewsBoard({ initial, showSources, timeZone }: { initial: Review[]; showSources: boolean; timeZone: string }) {
  const t = useT("wsReviews");
  const [reviews, setReviews] = useState(initial);
  useEffect(() => setReviews(initial), [initial]);
  const [tab, setTab] = useState<Tab>(() => (initial.some((r) => r.canReply && !r.reply) ? "todo" : "all"));
  const [source, setSource] = useState<"" | ReviewSource>("");
  const [eventId, setEventId] = useState("");
  const [sort, setSort] = useState<Sort>("recent");

  const events = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of reviews) if (r.eventId) m.set(r.eventId, r.eventTitle ?? "—");
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [reviews]);

  const filtered = reviews.filter((r) => (!source || r.source === source) && (!eventId || r.eventId === eventId));
  const isTodo = (r: Review) => r.canReply && !r.reply;
  const counts = { todo: filtered.filter(isTodo).length, replied: filtered.filter((r) => r.reply).length, all: filtered.length };
  const shown = filtered
    .filter((r) => (tab === "todo" ? isTodo(r) : tab === "replied" ? !!r.reply : true))
    .sort((a, b) => (sort === "lowest" ? a.rating - b.rating : sort === "highest" ? b.rating - a.rating : 0) || b.createdAt.localeCompare(a.createdAt));

  const update = (id: string, patch: Partial<Review>) => setReviews((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="m-0 mr-auto text-xl font-extrabold text-ink">{t("listTitle")}</h2>
        {showSources ? (
          <Select aria-label={t("source")} value={source} onChange={(e) => setSource(e.target.value as "" | ReviewSource)} className="h-11 w-auto min-w-[150px]">
            <option value="">{t("allSources")}</option>
            <option value="gooswing">GooSwing</option>
            <option value="google">Google</option>
            <option value="tripadvisor">Tripadvisor</option>
          </Select>
        ) : null}
        <Select aria-label={t("event")} value={eventId} onChange={(e) => setEventId(e.target.value)} className="h-11 w-auto min-w-[150px] max-w-[260px]">
          <option value="">{t("allEvents")}</option>
          {events.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </Select>
        <Select aria-label={t("sort")} value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 w-auto min-w-[140px]">
          <option value="recent">{t("sortRecent")}</option>
          <option value="lowest">{t("sortLowest")}</option>
          <option value="highest">{t("sortHighest")}</option>
        </Select>
      </div>
      <Tabs
        label={t("listTitle")}
        value={tab}
        onChange={setTab}
        items={[
          { value: "todo", label: t("tabTodo"), count: counts.todo },
          { value: "replied", label: t("tabReplied"), count: counts.replied },
          { value: "all", label: t("tabAll"), count: counts.all },
        ]}
      />
      {shown.length === 0 ? (
        <EmptyState compact title={reviews.length === 0 ? t("emptyTitle") : tab === "todo" ? t("emptyTodo") : t("emptyFiltered")}>
          {reviews.length === 0 ? t("emptyBody") : null}
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {shown.map((r) => (
            <ReviewCard key={`${r.targetType}:${r.id}`} review={r} timeZone={timeZone} onChange={(p) => update(r.id, p)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewCard({ review: r, timeZone, onChange }: { review: Review; timeZone: string; onChange: (p: Partial<Review>) => void }) {
  const t = useT("wsReviews");
  const c = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const errorText = useReviewError();
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState<"edit" | "delete" | "report" | null>(null);
  const [editText, setEditText] = useState("");
  const [reason, setReason] = useState<ReportReason>("fake_or_spam");
  const [details, setDetails] = useState("");

  async function run(action: () => Promise<Result>, done: () => void, msg: string) {
    setBusy(true);
    const res = await action();
    setBusy(false);
    if (!res.ok) return toast(errorText(res), "danger");
    done();
    toast(msg, "success");
    router.refresh();
  }

  const sendReply = (text: string, after: () => void) =>
    run(
      () => saveReply(r.id, r.targetType, text),
      () => {
        onChange({ reply: { text: text.trim(), repliedAt: new Date().toISOString(), repliedBy: null } });
        after();
      },
      t("replySent"),
    );

  const target = r.targetType === "event" ? r.eventTitle : r.targetType === "venue" ? (r.venueName ? t("venueNamed", { name: r.venueName }) : t("targetVenue")) : t("targetPage");
  const report = r.report;

  return (
    <li className="flex flex-col gap-3 rounded-panel border-[1.5px] border-line-soft p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <Avatar name={r.author.displayName} src={r.author.avatarUrl} size={40} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <strong className="text-[15px] text-ink">{r.author.displayName}</strong>
            <span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", SOURCE_STYLE[r.source])}>{SOURCE_LABEL[r.source]}</span>
            {report ? (
              <span className={cn("rounded-full px-[9px] py-[3px] text-[11px] font-extrabold", report.decision === "removed" ? "bg-danger-soft text-danger" : "bg-surface-2 text-ink-2")}>
                {report.decision === "removed" ? t("reportRemoved") : report.decision === "kept" ? t("reportKept") : t("reportOpen")}
              </span>
            ) : null}
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
            <Stars value={r.rating} label={t("starsLabel", { n: r.rating })} />
            {target ? <span className="min-w-0 truncate">· {target}</span> : null}
            <time dateTime={r.createdAt} title={formatDate(r.createdAt, "dayTime", locale, timeZone)}>
              · {formatRelative(r.createdAt, locale)}
            </time>
          </span>
        </span>
        {r.source === "gooswing" && !report ? (
          <Menu
            label={t("reviewActions")}
            width={220}
            trigger={({ toggle, open }) => (
              <IconButton aria-label={t("reviewActions")} aria-expanded={open} size="sm" onClick={toggle}>
                <MoreHorizontal size={18} />
              </IconButton>
            )}
            items={[{ label: t("reportThis"), icon: <Flag size={16} />, onSelect: () => setModal("report") }]}
          />
        ) : null}
      </div>
      {r.comment ? <p className="m-0 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{r.comment}</p> : <p className="m-0 text-sm italic text-muted">{t("noComment")}</p>}
      {report?.decisionReason ? <p className="m-0 rounded-field bg-bg px-3 py-2 text-[13px] text-ink-2">{t("moderatorNote", { text: report.decisionReason })}</p> : null}

      {r.reply ? (
        <div className="flex flex-col gap-1.5 rounded-tile bg-bg px-4 py-3">
          <span className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-muted">
            {r.reply.repliedBy ? t("replyBy", { name: r.reply.repliedBy }) : t("yourReply")}
            {r.reply.repliedAt ? <span className="font-semibold">· {formatRelative(r.reply.repliedAt, locale)}</span> : null}
            <span className="ml-auto flex gap-3">
              <button
                type="button"
                className="text-xs font-extrabold text-brand"
                onClick={() => {
                  setEditText(r.reply?.text ?? "");
                  setModal("edit");
                }}
              >
                {c("edit")}
              </button>
              <button type="button" className="text-xs font-extrabold text-danger" onClick={() => setModal("delete")}>
                {c("delete")}
              </button>
            </span>
          </span>
          <p className="m-0 whitespace-pre-line break-words text-sm text-ink">{r.reply.text}</p>
        </div>
      ) : r.canReply ? (
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) void sendReply(draft, () => setDraft(""));
          }}
        >
          <Textarea aria-label={t("replyLabel")} placeholder={t("replyPh")} rows={1} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-11" fieldClassName="flex-1" />
          <Button type="submit" loading={busy} disabled={!draft.trim()}>
            {t("sendReply")}
          </Button>
        </form>
      ) : r.externalUrl ? (
        <a href={r.externalUrl} target="_blank" rel="noreferrer" className="self-start text-sm font-extrabold">
          {t("replyOn", { site: SOURCE_LABEL[r.source] })} ↗
        </a>
      ) : r.source !== "gooswing" ? (
        <p className="m-0 text-xs text-muted">{t("replyOnSite", { site: SOURCE_LABEL[r.source] })}</p>
      ) : null}

      <Modal
        open={modal === "edit"}
        onClose={() => setModal(null)}
        title={t("editReplyTitle")}
        sub={t("replyPublic")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>
              {c("cancel")}
            </Button>
            <Button loading={busy} disabled={!editText.trim() || editText.trim() === r.reply?.text} onClick={() => sendReply(editText, () => setModal(null))}>
              {c("save")}
            </Button>
          </>
        }
      >
        <Textarea label={t("replyLabel")} rows={5} maxLength={2000} counter value={editText} onChange={(e) => setEditText(e.target.value)} />
      </Modal>

      <Modal
        open={modal === "delete"}
        onClose={() => setModal(null)}
        tone="danger"
        size="sm"
        title={t("deleteReplyTitle")}
        sub={t("deleteReplySub")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>
              {c("cancel")}
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={() =>
                run(
                  () => deleteReply(r.id, r.targetType),
                  () => {
                    onChange({ reply: null });
                    setModal(null);
                  },
                  t("replyDeleted"),
                )
              }
            >
              {t("deleteReply")}
            </Button>
          </>
        }
      />

      <Modal
        open={modal === "report"}
        onClose={() => setModal(null)}
        title={t("reportTitle")}
        sub={t("reportSub")}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(null)}>
              {c("cancel")}
            </Button>
            <Button
              loading={busy}
              disabled={reason === "other" && !details.trim()}
              onClick={() =>
                run(
                  () => reportReview(r.id, r.targetType, reason, details),
                  () => {
                    onChange({ report: { status: "open", decision: null, decisionReason: null } });
                    setModal(null);
                  },
                  t("reported"),
                )
              }
            >
              {t("sendReport")}
            </Button>
          </>
        }
      >
        <fieldset className="m-0 flex flex-col gap-2 border-none p-0">
          <legend className="mb-2 p-0 text-sm font-bold text-ink">{t("reportWhy")}</legend>
          {REPORT_REASONS.map((k) => (
            <label key={k} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-field border-[1.5px] px-3.5 text-sm font-bold", reason === k ? "border-brand bg-brand-soft text-brand-ink" : "border-line text-ink")}>
              <input type="radio" name={`reason-${r.id}`} value={k} checked={reason === k} onChange={() => setReason(k)} className="accent-[var(--color-brand)]" />
              {k === "other" ? t("rrOther") : t(`rr_${k}`)}
            </label>
          ))}
        </fieldset>
        <Textarea label={t("reportDetails")} optional={reason === "other" ? undefined : c("optional")} rows={3} maxLength={1000} counter value={details} onChange={(e) => setDetails(e.target.value)} />
        <p className="m-0 text-xs text-muted">{t("reportNote")}</p>
      </Modal>
    </li>
  );
}

/** "Export reviews" button + modal (route 215, then 216 for the file). */
export function ExportReviews({ showSources }: { showSources: boolean }) {
  const t = useT("wsReviews");
  const c = useT("common");
  const toast = useToast();
  const errorText = useReviewError();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<"csv" | "xlsx">("csv");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<{ id: string; url: string | null; failed: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function poll(id: string, tries: number) {
    timer.current = setTimeout(() => {
      void getExportStatus(id).then((r) => {
        if (!r.ok) return;
        if (r.data.status === "ready") setState({ id, url: r.data.downloadUrl, failed: false });
        else if (r.data.status === "failed") setState({ id, url: null, failed: true });
        else if (tries > 0) poll(id, tries - 1);
      });
    }, 2500);
  }

  async function start() {
    setBusy(true);
    const r = await startReviewsExport(format, { source: source || undefined });
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    setState({ id: r.data.exportId, url: null, failed: false });
    poll(r.data.exportId, 10);
  }

  function close() {
    setOpen(false);
    setState(null);
    if (timer.current) clearTimeout(timer.current);
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t("export")}
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={t("exportTitle")}
        sub={t("exportSub")}
        closeLabel={c("close")}
        footer={
          state ? (
            <Button variant="secondary" onClick={close}>
              {c("close")}
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={close}>
                {c("cancel")}
              </Button>
              <Button onClick={start} loading={busy}>
                {t("exportStart")}
              </Button>
            </>
          )
        }
      >
        {state ? (
          state.url ? (
            <a href={state.url} className="inline-flex h-11 items-center self-start rounded-full bg-brand px-5 text-sm font-extrabold text-white no-underline hover:text-white">
              {c("download")}
            </a>
          ) : (
            <p className="m-0 text-sm text-ink-2" role="status">
              {state.failed ? t("exportFailed") : t("exportPending")}
            </p>
          )
        ) : (
          <div className="flex flex-col gap-4">
            <Select label={t("format")} value={format} onChange={(e) => setFormat(e.target.value as "csv" | "xlsx")}>
              <option value="csv">CSV</option>
              <option value="xlsx">Excel (.xlsx)</option>
            </Select>
            {showSources ? (
              <Select label={t("source")} value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">{t("allSources")}</option>
                <option value="gooswing">GooSwing</option>
                <option value="google">Google</option>
                <option value="tripadvisor">Tripadvisor</option>
              </Select>
            ) : null}
          </div>
        )}
      </Modal>
    </>
  );
}
