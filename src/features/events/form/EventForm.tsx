"use client";

import { AlertTriangle, Check, Copy, Plus, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Avatar, Button, Checkbox, Chip, ChoiceCards, Input, Modal, Notice, Segmented, Select, Textarea, Toggle, cn, useToast } from "@/ui";
import { createTagAction, previewPushAction, saveEventAction, updateSeriesAction } from "../actions";
import type { FormOptions, TagOption } from "../formData";
import { ORGANIZER_KINDS, SECTION_OF, VENUE_KINDS, eventBody, formIssues, seriesFields, tierErrors, type FormIssue, type FormState } from "../formModel";
import { DuplicatePastButton } from "../menu/DuplicatePastButton";
import type { DuplicateChoice } from "../menu/DuplicateModal";
import { seriesErrorKey, seriesSummary } from "../seriesText";
import { dateOnly, eventDays, nextOccurrences, zonedInputToIso } from "../time";
import type { EventStatus } from "../types";
import { GroupLabel, Panel, Section } from "./bits";
import { MediaPicker } from "./MediaPicker";
import { PlacePicker } from "./PlacePicker";
import { TicketBuilder } from "./TicketBuilder";

type Props = {
  mode: "create" | "edit";
  eventId: string | null;
  initial: FormState;
  partner: { name: string; partnerType: "venue" | "organizer"; currency: string; timezone: string };
  options: FormOptions;
  status: EventStatus | null;
  slug: string | null;
  approved: boolean;
  duplicateChoices: DuplicateChoice[] | null;
  notice: "duplicate" | null;
  /** Edit of a series date by an owner or admin: offers "This and all future dates" (route 272). */
  series?: { seriesId: string } | null;
};

const SECTIONS = ["hosting", "media", "details", "date", "tickets", "music", "team", "publishing"] as const;
type SectionId = (typeof SECTIONS)[number];
const SECTION_KEY = { hosting: "secHosting", media: "secMedia", details: "secDetails", date: "secDate", tickets: "secTickets", music: "secMusic", team: "secTeam", publishing: "secPublishing" } as const;

const ISSUE_KEY: Record<FormIssue, `issue${string}`> = {
  title: "issueTitle",
  start: "issueStart",
  end: "issueEnd",
  endBeforeStart: "issueEndBeforeStart",
  place: "issuePlace",
  cover: "issueCover",
  tiers: "issueTiers",
  tierErrors: "issueTierErrors",
  publishAt: "issuePublishAt",
  doorsOpen: "issueDoorsOpen",
  lastEntry: "issueLastEntry",
  shortDescription: "issueShortDescription",
  repeatUntil: "issueRepeatUntil",
  votingOpensAt: "issueVotingOpensAt",
  refundDetails: "issueRefundDetails",
};

const TAG_GROUPS = [
  ["party_type", "tagsParty"],
  ["music_style", "tagsMusic"],
  ["extra_service", "tagsExtras"],
] as const;

