"use client";

import { ImagePlus, Play, Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { Button, Spinner, useToast } from "@/ui";
import { uploadEventMediaAction } from "../actions";
import type { FormState } from "../formModel";
import { coverStyle } from "../ui";

const IMAGE = "image/jpeg,image/png,image/webp";
const VIDEO = "video/mp4,video/quicktime,video/webm";
const MAX_GALLERY = 12;

/** Section 2: cover and gallery (route 115 via the upload action). */
export function MediaPicker({ f, set, seed, showErrors }: { f: FormState; set: (patch: Partial<FormState>) => void; seed: string; showErrors: boolean }) {
  const tf = useT("wsEventForm");
  const toast = useToast();
  const coverRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"cover" | "gallery" | null>(null);

  const upload = async (file: File, kind: "eventHero" | "eventGallery") => {
    const fd = new FormData();
    fd.set("file", file);
    fd.set("kind", kind);
    const r = await uploadEventMediaAction(fd);
    if (r.ok) return r.data;
    toast(r.code === "file_size" ? tf("uploadTooLarge") : r.code === "file_type" ? tf("uploadBadType") : r.code === "missing" ? tf("uploadMissing") : tf("uploadError"), "danger");
    return null;
  };

  const onCover = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setBusy("cover");
    const r = await upload(file, "eventHero");
    setBusy(null);
    if (r) set({ heroImageUrl: r.url });
  };

  const onGallery = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy("gallery");
    const added: FormState["gallery"] = [];
    for (const file of Array.from(files).slice(0, MAX_GALLERY - f.gallery.length)) {
      const r = await upload(file, "eventGallery");
      if (r) added.push({ url: r.url, mediaType: r.mediaType });
    }
    setBusy(null);
    if (added.length) set({ gallery: [...f.gallery, ...added] });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="relative flex aspect-[3/2] w-full flex-col justify-end overflow-hidden rounded-panel p-4" style={coverStyle(f.heroImageUrl, seed)}>
          <span className="text-xs font-extrabold text-white/85">{tf("coverLabel")}</span>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="light" icon={busy === "cover" ? <Spinner /> : <ImagePlus size={14} aria-hidden />} disabled={busy !== null} onClick={() => coverRef.current?.click()}>
              {f.heroImageUrl ? tf("coverChange") : tf("coverAdd")}
            </Button>
          </div>
          <input ref={coverRef} type="file" accept={IMAGE} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onCover(e.target.files); e.target.value = ""; }} />
        </div>
        <div className="grid grid-cols-3 content-start gap-2">
          {f.gallery.map((g, i) => (
            <div key={`${g.url}-${i}`} className="relative aspect-square overflow-hidden rounded-tile bg-surface-2">
              {g.mediaType === "video" ? (
                <>
                  <video src={g.url} muted playsInline preload="metadata" className="size-full object-cover" />
                  <Play size={18} aria-hidden className="absolute left-2 top-2 text-white drop-shadow" />
                </>
              ) : (
                <span className="block size-full" style={{ backgroundImage: `url("${g.url.replace(/"/g, "%22")}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
              )}
              <button
                type="button"
                aria-label={tf("galleryRemove", { n: i + 1 })}
                onClick={() => set({ gallery: f.gallery.filter((_, j) => j !== i) })}
                className="absolute right-1.5 top-1.5 inline-flex size-7 items-center justify-center rounded-full border-none bg-ink/75 text-white"
              >
                <X size={13} aria-hidden />
              </button>
            </div>
          ))}
          {f.gallery.length < MAX_GALLERY ? (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => galleryRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-tile border-[1.5px] border-dashed border-line-strong bg-surface text-xs font-extrabold text-ink-2 hover:border-brand disabled:opacity-50"
            >
              {busy === "gallery" ? <Spinner /> : <Plus size={18} aria-hidden />}
              {tf("galleryAdd")}
            </button>
          ) : null}
          <input ref={galleryRef} type="file" multiple accept={`${IMAGE},${VIDEO}`} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onGallery(e.target.files); e.target.value = ""; }} />
        </div>
      </div>
      <p className="m-0 text-xs text-muted">{tf("mediaHint")}</p>
      {showErrors && !f.heroImageUrl ? (
        <p role="alert" className="m-0 text-xs font-bold text-danger">
          {tf("issueCover")}
        </p>
      ) : null}
    </div>
  );
}
