"use client";

import { useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n/client";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { uploadImageAction } from "./actions";
import type { FieldError, WizardState } from "./model";

export type StepProps = { s: WizardState; set: (patch: Partial<WizardState>) => void; errors: FieldError[] };

/** White section card with the design's icon tile + eyebrow + title + sub. */
export function Section({ icon, eyebrow, title, sub, children, className }: { icon: ReactNode; eyebrow: string; title: string; sub?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-[18px] rounded-card bg-surface p-5 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7", className)}>
      <div className="flex items-start gap-3.5">
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-tile bg-brand-soft text-brand-ink">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-[0.08em] text-live-ink">{eyebrow}</div>
          <h2 className="m-0 mt-0.5 text-[20px] font-extrabold tracking-[-0.01em] text-ink sm:text-[22px]">{title}</h2>
          {sub ? <p className="m-0 mt-0.5 text-[15px] leading-relaxed text-muted">{sub}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Group label + hint above a row of options. */
export function GroupLabel({ label, hint, optional }: { label: string; hint?: string; optional?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[13px] font-extrabold text-ink">
        {label}
        {optional ? <span className="font-semibold text-muted"> · {optional}</span> : null}
      </span>
      {hint ? <span className="text-[13px] text-muted">{hint}</span> : null}
    </div>
  );
}

/** Single choice as bordered buttons (design "seg"). Wraps on phones. */
export function SegPick<V extends string | number>({ value, onChange, options, label }: { value: V; onChange: (v: V) => void; options: { value: V; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-11 whitespace-nowrap rounded-input border-2 px-4 text-[15px] font-extrabold transition-colors",
              on ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink hover:border-line-strong",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** CSS background for an uploaded image URL (quoted, so any URL is safe). */
export const bgImage = (url: string) => ({ backgroundImage: `url(${JSON.stringify(url)})`, backgroundSize: "cover", backgroundPosition: "center" });

type Kind = "avatar" | "organizerImage";

/** Upload one image through route 115; toasts the error and returns null on failure. */
export function useImageUpload() {
  const t = useT("onboarding");
  const toast = useToast();
  return async (file: File, kind: Kind): Promise<string | null> => {
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast(t("upType"), "danger");
      return null;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast(t("upSize"), "danger");
      return null;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const r = await uploadImageAction(fd);
    if (r.ok) return r.url;
    const key = r.code === "type" ? "upType" : r.code === "size" ? "upSize" : r.code === "missing" ? "upMissing" : r.code === "forbidden" ? "upForbidden" : "upError";
    toast(t(key), "danger");
    return null;
  };
}

/** A button that opens the file picker and uploads the chosen image. */
export function UploadButton({ kind, onUploaded, children, className, multiple, max = 1, ariaLabel }: { kind: Kind; onUploaded: (urls: string[]) => void; children: ReactNode; className?: string; multiple?: boolean; max?: number; ariaLabel?: string }) {
  const t = useT("onboarding");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = useImageUpload();

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    const urls: string[] = [];
    for (const f of Array.from(files).slice(0, Math.max(1, max))) {
      const url = await upload(f, kind);
      if (url) urls.push(url);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (urls.length > 0) onUploaded(urls);
  }

  return (
    <>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple={multiple} className="hidden" onChange={(e) => void onPick(e.target.files)} />
      <button type="button" aria-label={ariaLabel} aria-busy={busy} disabled={busy} onClick={() => input.current?.click()} className={className}>
        {busy ? t("uploading") : children}
      </button>
    </>
  );
}

export const outlineBtn =
  "inline-flex h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-line bg-surface px-5 text-sm font-extrabold text-ink transition-colors hover:border-line-strong disabled:opacity-60";
export const removeBtn = "h-[42px] shrink-0 whitespace-nowrap border-none bg-transparent px-1 text-sm font-extrabold text-danger hover:underline";
