"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldAlert, Trash2, X } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate, formatMoney, formatNumber } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Button, IconButton } from "@/ui/Button";
import { Chip } from "@/ui/Chip";
import { Input, Select, Textarea } from "@/ui/Field";
import { Stars } from "@/ui/List";
import { Modal } from "@/ui/Modal";
import { Toggle } from "@/ui/Toggle";
import { useToast } from "@/ui/Toast";
import { ExportButton } from "@/features/bookings/ExportButton";
import { addGuestNote, banGuest, deleteGuestNote, eraseGuest, liftBan, setGuestTags } from "./actions";
import { BAN_REASONS, MANUAL_TAGS, TAG_TONE, type BanReason, type GuestProfile, type TagKey } from "./types";


export function GuestPanel({ g, timeZone, partnerName, closeHref }: { g: GuestProfile; timeZone: string; partnerName: string; closeHref: string }) {
  const t = useT("wsGuests");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [banOpen, setBanOpen] = useState(false);
  const [reason, setReason] = useState<BanReason>("aggressive");
  const [months, setMonths] = useState<1 | 3 | 6 | 12>(3);
  const [banNote, setBanNote] = useState("");
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseText, setEraseText] = useState("");

  const manual = g.tags.filter((x) => x.kind === "manual").map((x) => x.key);
  const computed = g.tags.filter((x) => x.kind === "computed");
  const fail = (code: string) => toast(code === "missing" ? t("unavailable") : code === "too_many" ? t("tooManyNotes") : t("errGeneric"), "danger");

  async function act(key: string, fn: () => Promise<{ ok: true } | { ok: false; code: string }>, ok: string, after?: () => void) {
    setBusy(key);
    const r = await fn();
    setBusy(null);
    if (!r.ok) return fail(r.code);
    toast(ok, "success");
    after?.();
    router.refresh();
  }

  const toggleTag = (k: TagKey) => {
    const next = manual.includes(k) ? manual.filter((x) => x !== k) : [...manual, k];
    void act(`tag-${k}`, () => setGuestTags(g.guestId, next), t("tagsSaved"));
  };

  const contact = g.email ?? (g.bookingsCount ? t("bookedTimes", { count: g.bookingsCount }) : t("emailHidden"));
  const links = [g.follows ? t("followsYou") : null, g.groupMember ? t("groupMember") : null].filter(Boolean).join(" · ");

  return (
    <aside aria-label={t("profileAria")} className="flex min-w-0 flex-col gap-5 rounded-card bg-surface p-6">
      <div className="flex items-start gap-4">
        <Avatar name={g.displayName} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="m-0 truncate text-xl font-extrabold text-ink">{g.displayName}</h2>
          <span className="truncate text-sm text-muted">{contact}</span>
          {links ? <span className="text-xs font-bold text-ink-2">{links}</span> : null}
        </div>
        <Link href={closeHref} aria-label={tc("close")} className="flex size-9 items-center justify-center rounded-full bg-bg text-ink">
          <X size={18} aria-hidden />
        </Link>
      </div>

      {g.ban ? (
        <div className="flex flex-col gap-2 rounded-tile bg-danger-soft p-4 text-sm text-danger">
          <span className="flex items-center gap-2 font-extrabold">
            <ShieldAlert size={16} aria-hidden />
            {t("bannedUntil", { date: formatDate(g.ban.until, "full", locale, timeZone) })}
          </span>
          <span>{[t(BAN_KEY[g.ban.reason]), g.ban.bannedBy ? t("bannedBy", { name: g.ban.bannedBy }) : null].filter(Boolean).join(" · ")}</span>
          {g.ban.note ? <span className="text-ink-2">{g.ban.note}</span> : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Stat label={t("statVisits")} value={formatNumber(g.visitsCount, locale)} />
        <Stat label={t("statLast")} value={formatDate(g.lastVisitAt, "dayShort", locale, timeZone)} />
        <Stat label={t("statSpent")} value={formatMoney(g.totalSpentCents, g.currency, locale)} />
        <Stat label={t("statRating")} value={g.avgRatingGiven !== null ? g.avgRatingGiven.toFixed(1) : "—"} />
      </div>

      <section className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-extrabold text-ink">{t("tags")}</h3>
        <div className="flex flex-wrap gap-2">
          {computed.map((x) => (
            <Badge key={x.key} tone={TAG_TONE[x.key]}>
              {t(`tag_${x.key}`)}
            </Badge>
          ))}
          {MANUAL_TAGS.map((k) => (
            <Chip key={k} on={manual.includes(k)} disabled={busy !== null} onClick={() => toggleTag(k)} className="h-[34px] text-xs">
              {t(`tag_${k}`)}
            </Chip>
          ))}
        </div>
        <p className="m-0 text-xs text-muted">{t("tagsHint")}</p>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-extrabold text-ink">{t("visits")}</h3>
        {g.visits.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t("noVisits")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {g.visits.slice(0, 6).map((v, i) => {
              const inner = (
                <>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-extrabold text-ink">{v.eventTitle}</span>
                    <span className="truncate text-xs text-muted">{[formatDate(v.startsAt, "day", locale, timeZone), v.ticketSummary].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-ink-2 tabular">{formatMoney(v.amountCents, v.currency, locale)}</span>
                </>
              );
              return (
                <li key={i}>
                  {v.reservationId ? (
                    <Link href={`/workspace/bookings/${v.reservationId}`} className="flex items-center justify-between gap-3 rounded-tile bg-bg px-4 py-3 no-underline hover:bg-surface-2">
                      {inner}
                    </Link>
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-tile bg-bg px-4 py-3">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {g.review ? (
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-extrabold text-ink">{t("review")}</h3>
          <div className="flex flex-col gap-1.5 rounded-tile bg-bg p-4">
            <Stars value={g.review.rating} />
            {g.review.comment ? <p className="m-0 text-sm text-ink-2">“{g.review.comment}”</p> : null}
            {g.review.eventTitle ? <span className="text-xs text-muted">{g.review.eventTitle}</span> : null}
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h3 className="m-0 text-sm font-extrabold text-ink">{t("notes")}</h3>
        {g.notes.map((n) => (
          <div key={n.id} className="flex items-start gap-2 rounded-tile bg-bg p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm text-ink [overflow-wrap:anywhere]">{n.text}</span>
              <span className="text-xs text-muted">{[n.author, formatDate(n.createdAt, "dayShort", locale, timeZone)].filter(Boolean).join(" · ")}</span>
            </div>
            <IconButton size="sm" aria-label={t("deleteNote")} disabled={busy !== null} onClick={() => void act(`note-${n.id}`, () => deleteGuestNote(g.guestId, n.id), t("noteDeleted"))}>
              <Trash2 size={14} aria-hidden />
            </IconButton>
          </div>
        ))}
        <Textarea aria-label={t("addNote")} placeholder={t("notePh")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} counter hint={t("noteHint")} />
        <div>
          <Button size="sm" variant="secondary" disabled={note.trim() === ""} loading={busy === "note"} onClick={() => void act("note", () => addGuestNote(g.guestId, note), t("noteAdded"), () => setNote(""))}>
            {t("addNote")}
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-tile border border-line-soft p-4">
        <Toggle
          checked={!!g.ban}
          disabled={busy !== null}
          label={t("banToggle")}
          description={t("banDesc", { name: partnerName })}
          onChange={(on) => (on ? setBanOpen(true) : void act("lift", () => liftBan(g.guestId), t("banLifted")))}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        <ExportButton kind="guest_data" filters={{ guestId: g.guestId }} fallback={null} label={t("exportData")} variant="secondary" size="sm" />
        <Button variant="ghost" size="sm" className="text-danger" onClick={() => setEraseOpen(true)}>
          {t("erase")}
        </Button>
      </div>

      <Modal
        open={banOpen}
        onClose={() => setBanOpen(false)}
        closeLabel={tc("close")}
        tone="danger"
        title={t("banTitle", { name: g.displayName })}
        sub={t("banSub")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setBanOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={banNote.trim() === ""}
              loading={busy === "ban"}
              onClick={() => void act("ban", () => banGuest(g.guestId, { reason, durationMonths: months, note: banNote }), t("banned"), () => setBanOpen(false))}
            >
              {t("banCta")}
            </Button>
          </>
        }
      >
        <Select label={t("banReason")} value={reason} onChange={(e) => setReason(e.target.value as BanReason)}>
          {BAN_REASONS.map((r) => (
            <option key={r} value={r}>
              {t(BAN_KEY[r])}
            </option>
          ))}
        </Select>
        <Select label={t("banDuration")} value={String(months)} onChange={(e) => setMonths(Number(e.target.value) as 1 | 3 | 6 | 12)}>
          {[1, 3, 6, 12].map((m) => (
            <option key={m} value={m}>
              {t("months", { count: m })}
            </option>
          ))}
        </Select>
        <Textarea label={t("banNote")} hint={t("banNoteHint")} value={banNote} onChange={(e) => setBanNote(e.target.value)} maxLength={500} counter />
      </Modal>

      <Modal
        open={eraseOpen}
        onClose={() => setEraseOpen(false)}
        closeLabel={tc("close")}
        tone="danger"
        title={t("eraseTitle", { name: g.displayName })}
        sub={t("eraseSub")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEraseOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={eraseText.trim().toUpperCase() !== t("eraseWord").toUpperCase()}
              loading={busy === "erase"}
              onClick={() =>
                void act("erase", () => eraseGuest(g.guestId), t("erased"), () => {
                  setEraseOpen(false);
                  router.replace(closeHref);
                })
              }
            >
              {t("eraseCta")}
            </Button>
          </>
        }
      >
        <Input label={t("eraseType", { word: t("eraseWord") })} value={eraseText} onChange={(e) => setEraseText(e.target.value)} autoComplete="off" />
      </Modal>
    </aside>
  );
}

const BAN_KEY = { aggressive: "br_aggressive", harassment: "br_harassment", fake_id: "br_fake_id", ticket_fraud: "br_ticket_fraud", other: "br_misc" } as const satisfies Record<BanReason, string>;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-tile bg-bg p-3">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-muted">{label}</span>
      <span className="truncate text-lg font-extrabold text-ink tabular">{value}</span>
    </div>
  );
}
