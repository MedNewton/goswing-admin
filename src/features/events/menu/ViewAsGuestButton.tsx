"use client";

import { Eye } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button, useToast } from "@/ui";
import { previewLinkAction } from "../actions";
import type { EventStatus } from "../types";

/** Published events open their public page; drafts ask route 265 for a preview link. */
export function useViewAsGuest(event: { id: string; slug: string | null; status: EventStatus }) {
  const t = useT("wsEvents");
  const toast = useToast();
  return async () => {
    if (["published", "live", "completed"].includes(event.status)) {
      window.open(`/events/${encodeURIComponent(event.slug ?? event.id)}`, "_blank", "noopener");
      return;
    }
    // Open the tab synchronously so pop-up blockers allow it, then point it at the preview link.
    const win = window.open("about:blank", "_blank");
    const r = await previewLinkAction(event.id);
    if (r.ok) {
      if (win) win.location.href = r.data.url;
      else window.location.href = r.data.url;
      return;
    }
    win?.close();
    toast(r.code === "missing" ? t("previewMissing") : t("actionError"), "danger");
  };
}

export function ViewAsGuestButton({ eventId, slug, status }: { eventId: string; slug: string | null; status: EventStatus }) {
  const t = useT("wsEvents");
  const open = useViewAsGuest({ id: eventId, slug, status });
  return (
    <Button variant="secondary" size="lg" icon={<Eye size={16} aria-hidden />} onClick={() => void open()}>
      {t("viewAsGuest")}
    </Button>
  );
}
