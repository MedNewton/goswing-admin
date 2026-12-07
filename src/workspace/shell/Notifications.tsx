"use client";

import { Bell } from "lucide-react";
import { useT } from "@/i18n/client";

/** Bell + notifications panel (design WS_NOTIFS). Owned by the bookings/door/guests agent. */
export function NotificationsBell() {
  const t = useT("ws");
  return (
    <button type="button" aria-label={t("notifications")} className="relative flex size-11 shrink-0 items-center justify-center rounded-full border-none bg-bg text-ink">
      <Bell size={20} strokeWidth={2.1} aria-hidden />
    </button>
  );
}
