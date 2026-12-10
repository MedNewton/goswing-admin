"use client";

/* eslint-disable @next/next/no-img-element */
import { ArrowDown, ArrowUp, GripVertical, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatDate } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Input, Select, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { cn } from "@/ui/cn";
import { useToast } from "@/ui/Toast";
import { addGalleryItem, createTag, removeGalleryItem, reorderGallery, uploadMedia, type UploadKind } from "../actions";
import { useErrorText } from "../feedback";
import type { Result } from "../result";
import type { GalleryItem, HouseRule, RefundPolicy, RefundPolicyKind, Tag } from "../types";

/**
 * Building blocks shared by the venue edit form (S_WsVenueEdit) and the
 * organizer page edit form (S_WsOrgPageEdit).
 */

// ---------------------------------------------------------------------------
// Layout: section nav (220px column on desktop, chip strip on phones) + cards
// ---------------------------------------------------------------------------

export type NavSection = { id: string; label: string; done: boolean; danger?: boolean };

export function EditLayout({ sections, children, footer }: { sections: NavSection[]; children: ReactNode; footer: ReactNode }) {
  const t = useT("wsVenues");
  const [active, setActive] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sections]);

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <nav aria-label={t("sectionsNav")} className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:sticky lg:top-24 lg:mx-0 lg:w-[220px] lg:shrink-0 lg:flex-col lg:overflow-visible lg:rounded-panel lg:bg-surface lg:p-2.5 lg:px-2.5">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={active === s.id ? "true" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full px-3.5 py-2.5 text-sm font-bold no-underline lg:rounded-field",
              active === s.id ? "bg-ink text-white hover:text-white lg:bg-brand-soft lg:text-brand-ink lg:hover:text-brand-ink" : "bg-surface text-ink-2 hover:text-ink lg:bg-transparent",
              s.danger && active !== s.id && "text-danger hover:text-danger",
            )}
          >
            {!s.danger ? <span aria-hidden className={cn("size-2 shrink-0 rounded-full", s.done ? "bg-success" : "bg-line-strong")} /> : null}
            {s.label}
          </a>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {children}
        {footer}
      </div>
    </div>
  );
}

