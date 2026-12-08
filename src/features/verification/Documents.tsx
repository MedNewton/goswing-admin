"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, IdCard, Link2, MapPin, Music, Paperclip, Trash2, Wine } from "lucide-react";
import { useT } from "@/i18n/client";
import { Badge, type Tone } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { deleteDocumentAction, uploadDocumentAction } from "./actions";
import { errKey } from "./shared";
import type { DocType, VDocument } from "./types";

const ICONS: Record<DocType, React.ReactNode> = {
  registration: <FileText size={20} />,
  legal_rep_id: <IdCard size={20} />,
  venue_address: <MapPin size={20} />,
  alcohol_licence: <Wine size={20} />,
  past_events: <Music size={20} />,
};

/** "Upload your documents" (route 235 upload/replace, 236 remove). */
export function Documents({ docs, kind, disabled }: { docs: VDocument[]; kind: "venue" | "organizer"; disabled: boolean }) {
  const t = useT("wsVerification");
  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-extrabold tracking-[0.1em] text-muted">{t("docsEyebrow")}</span>
        <h2 className="m-0 text-lg font-extrabold text-ink">{t("docsTitle")}</h2>
        <p className="m-0 text-sm leading-relaxed text-muted">{kind === "venue" ? t("docsSubVenue") : t("docsSubOrg")}</p>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {docs.map((d) => (
          <DocRow key={`${d.type}-${d.venueId ?? ""}`} d={d} kind={kind} disabled={disabled} />
        ))}
      </ul>
    </section>
  );
}