export function EventForm({ mode, eventId, initial, partner, options, status, slug, approved, duplicateChoices, notice, series = null }: Props) {
  const tf = useT("wsEventForm");
  const te = useT("wsEvents");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const tz = partner.timezone;
  const [f, setF] = useState<FormState>(initial);
  const [dirty, setDirty] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notify, setNotify] = useState(initial.notifyFollowers);
  const [pending, start] = useTransition();
  const [pushing, startPush] = useTransition();
  const [scope, setScope] = useState<"this" | "future">("this");
  const set = (patch: Partial<FormState>) => {
    setF((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const isLive = mode === "edit" && (status === "published" || status === "live");
  const isScheduled = mode === "edit" && status === "scheduled";
  const kinds = partner.partnerType === "venue" ? VENUE_KINDS : ORGANIZER_KINDS;
  const startIso = zonedInputToIso(f.start, tz);
  const endIso = zonedInputToIso(f.end, tz);
  const days = useMemo(() => eventDays(startIso, endIso, tz), [startIso, endIso, tz]);
  const publishIssues = useMemo(() => formIssues(f, tz, true), [f, tz]);
  const draftIssues = useMemo(() => formIssues(f, tz, false), [f, tz]);
  const badTiers = f.tiers.filter((t) => tierErrors(t).length > 0).length;
  const has = (i: FormIssue) => showErrors && publishIssues.includes(i);
  const publishMode = f.publishMode === "draft" ? "published" : f.publishMode;
  const seriesMode = mode === "edit" && !!series && !!eventId && scope === "future";
  const tiersLinked = f.tiers.every((t) => !t.id || t.seriesTierKey);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const jumpTo = (issues: FormIssue[]) => {
    const first = SECTIONS.find((s) => issues.some((i) => SECTION_OF[i] === s));
    if (first) document.getElementById(first)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const save = (publish: "draft" | "scheduled" | "published") => {
    const issues = publish === "draft" && !isLive && !isScheduled ? draftIssues : publishIssues;
    if (issues.length) {
      setShowErrors(true);
      toast(tf("fixBeforeSave", { count: issues.length }), "danger");
      jumpTo(issues);
      return;
    }
    start(async () => {
      const body = eventBody(f, { tz, currency: partner.currency, isCreate: mode === "create", publish, notifyFollowers: notify, includeStaff: options.staff !== null });
      const r = await saveEventAction(body, eventId);
      if (!r.ok) {
        const msg =
          r.code === "missing" ? tf("saveMissing") : r.code === "forbidden" ? tf("saveForbidden") : r.code === "validation_failed" ? tf("saveInvalid") : r.code === "not_found" ? tf("saveNotFound") : tf("saveError");
        toast(msg, "danger");
        return;
      }
      setDirty(false);
      setConfirm(false);
      toast(publish === "draft" ? tf("savedDraft") : publish === "scheduled" ? tf("savedScheduled") : isLive ? tf("savedChanges") : tf("savedPublished"), "success");
      if (r.data.degraded) toast(tf("degradedNote"), "danger");
      if (r.data.occurrences > 1) toast(tf("seriesCreated", { count: r.data.occurrences }), "success");
      router.push(`/workspace/events/${r.data.eventId}`);
      router.refresh();
    });
  };

  /** "This and all future dates": route 272 from this date, with the per-date result as a toast. */
  const saveSeries = () => {
    if (!series || !eventId) return;
    if (draftIssues.length) {
      setShowErrors(true);
      toast(tf("fixBeforeSave", { count: draftIssues.length }), "danger");
      jumpTo(draftIssues);
      return;
    }
    start(async () => {
      const body = eventBody(f, { tz, currency: partner.currency, isCreate: false, publish: "draft", notifyFollowers: false, includeStaff: options.staff !== null });
      const { fields } = seriesFields(body, f);
      const r = await updateSeriesAction(series.seriesId, eventId, fields);
      if (!r.ok) {
        toast(r.code === "validation_failed" ? tf("saveInvalid") : te(seriesErrorKey(r.code)), "danger");
        return;
      }
      setDirty(false);
      toast(seriesSummary(te, r.data), r.data.skipped.length ? "default" : "success");
      router.push(`/workspace/events/${eventId}`);
      router.refresh();
    });
  };

  const onPublish = () => {
    if (publishIssues.length) {
      setShowErrors(true);
      toast(tf("fixBeforeSave", { count: publishIssues.length }), "danger");
      jumpTo(publishIssues);
      return;
    }
    if (isLive) save("published");
    else setConfirm(true);
  };

  const previewInApp = () =>
    startPush(async () => {
      if (!eventId) return;
      const r = await previewPushAction(eventId);
      toast(r.ok ? tf("previewSent") : r.code === "missing" ? tf("previewMissing") : r.code === "no_device" ? tf("previewNoDevice") : tf("saveError"), r.ok ? "success" : "danger");
    });

  const sectionState = (s: SectionId): "issue" | "done" | "todo" => {
    if (publishIssues.some((i) => SECTION_OF[i] === s)) return showErrors ? "issue" : "todo";
    return "done";
  };

  const publishLabel = isLive ? tf("saveChanges") : publishMode === "scheduled" ? tf("schedule") : tf("publish");
  const title = mode === "create" ? tf("createTitle") : tf("editTitle");
  const summary = [f.title.trim() || tf("untitled"), startIso ? formatDate(startIso, "dayTime", locale, tz) : null, tf("ticketTypes", { count: f.tiers.length })].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-5 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <nav aria-label={tf("crumbsLabel")} className="text-[13px] font-bold text-muted">
            <Link href="/workspace/events" className="text-muted no-underline hover:text-ink">
              {tf("crumbEvents")}
            </Link>
            {" / "}
            <span className="text-ink-2">{mode === "create" ? tf("crumbNew") : initial.title || tf("untitled")}</span>
          </nav>
          <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em] text-ink sm:text-[32px]">{title}</h1>
          <p className="m-0 text-sm text-muted">{tf("pageSub")}</p>
        </div>
        {duplicateChoices?.length ? <DuplicatePastButton choices={duplicateChoices} tz={tz} /> : null}
      </div>

      {notice === "duplicate" ? <Notice tone="info">{tf("duplicateNotice")}</Notice> : null}
      {mode === "edit" && series && eventId ? (
        <section aria-labelledby="scope-title" className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-7">
          <h2 id="scope-title" className="m-0 text-lg font-extrabold tracking-[-0.01em] text-ink">
            {tf("scopeTitle")}
          </h2>
          <ChoiceCards
            label={tf("scopeLabel")}
            value={scope}
            onChange={setScope}
            options={[
              { value: "this", title: tf("scopeThis"), description: tf("scopeThisDesc") },
              { value: "future", title: tf("scopeFuture"), description: tf("scopeFutureDesc") },
            ]}
          />
          {scope === "future" && !tiersLinked ? <Notice tone="warning">{tf("scopeTiersOff")}</Notice> : null}
        </section>
      ) : null}
      {showErrors && publishIssues.length ? (
        <Notice tone="danger" title={tf("issuesTitle", { count: publishIssues.length })}>
          <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 p-0">
            {publishIssues.map((i) => (
              <li key={i}>
                <a href={`#${SECTION_OF[i]}`} className="font-bold text-danger underline">
                  {tf(ISSUE_KEY[i] as Parameters<typeof tf>[0])}
                </a>
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label={tf("sectionsLabel")} className="hidden lg:block">
          <ol className="sticky top-24 m-0 flex list-none flex-col gap-1 p-0">
            {SECTIONS.map((s, i) => {
              const st = sectionState(s);
              return (
                <li key={s}>
                  <a href={`#${s}`} className="flex items-center gap-2.5 rounded-field px-3 py-2.5 text-sm font-bold text-ink-2 no-underline hover:bg-surface hover:text-ink">
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold",
                        st === "issue" ? "bg-danger text-white" : st === "done" ? "bg-success-soft text-success" : "bg-surface-2 text-muted",
                      )}
                    >
                      {st === "done" ? <Check size={12} /> : st === "issue" ? "!" : i + 1}
                    </span>
                    {tf(SECTION_KEY[s])}
                    {st === "issue" ? <span className="sr-only"> · {tf("navIssue")}</span> : null}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          <Section id="hosting" step={1} eyebrow={tf("secHosting")} title={tf("hostingTitle")}>
            <PlacePicker f={f} set={set} partnerType={partner.partnerType} partnerName={partner.name} ownVenues={options.ownVenues} approved={approved} showErrors={has("place")} />
          </Section>

          <Section id="media" step={2} eyebrow={tf("secMedia")} title={tf("mediaTitle")}>
            <MediaPicker f={f} set={set} seed={eventId ?? "new"} showErrors={has("cover")} />
          </Section>

          <Section id="details" step={3} eyebrow={tf("secDetails")} title={tf("detailsTitle")}>
            <Input label={tf("eventName")} value={f.title} maxLength={80} required onChange={(e) => set({ title: e.target.value })} error={showErrors && draftIssues.includes("title") ? tf("issueTitle") : undefined} />
            <Textarea
              label={tf("shortDescription")}
              hint={tf("shortDescriptionHint")}
              value={f.shortDescription}
              maxLength={140}
              counter
              className="min-h-20"
              onChange={(e) => set({ shortDescription: e.target.value })}
            />
            <Textarea label={tf("fullDescription")} value={f.description} maxLength={5000} className="min-h-40" onChange={(e) => set({ description: e.target.value })} />
            <TagPicker f={f} set={set} tags={options.tags} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <GroupLabel>{tf("minAge")}</GroupLabel>
                <Segmented
                  label={tf("minAge")}
                  value={f.minAge}
                  onChange={(v) => set({ minAge: v })}
                  options={[
                    { value: "18", label: "18+" },
                    { value: "21", label: "21+" },
                    { value: "all", label: tf("allAges") },
                  ]}
                  className="self-start"
                />
              </div>
              <Input label={tf("dressCode")} optional={tf("optional")} placeholder={tf("dressCodePh")} value={f.dressCode} maxLength={80} onChange={(e) => set({ dressCode: e.target.value })} />
            </div>
            <Textarea label={tf("houseRules")} optional={tf("optional")} placeholder={tf("houseRulesPh")} value={f.houseRules} maxLength={1000} onChange={(e) => set({ houseRules: e.target.value })} />
          </Section>

          <Section id="date" step={4} eyebrow={tf("secDate")} title={tf("dateTitle")} sub={tf("dateSub", { tz })}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input type="datetime-local" label={tf("starts")} required value={f.start} onChange={(e) => set({ start: e.target.value })} error={showErrors && (has("start") || draftIssues.includes("start")) ? tf("issueStart") : undefined} />
              <Input
                type="datetime-local"
                label={tf("ends")}
                required
                min={f.start || undefined}
                value={f.end}
                onChange={(e) => set({ end: e.target.value })}
                error={showErrors && draftIssues.includes("end") ? tf("issueEnd") : showErrors && draftIssues.includes("endBeforeStart") ? tf("issueEndBeforeStart") : undefined}
              />
              <Input type="time" label={tf("doorsOpen")} optional={tf("optional")} value={f.doorsOpen} onChange={(e) => set({ doorsOpen: e.target.value })} hint={tf("doorsOpenHint")} />
              <Input
                type="time"
                label={tf("lastEntry")}
                optional={tf("optional")}
                value={f.lastEntry}
                onChange={(e) => set({ lastEntry: e.target.value })}
                hint={tf("lastEntryHint")}
                error={showErrors && draftIssues.includes("lastEntry") ? tf("issueLastEntry") : undefined}
              />
            </div>
            {mode === "create" ? <RepeatBlock f={f} set={set} showErrors={showErrors} /> : initial.repeat !== "none" && !series ? <Notice tone="info">{tf("repeatEditNote")}</Notice> : null}
          </Section>

          <Section id="tickets" step={5} eyebrow={tf("secTickets")} title={tf("ticketsTitle")}>
            <TicketBuilder f={f} set={set} kinds={kinds} currency={partner.currency} days={days} isEdit={mode === "edit"} showErrors={showErrors} />
            {has("tiers") ? (
              <p role="alert" className="m-0 text-xs font-bold text-danger">
                {tf("issueTiers")}
              </p>
            ) : null}
            <PaymentOptions f={f} set={set} showErrors={showErrors} />
          </Section>

          <Section id="music" step={6} eyebrow={tf("secMusic")} title={tf("musicTitle")} sub={tf("musicSub")}>
            <MusicBlock f={f} set={set} showErrors={showErrors} />
          </Section>

          <Section
            id="team"
            step={7}
            eyebrow={tf("secTeam")}
            title={tf("teamTitle")}
            sub={tf("teamSub")}
            aside={
              <Link href="/workspace/team" className="text-sm font-extrabold text-brand-ink">
                {tf("manageTeam")}
              </Link>
            }
          >
            <TeamBlock f={f} set={set} staff={options.staff} />
          </Section>

          <Section id="publishing" step={8} eyebrow={tf("secPublishing")} title={tf("publishingTitle")}>
            {!isLive ? (
              <>
                <ChoiceCards
                  label={tf("publishModeLabel")}
                  value={publishMode}
                  onChange={(v) => set({ publishMode: v })}
                  options={[
                    { value: "published", title: tf("pmNow"), description: tf("pmNowDesc") },
                    { value: "scheduled", title: tf("pmSchedule"), description: tf("pmScheduleDesc") },
                  ]}
                />
                {publishMode === "scheduled" ? (
                  <Input type="datetime-local" label={tf("publishOn")} value={f.publishAt} max={f.start || undefined} onChange={(e) => set({ publishAt: e.target.value })} error={has("publishAt") ? tf("issuePublishAt") : undefined} />
                ) : null}
              </>
            ) : (
              <Notice tone="success">{tf("liveNote")}</Notice>
            )}
            <ChoiceCards
              label={tf("visibility")}
              value={f.visibility}
              onChange={(v) => set({ visibility: v })}
              options={[
                { value: "public", title: tf("visPublic"), description: tf("visPublicDesc") },
                { value: "members", title: tf("visMembers"), description: tf("visMembersDesc") },
              ]}
            />
            <Panel>
              <Toggle checked={f.waitlistEnabled} onChange={(v) => set({ waitlistEnabled: v })} label={tf("waitlist")} description={tf("waitlistDesc")} />
              <Toggle checked={f.sharingEnabled} onChange={(v) => set({ sharingEnabled: v })} label={tf("sharing")} description={tf("sharingDesc")} />
            </Panel>
            {slug && f.sharingEnabled ? <LinkPreview slug={slug} /> : null}
          </Section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line-soft bg-surface/95 backdrop-blur md:left-[72px]">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-2 px-4 py-3 sm:px-8">
          <span className="min-w-0 flex-1 truncate text-sm font-bold text-ink-2 max-sm:basis-full">{summary}</span>
          {badTiers ? (
            <a href="#tickets" className="inline-flex h-9 items-center gap-1 rounded-full bg-danger-soft px-3 text-xs font-extrabold text-danger no-underline">
              <AlertTriangle size={13} aria-hidden />
              {tf("badTiers", { count: badTiers })}
            </a>
          ) : null}
          {mode === "edit" && eventId ? (
            <Button variant="ghost" icon={<Smartphone size={16} aria-hidden />} loading={pushing} onClick={previewInApp} className="max-sm:hidden">
              {tf("previewApp")}
            </Button>
          ) : null}
          {seriesMode ? (
            <Button onClick={saveSeries} loading={pending} disabled={badTiers > 0}>
              {tf("saveSeries")}
            </Button>
          ) : (
            <>
              {!isLive ? (
                <Button variant="secondary" loading={pending && !confirm} onClick={() => save(isScheduled ? "scheduled" : "draft")}>
                  {isScheduled ? tf("saveChanges") : tf("saveDraft")}
                </Button>
              ) : null}
              <Button onClick={onPublish} loading={pending && isLive} disabled={badTiers > 0}>
                {publishLabel}
              </Button>
            </>
          )}
        </div>
      </div>

      {confirm ? (
        <Modal
          open
          onClose={() => setConfirm(false)}
          title={publishMode === "scheduled" ? tf("confirmScheduleTitle") : tf("confirmPublishTitle")}
          closeLabel={tf("close")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                {tf("keepEditing")}
              </Button>
              <Button loading={pending} onClick={() => save(publishMode)}>
                {publishMode === "scheduled" ? tf("schedule") : tf("publish")}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <p className="m-0 text-sm leading-relaxed text-ink-2">
              {publishMode === "scheduled"
                ? tf("confirmScheduleBody", { title: f.title, date: formatDate(zonedInputToIso(f.publishAt, tz), "dayTime", locale, tz) })
                : f.placeMode === "partner" && !approved
                  ? tf("confirmPublishPartner", { title: f.title, venue: f.partnerVenue?.name ?? "—" })
                  : tf("confirmPublishBody", { title: f.title })}
            </p>
            <Checkbox checked={notify} onChange={setNotify} label={tf("notifyFollowers")} description={tf("notifyFollowersDesc")} />
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function TagPicker({ f, set, tags }: { f: FormState; set: (p: Partial<FormState>) => void; tags: TagOption[] | null }) {
  const tf = useT("wsEventForm");
  const toast = useToast();
  const [list, setList] = useState<TagOption[]>(tags ?? []);
  const [adding, setAdding] = useState<TagOption["type"] | null>(null);
  const [label, setLabel] = useState("");
  const [busy, start] = useTransition();
  if (tags === null) return <Notice tone="warning">{tf("tagsMissing")}</Notice>;
  const toggle = (id: string) => set({ tagIds: f.tagIds.includes(id) ? f.tagIds.filter((x) => x !== id) : [...f.tagIds, id] });
  const create = (type: TagOption["type"]) =>
    start(async () => {
      const r = await createTagAction(type, label);
      if (!r.ok) {
        toast(r.code === "missing" ? tf("tagCreateMissing") : tf("tagCreateError"), "danger");
        return;
      }
      setList((l) => [...l, { id: r.data.id, label: r.data.label, type }]);
      set({ tagIds: [...f.tagIds, r.data.id] });
      setLabel("");
      setAdding(null);
    });
  return (
    <div className="flex flex-col gap-4">
      {TAG_GROUPS.map(([type, key]) => {
        const items = list.filter((x) => x.type === type);
        return (
          <div key={type} className="flex flex-col gap-2">
            <GroupLabel>{tf(key)}</GroupLabel>
            <div className="flex flex-wrap gap-2">
              {items.map((g) => (
                <Chip key={g.id} variant="soft" on={f.tagIds.includes(g.id)} onClick={() => toggle(g.id)}>
                  {g.label}
                </Chip>
              ))}
              {adding === type ? (
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (label.trim()) create(type);
                  }}
                >
                  <input
                    autoFocus
                    aria-label={tf("tagNew")}
                    value={label}
                    maxLength={24}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder={tf("tagNewPh")}
                    className="h-10 w-40 rounded-full border-[1.5px] border-brand bg-surface px-3.5 text-[13px] text-ink outline-none"
                  />
                  <Button type="submit" size="sm" loading={busy} disabled={!label.trim()}>
                    {tf("add")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAdding(null); setLabel(""); }}>
                    {tf("cancel")}
                  </Button>
                </form>
              ) : (
                <Chip variant="soft" onClick={() => { setAdding(type); setLabel(""); }}>
                  <Plus size={14} aria-hidden />
                  {tf("tagAddOwn")}
                </Chip>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RepeatBlock({ f, set, showErrors }: { f: FormState; set: (p: Partial<FormState>) => void; showErrors: boolean }) {
  const tf = useT("wsEventForm");
  const locale = useLocale();
  const next = f.repeat !== "none" && f.start ? nextOccurrences(f.start, f.repeat, f.repeatEnd === "date" ? f.repeatUntil || null : null, 6) : [];
  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <GroupLabel>{tf("repeat")}</GroupLabel>
        <Segmented
          label={tf("repeat")}
          value={f.repeat}
          onChange={(v) => set({ repeat: v })}
          options={[
            { value: "none", label: tf("repNone") },
            { value: "weekly", label: tf("repWeekly") },
            { value: "biweekly", label: tf("repBiweekly") },
            { value: "monthly", label: tf("repMonthly") },
          ]}
        />
      </div>
      {f.repeat !== "none" ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <GroupLabel>{tf("repEnds")}</GroupLabel>
              <Segmented
                label={tf("repEnds")}
                value={f.repeatEnd}
                onChange={(v) => set({ repeatEnd: v })}
                options={[
                  { value: "never", label: tf("repNever") },
                  { value: "date", label: tf("repOnDate") },
                ]}
              />
            </div>
            {f.repeatEnd === "date" ? (
              <Input
                type="date"
                aria-label={tf("repEndDate")}
                min={f.start.slice(0, 10) || undefined}
                value={f.repeatUntil}
                onChange={(e) => set({ repeatUntil: e.target.value })}
                error={showErrors && formIssuesHasRepeat(f) ? tf("issueRepeatUntil") : undefined}
                fieldClassName="min-w-[180px]"
              />
            ) : null}
          </div>
          <p className="m-0 text-xs text-muted">{tf("repHint")}</p>
          {next.length ? (
            <div className="flex flex-wrap gap-1.5">
              {next.map((d) => (
                <span key={d} className="inline-flex h-8 items-center rounded-full bg-surface px-3 text-xs font-bold text-ink-2">
                  {formatDate(dateOnly(d).toISOString(), "dayShort", locale, "UTC")}
                </span>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </Panel>
  );
}

function formIssuesHasRepeat(f: FormState) {
  return f.repeatEnd === "date" && (!f.repeatUntil || f.repeatUntil <= f.start.slice(0, 10));
}

const REFUNDS = [
  ["inherit", "refundInherit"],
  ["goswing_standard", "refundStandard"],
  ["until_48h", "refund48"],
  ["none", "refundNone"],
  ["custom", "refundCustom"],
] as const;

function PaymentOptions({ f, set, showErrors }: { f: FormState; set: (p: Partial<FormState>) => void; showErrors: boolean }) {
  const tf = useT("wsEventForm");
  return (
    <div className="flex flex-col gap-3 border-t border-line-soft pt-5">
      <h3 className="m-0 text-base font-extrabold text-ink">{tf("payTitle")}</h3>
      <Panel>
        <Toggle
          checked={f.payAtVenue}
          onChange={(v) => set({ payAtVenue: v })}
          label={tf("payAtVenue")}
          description={f.payAtVenue ? (f.lastEntry ? tf("payAtVenueUntil", { time: f.lastEntry }) : tf("payAtVenueNoLast")) : tf("payAtVenueDesc")}
        />
      </Panel>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={tf("approval")} value={f.approvalMode} onChange={(e) => set({ approvalMode: e.target.value === "manual" ? "manual" : "auto" })} hint={f.approvalMode === "manual" ? tf("apprManualDesc") : tf("apprAutoDesc")}>
          <option value="auto">{tf("apprAuto")}</option>
          <option value="manual">{tf("apprManual")}</option>
        </Select>
        <Select label={tf("maxPerOrder")} value={String(f.maxTicketsPerOrder)} onChange={(e) => set({ maxTicketsPerOrder: Number(e.target.value) })}>
          {[1, 2, 4, 6, 8, 10, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Select label={tf("refund")} value={f.refundKind} onChange={(e) => set({ refundKind: e.target.value as FormState["refundKind"] })} hint={tf("refundHint")}>
          {REFUNDS.map(([v, k]) => (
            <option key={v} value={v}>
              {tf(k)}
            </option>
          ))}
        </Select>
        {f.refundKind === "custom" ? (
          <Textarea label={tf("refundDetails")} value={f.refundDetails} maxLength={500} onChange={(e) => set({ refundDetails: e.target.value })} error={showErrors && !f.refundDetails.trim() ? tf("issueRefundDetails") : undefined} />
        ) : null}
      </div>
    </div>
  );
}

function MusicBlock({ f, set, showErrors }: { f: FormState; set: (p: Partial<FormState>) => void; showErrors: boolean }) {
  const tf = useT("wsEventForm");
  const suggest = f.musicMode === "suggest" || f.musicMode === "both";
  const vote = f.musicMode === "vote" || f.musicMode === "both";
  return (
    <>
      <ChoiceCards
        label={tf("musicMode")}
        value={f.musicMode}
        onChange={(v) => set({ musicMode: v })}
        options={[
          { value: "suggest", title: tf("mmSuggest"), description: tf("mmSuggestDesc") },
          { value: "vote", title: tf("mmVote"), description: tf("mmVoteDesc") },
          { value: "both", title: tf("mmBoth"), description: tf("mmBothDesc") },
          { value: "none", title: tf("mmNone"), description: tf("mmNoneDesc") },
        ]}
      />
      {suggest ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input type="datetime-local" label={tf("suggestionsClose")} optional={tf("optional")} value={f.suggestionsCloseAt} onChange={(e) => set({ suggestionsCloseAt: e.target.value })} />
          <Select label={tf("suggestionsPerUser")} value={String(f.suggestionsPerUser)} onChange={(e) => set({ suggestionsPerUser: Number(e.target.value) })}>
            {[1, 3, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      {vote ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={tf("votingOpens")} value={f.votingOpens} onChange={(e) => set({ votingOpens: e.target.value as FormState["votingOpens"] })}>
            <option value="live">{tf("voLive")}</option>
            <option value="at_time">{tf("voAtTime")}</option>
            <option value="on_publish">{tf("voOnPublish")}</option>
          </Select>
          {f.votingOpens === "at_time" ? (
            <Input type="datetime-local" label={tf("votingOpensAt")} value={f.votingOpensAt} onChange={(e) => set({ votingOpensAt: e.target.value })} error={showErrors && !f.votingOpensAt ? tf("issueVotingOpensAt") : undefined} />
          ) : null}
        </div>
      ) : null}
      {vote ? (
        <Panel>
          <Toggle checked={f.venueQr} onChange={(v) => set({ venueQr: v })} label={tf("venueQr")} description={tf("venueQrDesc")} />
        </Panel>
      ) : null}
    </>
  );
}

function TeamBlock({ f, set, staff }: { f: FormState; set: (p: Partial<FormState>) => void; staff: FormOptions["staff"] }) {
  const tf = useT("wsEventForm");
  if (staff === null) return <Notice tone="warning">{tf("teamMissing")}</Notice>;
  const groups = [
    ["entry", "crewEntry", staff.filter((s) => s.canEntry)],
    ["music", "crewMusic", staff.filter((s) => s.canMusic)],
  ] as const;
  const on = (memberId: string, role: "entry" | "music") => f.staff.some((s) => s.memberId === memberId && s.role === role);
  const toggle = (memberId: string, role: "entry" | "music") =>
    set({ staff: on(memberId, role) ? f.staff.filter((s) => !(s.memberId === memberId && s.role === role)) : [...f.staff, { memberId, role }] });
  return (
    <>
      {groups.map(([role, key, list]) => (
        <div key={role} className="flex flex-col gap-2">
          <GroupLabel hint={tf(role === "entry" ? "crewEntryHint" : "crewMusicHint")}>{tf(key)}</GroupLabel>
          {list.length ? (
            <div className="flex flex-wrap gap-2">
              {list.map((p) => (
                <button
                  key={p.memberId}
                  type="button"
                  aria-pressed={on(p.memberId, role)}
                  onClick={() => toggle(p.memberId, role)}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] py-1 pl-1 pr-3.5 text-[13px] font-extrabold",
                    on(p.memberId, role) ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink hover:border-line-strong",
                  )}
                >
                  <Avatar name={p.displayName} src={p.avatarUrl} size={28} />
                  {p.displayName || "—"}
                  {p.fromHostingVenue ? <span className="text-xs font-semibold text-muted">· {tf("fromVenue")}</span> : null}
                </button>
              ))}
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">{tf("crewNone")}</p>
          )}
        </div>
      ))}
      <Textarea label={tf("doorNotes")} optional={tf("optional")} placeholder={tf("doorNotesPh")} value={f.doorNotes} maxLength={1000} onChange={(e) => set({ doorNotes: e.target.value })} />
    </>
  );
}

function LinkPreview({ slug }: { slug: string }) {
  const tf = useT("wsEventForm");
  const toast = useToast();
  const path = `/events/${encodeURIComponent(slug)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      toast(tf("linkCopied"), "success");
    } catch {
      toast(tf("saveError"), "danger");
    }
  };
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-input bg-bg py-1.5 pl-3.5 pr-1.5">
      <span className="min-w-0 flex-1 truncate text-sm text-ink-2">{path}</span>
      <Button size="sm" variant="dark" icon={<Copy size={14} aria-hidden />} onClick={() => void copy()}>
        {tf("copyLink")}
      </Button>
    </div>
  );
}