export function EditSection({ id, title, sub, children, tone, aside }: { id: string; title: string; sub?: ReactNode; children: ReactNode; tone?: "danger"; aside?: ReactNode }) {
  return (
    <section id={id} className={cn("flex scroll-mt-24 flex-col gap-4 rounded-card bg-surface p-5 sm:p-6", tone === "danger" && "border-[1.5px] border-danger-soft")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <h2 className={cn("m-0 text-xl font-extrabold", tone === "danger" ? "text-danger" : "text-ink")}>{title}</h2>
          {sub ? <p className="m-0 text-sm text-muted">{sub}</p> : null}
        </span>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Grid({ children, min = 220 }: { children: ReactNode; min?: number }) {
  return <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))` }}>{children}</div>;
}

export function SummaryChips({ items }: { items: { label: string; value: string | null }[] }) {
  const t = useT("wsVenues");
  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))]">
      {items.map((i) => (
        <span key={i.label} className="flex min-w-0 flex-col gap-0.5 rounded-tile bg-surface px-4 py-3">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">{i.label}</span>
          <span className={cn("truncate text-sm font-extrabold", i.value ? "text-ink" : "text-subtle")}>{i.value ?? t("notSet")}</span>
        </span>
      ))}
    </div>
  );
}

/** Sticky bar at the bottom of the form: dirty note, Cancel, Save. */
export function SaveBar({ dirty, busy, onSave, onCancel, error }: { dirty: boolean; busy: boolean; onSave: () => void; onCancel: () => void; error?: string | null }) {
  const t = useT("wsVenues");
  const c = useT("common");
  return (
    <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-panel bg-ink px-5 py-3.5 text-white shadow-[var(--shadow-pop)]">
      <span className={cn("text-sm font-bold", error ? "text-[#FFB4B4]" : "text-[#D8D3E8]")} role={error ? "alert" : undefined}>
        {error ?? (dirty ? t("unsaved") : t("allSaved"))}
      </span>
      <span className="flex gap-2">
        <Button variant="ghost" className="text-white hover:bg-white/10" onClick={onCancel} disabled={busy || !dirty}>
          {c("cancel")}
        </Button>
        <Button onClick={onSave} loading={busy} disabled={!dirty}>
          {busy ? c("saving") : t("saveChanges")}
        </Button>
      </span>
    </div>
  );
}

/** Warn before leaving with unsaved changes (reload / tab close). */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
  }, [dirty]);
}

// ---------------------------------------------------------------------------
// Single image upload (logo / cover)
// ---------------------------------------------------------------------------

export function ImageField({ kind, value, onChange, label, hint, shape }: { kind: UploadKind; value: string | null; onChange: (url: string | null) => void; label: string; hint: string; shape: "logo" | "cover" }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const r = await uploadMedia(fd);
    setBusy(false);
    if (input.current) input.current.value = "";
    if (!r.ok) return toast(errorText(r), "danger");
    onChange(r.data.url);
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-sm font-bold text-ink">{label}</span>
      <div className={cn("flex items-center gap-4", shape === "cover" && "flex-col items-stretch")}>
        <div
          className={cn(
            "relative shrink-0 overflow-hidden bg-surface-2",
            shape === "logo" ? "size-[88px] rounded-[22px]" : "aspect-[16/9] w-full rounded-panel art-stripes",
          )}
        >
          {value ? <img src={value} alt="" className="size-full object-cover" /> : null}
          {busy ? <span className="absolute inset-0 grid place-items-center bg-white/60 text-sm font-bold text-ink">{t("uploading")}</span> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={<ImagePlus size={16} />} onClick={() => input.current?.click()} disabled={busy}>
              {value ? t("replace") : c("upload")}
            </Button>
            {value ? (
              <Button variant="ghost" size="sm" onClick={() => onChange(null)} disabled={busy}>
                {c("remove")}
              </Button>
            ) : null}
          </span>
          <span className="text-xs text-muted">{hint}</span>
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Gallery (saved right away through the gallery routes, not with "Save")
// ---------------------------------------------------------------------------

const GALLERY_MAX = 30;

export function GalleryEditor({ venueId, initial, kind, note }: { venueId: string | null; initial: GalleryItem[]; kind: UploadKind; note?: string }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const errorText = useErrorText();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState(initial);
  const [uploading, setUploading] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [reorderOff, setReorderOff] = useState(false);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, GALLERY_MAX - items.length);
    if (list.length < files.length) toast(t("errGalleryFull"), "danger");
    setUploading(list.length);
    for (const file of list) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const up = await uploadMedia(fd);
      if (!up.ok) {
        toast(errorText(up), "danger");
      } else {
        const r = await addGalleryItem(venueId, up.data.url, up.data.mediaType);
        if (r.ok) setItems((x) => [...x, r.data]);
        else toast(errorText(r), "danger");
      }
      setUploading((n) => n - 1);
    }
    if (input.current) input.current.value = "";
  }

  async function remove(id: string) {
    const prev = items;
    setItems((x) => x.filter((i) => i.id !== id));
    const r = await removeGalleryItem(venueId, id);
    if (!r.ok) {
      setItems(prev);
      toast(errorText(r), "danger");
    } else toast(t("photoRemoved"), "success");
  }

  async function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const prev = items;
    const next = [...items];
    const [it] = next.splice(from, 1);
    if (!it) return;
    next.splice(to, 0, it);
    setItems(next);
    const r = await reorderGallery(venueId, next.map((i) => i.id));
    if (!r.ok) {
      setItems(prev);
      if (r.code === "missing") setReorderOff(true);
      toast(errorText(r), "danger");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-ink">
          {t("gallery")} <span className="font-semibold text-muted">· {t("galleryCount", { n: items.length, max: GALLERY_MAX })}</span>
        </span>
        <Button variant="secondary" size="sm" icon={<Plus size={16} />} onClick={() => input.current?.click()} disabled={uploading > 0 || items.length >= GALLERY_MAX}>
          {t("addPhotos")}
        </Button>
      </span>
      {note ? <p className="m-0 text-xs text-muted">{note}</p> : null}
      {items.length === 0 && uploading === 0 ? (
        <button type="button" onClick={() => input.current?.click()} className="flex h-32 flex-col items-center justify-center gap-1 rounded-panel border-[1.5px] border-dashed border-line-strong bg-bg text-sm font-bold text-ink-2">
          <ImagePlus size={22} aria-hidden />
          {t("galleryEmpty")}
        </button>
      ) : (
        <ul className="m-0 grid list-none gap-2.5 p-0 [grid-template-columns:repeat(auto-fill,minmax(130px,1fr))]">
          {items.map((it, i) => (
            <li
              key={it.id}
              draggable={!reorderOff}
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag !== null) void move(drag, i);
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              className={cn("group relative aspect-square overflow-hidden rounded-tile bg-surface-2", drag === i && "opacity-50")}
            >
              {it.mediaType === "video" ? (
                it.thumbnailUrl ? <img src={it.thumbnailUrl} alt="" className="size-full object-cover" /> : <video src={it.url} muted playsInline preload="metadata" className="size-full object-cover" />
              ) : (
                <img src={it.url} alt={it.caption ?? ""} className="size-full object-cover" />
              )}
              {i === 0 ? <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-extrabold text-white">{t("coverFirst")}</span> : null}
              {it.mediaType === "video" ? <span className="absolute bottom-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-extrabold text-white">{t("video")}</span> : null}
              <span className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1">
                {!reorderOff ? (
                  <>
                    <span aria-hidden className="mr-auto hidden cursor-grab rounded-full bg-white/90 p-1.5 text-ink sm:inline-flex">
                      <GripVertical size={14} />
                    </span>
                    <IconMini label={t("moveEarlier")} onClick={() => move(i, i - 1)} disabled={i === 0}>
                      <ArrowUp size={14} />
                    </IconMini>
                    <IconMini label={t("moveLater")} onClick={() => move(i, i + 1)} disabled={i === items.length - 1}>
                      <ArrowDown size={14} />
                    </IconMini>
                  </>
                ) : null}
                <IconMini label={c("remove")} onClick={() => remove(it.id)} danger>
                  <Trash2 size={14} />
                </IconMini>
              </span>
            </li>
          ))}
          {Array.from({ length: uploading }, (_, i) => (
            <li key={`up${i}`} className="grid aspect-square place-items-center rounded-tile bg-surface-2 text-xs font-bold text-muted">
              {t("uploading")}
            </li>
          ))}
        </ul>
      )}
      <span className="text-xs text-muted">{t("galleryHint")}</span>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" className="sr-only" tabIndex={-1} aria-label={t("addPhotos")} onChange={(e) => addFiles(e.target.files)} />
    </div>
  );
}

function IconMini({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={cn("inline-flex size-8 items-center justify-center rounded-full bg-white/95 disabled:opacity-40", danger ? "text-danger" : "text-ink")}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Tag groups with "+ Add your own"
// ---------------------------------------------------------------------------

export type TagGroup = { type: string; title: string; hint?: string; single?: boolean };

export function TagGroups({ groups, catalog, selected, onChange }: { groups: TagGroup[]; catalog: Record<string, Tag[]> | null; selected: Tag[]; onChange: (tags: Tag[]) => void }) {
  const t = useT("wsVenues");
  const [extra, setExtra] = useState<Record<string, Tag[]>>({});
  const ids = new Set(selected.map((s) => s.id));

  if (!catalog) {
    return selected.length ? (
      <span className="flex flex-wrap gap-1.5">
        {selected.map((s) => (
          <span key={s.id} className="rounded-full bg-brand-soft px-3 py-1.5 text-[13px] font-bold text-brand-ink">
            {s.label}
          </span>
        ))}
      </span>
    ) : (
      <p className="m-0 text-sm text-muted">{t("tagsUnavailable")}</p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => {
        const own = extra[g.type] ?? [];
        const pool = [...(catalog[g.type] ?? []), ...own, ...selected.filter((s) => s.type === g.type)];
        const uniq = pool.filter((x, i) => pool.findIndex((y) => y.id === x.id) === i);
        const toggle = (tag: Tag) => {
          if (ids.has(tag.id)) onChange(selected.filter((s) => s.id !== tag.id));
          else onChange([...(g.single ? selected.filter((s) => s.type !== g.type) : selected), tag]);
        };
        return (
          <fieldset key={g.type} className="m-0 flex flex-col gap-2 border-none p-0">
            <legend className="mb-2 p-0 text-sm font-bold text-ink">
              {g.title}
              {g.hint ? <span className="font-semibold text-muted"> · {g.hint}</span> : null}
            </legend>
            <span className="flex flex-wrap gap-1.5">
              {uniq.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={ids.has(tag.id)}
                  onClick={() => toggle(tag)}
                  className={cn("inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-bold", ids.has(tag.id) ? "bg-ink text-white" : "bg-bg text-ink-2 hover:bg-surface-2")}
                >
                  {tag.label}
                </button>
              ))}
              {CUSTOM_TAG_TYPES.has(g.type) ? (
                <AddTag
                  type={g.type}
                  onAdded={(tag) => {
                    setExtra((e) => ({ ...e, [g.type]: [...(e[g.type] ?? []), tag] }));
                    toggle(tag);
                  }}
                />
              ) : null}
            </span>
          </fieldset>
        );
      })}
    </div>
  );
}

/** Route 74 only creates these types; venue categories are a fixed list. */
const CUSTOM_TAG_TYPES = new Set(["party_type", "music_style", "extra_service", "audience"]);

function AddTag({ type, onAdded }: { type: string; onAdded: (t: Tag) => void }) {
  const t = useT("wsVenues");
  const toast = useToast();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!label.trim()) return;
    setBusy(true);
    const r = await createTag(type, label);
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    onAdded(r.data);
    setLabel("");
    setOpen(false);
  }

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center rounded-full border-[1.5px] border-dashed border-line-strong px-3.5 text-[13px] font-bold text-ink-2">
        {t("addOwnTag")}
      </button>
    );
  return (
    <span className="inline-flex h-9 items-center gap-1 rounded-full bg-bg pl-3 pr-1">
      <input
        autoFocus
        value={label}
        maxLength={24}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape") setOpen(false);
        }}
        aria-label={t("newTag")}
        placeholder={t("newTag")}
        className="w-32 border-none bg-transparent text-[13px] font-bold text-ink outline-none"
      />
      <button type="button" onClick={submit} disabled={busy || !label.trim()} className="h-7 rounded-full bg-ink px-3 text-xs font-extrabold text-white disabled:opacity-40">
        {t("addTag")}
      </button>
      <button type="button" aria-label={t("cancelTag")} onClick={() => setOpen(false)} className="grid size-7 place-items-center rounded-full text-muted">
        <X size={14} />
      </button>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Policies: refund + house rules
// ---------------------------------------------------------------------------

const REFUND_KINDS: RefundPolicyKind[] = ["goswing_standard", "until_48h", "none", "custom"];

export function RefundEditor({ value, onChange, label }: { value: RefundPolicy | null; onChange: (v: RefundPolicy) => void; label: string }) {
  const t = useT("wsVenues");
  const kind = value?.kind ?? "goswing_standard";
  return (
    <div className="flex flex-col gap-3">
      <Select label={label} value={kind} onChange={(e) => onChange({ kind: e.target.value as RefundPolicyKind, details: e.target.value === "custom" ? value?.details ?? "" : null })}>
        {REFUND_KINDS.map((k) => (
          <option key={k} value={k}>
            {t(`refund_${k}`)}
          </option>
        ))}
      </Select>
      <p className="m-0 text-xs text-muted">{t(`refundHelp_${kind}`)}</p>
      {kind === "custom" ? (
        <Textarea label={t("refundDetails")} value={value?.details ?? ""} maxLength={500} counter onChange={(e) => onChange({ kind, details: e.target.value })} error={!value?.details?.trim() ? t("refundDetailsNeeded") : undefined} />
      ) : null}
    </div>
  );
}

export function RulesEditor({ rules, onChange, title, empty }: { rules: HouseRule[]; onChange: (r: HouseRule[]) => void; title: string; empty: string }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<HouseRule>({ title: "", description: "" });

  function open(i: number | "new") {
    setDraft(i === "new" ? { title: "", description: "" } : rules[i] ?? { title: "", description: "" });
    setEditing(i);
  }
  function commit() {
    const r = { title: draft.title.trim(), description: draft.description.trim() };
    if (!r.title) return;
    onChange(editing === "new" ? [...rules, r] : rules.map((x, i) => (i === editing ? r : x)));
    setEditing(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-ink">{title}</span>
        <Button variant="secondary" size="sm" icon={<Plus size={16} />} onClick={() => open("new")} disabled={rules.length >= 20}>
          {t("addRule")}
        </Button>
      </span>
      {rules.length === 0 ? <p className="m-0 text-sm text-muted">{empty}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rules.map((r, i) => (
          <li key={`${r.title}-${i}`} className="flex items-start gap-3 rounded-tile bg-bg px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <strong className="break-words text-sm text-ink">{r.title}</strong>
              {r.description ? <span className="break-words text-[13px] text-ink-2">{r.description}</span> : null}
            </span>
            <button type="button" onClick={() => open(i)} className="text-[13px] font-extrabold text-brand">
              {c("edit")}
            </button>
            <button type="button" aria-label={c("remove")} onClick={() => onChange(rules.filter((_, j) => j !== i))} className="grid size-7 place-items-center rounded-full text-muted hover:text-danger">
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? t("addRuleTitle") : t("editRuleTitle")}
        closeLabel={c("close")}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              {c("cancel")}
            </Button>
            <Button onClick={commit} disabled={!draft.title.trim()}>
              {editing === "new" ? t("addRule") : c("save")}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input label={t("ruleTitle")} value={draft.title} maxLength={60} placeholder={t("ruleTitlePh")} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <Textarea label={t("ruleDescription")} optional={c("optional")} value={draft.description} maxLength={500} counter onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </div>
      </Modal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Social handles + website
// ---------------------------------------------------------------------------

export const SOCIALS = [
  { key: "instagramHandle", label: "Instagram", ph: "@yourplace" },
  { key: "tiktokHandle", label: "TikTok", ph: "@yourplace" },
  { key: "facebookHandle", label: "Facebook", ph: "yourplace" },
  { key: "snapchatHandle", label: "Snapchat", ph: "yourplace" },
  { key: "youtubeHandle", label: "YouTube", ph: "@yourplace" },
  { key: "twitterHandle", label: "X", ph: "@yourplace" },
] as const;

export const isEmail = (v: string) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const isUrlish = (v: string) => !v || /^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(v);

// ---------------------------------------------------------------------------
// Verification (read-only) and danger zone
// ---------------------------------------------------------------------------

export function VerificationBlock({ status, verifiedAt }: { status: string | null; verifiedAt: string | null }) {
  const t = useT("wsVenues");
  const locale = useLocale();
  const s = status ?? "needed";
  const tone = s === "verified" ? "bg-success-soft text-success" : s === "rejected" ? "bg-danger-soft text-danger" : s === "needed" ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand-ink";
  const key = s === "verified" ? "verVerified" : s === "rejected" ? "verRejected" : s === "needed" ? "verNeeded" : "verPending";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className={cn("rounded-full px-3 py-1.5 text-[13px] font-extrabold", tone)}>{t(`${key}Badge`)}</span>
      <span className="min-w-0 flex-1 text-sm text-ink-2">{verifiedAt && s === "verified" ? t("verVerifiedOn", { date: formatDate(verifiedAt, "day", locale) }) : t(`${key}Body`)}</span>
      {s !== "verified" ? (
        <a href="/workspace/verification" className="text-sm font-extrabold">
          {t("verOpen")}
        </a>
      ) : null}
    </div>
  );
}

export function DeactivateBlock({ name, isOwner, isActive, body, onDeactivate, onReactivate }: { name: string; isOwner: boolean; isActive: boolean; body: string; onDeactivate: (confirmName: string) => Promise<Result>; onReactivate: () => Promise<Result> }) {
  const t = useT("wsVenues");
  const c = useT("common");
  const toast = useToast();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const match = typed.trim() === name.trim();

  async function run() {
    setBusy(true);
    const r = isActive ? await onDeactivate(typed.trim()) : await onReactivate();
    setBusy(false);
    if (!r.ok) return toast(errorText(r), "danger");
    toast(isActive ? t("deactivated") : t("reactivated"), "success");
    setOpen(false);
    setTyped("");
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="m-0 min-w-0 flex-[1_1_280px] text-sm text-ink-2">{isActive ? body : t("inactiveBody")}</p>
      <span className="flex flex-col items-end gap-1">
        {isActive ? (
          <Button variant="danger" onClick={() => setOpen(true)} disabled={!isOwner}>
            {t("deactivate")}
          </Button>
        ) : (
          <Button variant="secondary" onClick={run} loading={busy} disabled={!isOwner}>
            {t("reactivate")}
          </Button>
        )}
        {!isOwner ? <span className="text-xs text-muted">{t("onlyOwners")}</span> : null}
      </span>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        tone="danger"
        size="sm"
        title={t("deactivateTitle", { name })}
        sub={body}
        closeLabel={c("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {c("cancel")}
            </Button>
            <Button variant="danger" onClick={run} loading={busy} disabled={!match}>
              {t("deactivate")}
            </Button>
          </>
        }
      >
        <Input label={t("typeToConfirm", { name })} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </Modal>
    </div>
  );
}