function DocRow({ d, kind, disabled }: { d: VDocument; kind: "venue" | "organizer"; disabled: boolean }) {
  const t = useT("wsVerification");
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "delete" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const closeConfirm = useCallback(() => setConfirm(false), []);
  const closeLinks = useCallback(() => setLinksOpen(false), []);

  const name = d.type === "registration" ? t(kind === "venue" ? "doc_registration_venue" : "doc_registration_org") : t(`doc_${d.type}`);
  const desc = d.type === "registration" ? t(kind === "venue" ? "docDesc_registration_venue" : "docDesc_registration_org") : t(`docDesc_${d.type}`);
  const req = d.requirement === "required" ? t("reqRequired") : d.requirement === "if_applicable" ? t("reqIfApplicable") : t("reqOptional");
  const states: Record<VDocument["state"], [string, Tone]> = {
    missing: [t("stateMissing"), "warning"],
    uploaded: [t("stateUploaded"), "brand"],
    approved: [t("stateApproved"), "success"],
    rejected: [t("stateRejected"), "danger"],
  };
  const [stateLabel, stateTone] = states[d.state];
  const has = d.state !== "missing";
  const strong = d.state === "missing" || d.state === "rejected";

  async function send(fd: FormData) {
    setBusy("upload");
    const r = await uploadDocumentAction(fd);
    setBusy(null);
    if (r.ok) {
      toast(t("uploaded"), "success");
      router.refresh();
      return true;
    }
    toast(t(errKey(r.code)), "danger");
    return false;
  }

  async function onFile(files: FileList | null) {
    const f = files?.[0];
    if (input.current) input.current.value = "";
    if (!f) return;
    if (!["application/pdf", "image/jpeg", "image/png"].includes(f.type)) return toast(t("errType"), "danger");
    if (f.size > 10 * 1024 * 1024) return toast(t("errSize"), "danger");
    const fd = new FormData();
    fd.append("type", d.type);
    if (d.venueId) fd.append("venueId", d.venueId);
    fd.append("file", f);
    await send(fd);
  }

  async function remove() {
    if (!d.id) return;
    setBusy("delete");
    const r = await deleteDocumentAction(d.id);
    setBusy(null);
    setConfirm(false);
    if (r.ok) {
      toast(t("removed"));
      router.refresh();
    } else toast(t(errKey(r.code)), "danger");
  }

  return (
    <li className={cn("flex min-w-0 flex-wrap items-center gap-3.5 rounded-panel p-4 sm:flex-nowrap", d.state === "rejected" ? "bg-danger-soft/60" : "bg-bg")}>
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-input bg-surface text-brand-ink">
        {ICONS[d.type]}
      </span>
      <span className="flex min-w-0 flex-1 basis-[220px] flex-col gap-0.5">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <b className="text-ink">
            {name}
            {d.venueName ? <span className="font-semibold text-muted"> · {d.venueName}</span> : null}
          </b>
          <Badge tone={d.requirement === "required" ? "live" : "outline"} size="sm">
            {req}
          </Badge>
        </span>
        <span className="text-sm text-muted">{desc}</span>
        {d.fileName ? (
          <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-bold text-ink">
            <Paperclip size={14} className="shrink-0" aria-hidden />
            <span className="truncate">{d.fileName}</span>
          </span>
        ) : d.links.length ? (
          <span className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
            <Link2 size={14} aria-hidden />
            {t("links", { count: d.links.length })}
          </span>
        ) : null}
        {d.state === "rejected" && d.rejectionReason ? <span className="text-[13px] font-bold text-danger">{d.rejectionReason}</span> : null}
      </span>
      <span className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
        <Badge tone={stateTone} size="sm">
          {stateLabel}
        </Badge>
        <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(e) => void onFile(e.target.files)} />
        {d.type === "past_events" ? (
          <Button size="sm" variant="secondary" disabled={disabled || !!busy} onClick={() => setLinksOpen(true)}>
            {t("addLinks")}
          </Button>
        ) : null}
        <Button size="sm" variant={strong ? "primary" : "secondary"} disabled={disabled || !!busy} loading={busy === "upload"} onClick={() => input.current?.click()}>
          {has ? t("replace") : t("upload")}
        </Button>
        {has && d.id && d.state !== "approved" && !disabled ? (
          <button
            type="button"
            aria-label={t("removeDoc", { name })}
            disabled={!!busy}
            onClick={() => setConfirm(true)}
            className="flex size-9 items-center justify-center rounded-full border-none bg-transparent text-muted hover:bg-surface hover:text-danger disabled:opacity-50"
          >
            <Trash2 size={16} aria-hidden />
          </button>
        ) : null}
      </span>

      <Modal
        open={confirm}
        onClose={closeConfirm}
        title={t("remove")}
        size="sm"
        tone="danger"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={closeConfirm} disabled={busy === "delete"}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={() => void remove()} loading={busy === "delete"}>
              {t("remove")}
            </Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-2">{t("removeConfirm")}</p>
      </Modal>

      {d.type === "past_events" ? (
        <LinksModal
          open={linksOpen}
          onClose={closeLinks}
          initial={d.links}
          busy={busy === "upload"}
          onSave={async (links) => {
            const fd = new FormData();
            fd.append("type", "past_events");
            fd.append("links", JSON.stringify(links));
            if (await send(fd)) setLinksOpen(false);
          }}
        />
      ) : null}
    </li>
  );
}

function LinksModal({ open, onClose, initial, busy, onSave }: { open: boolean; onClose: () => void; initial: string[]; busy: boolean; onSave: (links: string[]) => Promise<void> }) {
  const t = useT("wsVerification");
  const [text, setText] = useState(initial.join("\n"));
  const [error, setError] = useState(false);
  const links = text
    .split(/\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const valid = links.filter((x) => /^https:\/\/\S+\.\S+/.test(x)).slice(0, 10);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("linksTitle")}
      sub={t("linksSub")}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button
            loading={busy}
            onClick={() => {
              if (valid.length === 0 || valid.length !== links.length) return setError(true);
              void onSave(valid);
            }}
          >
            {t("save")}
          </Button>
        </>
      }
    >
      <Textarea
        label={t("linksLabel")}
        rows={6}
        value={text}
        placeholder="https://"
        onChange={(e) => {
          setText(e.target.value);
          setError(false);
        }}
        error={error ? t("linksInvalid") : undefined}
      />
    </Modal>
  );
}
