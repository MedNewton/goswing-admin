"use client";

import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/ui/cn";
import { useToast } from "@/ui/Toast";
import { saveNotificationPrefAction } from "./actions";
import { settingsError } from "./errors";
import type { NotifPref, NotifType } from "./data";

type Title = "n_newBooking" | "n_dailySummary" | "n_hostingRequest" | "n_reportsReviews" | "n_refundsDisputes" | "n_payouts" | "n_teamActivity";

const LABEL: Record<NotifType, [Title, `${Title}_d`]> = {
  newBooking: ["n_newBooking", "n_newBooking_d"],
  dailySummary: ["n_dailySummary", "n_dailySummary_d"],
  hostingRequest: ["n_hostingRequest", "n_hostingRequest_d"],
  reportsReviews: ["n_reportsReviews", "n_reportsReviews_d"],
  refundsDisputes: ["n_refundsDisputes", "n_refundsDisputes_d"],
  payouts: ["n_payouts", "n_payouts_d"],
  teamActivity: ["n_teamActivity", "n_teamActivity_d"],
};

/** Partner notification switches, email and push (routes 253 / 254). Each switch saves at once. */
export function NotificationsForm({ initial }: { initial: NotifPref[] }) {
  const t = useT("wsSettings");
  const toast = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [, startTransition] = useTransition();

  const flip = (type: NotifType, channel: "email" | "push", on: boolean) => {
    const before = prefs;
    setPrefs((xs) => xs.map((x) => (x.type === type ? { ...x, [channel]: on } : x)));
    startTransition(async () => {
      const r = await saveNotificationPrefAction(type, channel, on);
      if (!r.ok) {
        setPrefs(before);
        toast(settingsError(t, r.code), "danger");
      }
    });
  };

  return (
    <div className="flex flex-col">
      <div aria-hidden className="flex gap-3 pb-2 text-xs font-extrabold uppercase tracking-[0.06em] text-muted">
        <span className="min-w-0 flex-1">{t("colNotify")}</span>
        <span className="w-14 text-center">{t("colEmail")}</span>
        <span className="w-14 text-center">{t("colPush")}</span>
      </div>
      <ul className="m-0 list-none p-0">
        {prefs.map((p) => {
          const [title, desc] = LABEL[p.type];
          const label = t(title);
          return (
            <li key={p.type} className="flex items-center gap-3 border-t border-line-soft py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-extrabold text-ink">{label}</span>
                <span className="text-xs text-muted">{t(desc)}</span>
              </span>
              <span className="flex w-14 justify-center">
                {p.channels.includes("email") ? <Switch checked={p.email} label={t("emailAria", { type: label })} onChange={(v) => flip(p.type, "email", v)} /> : <span aria-hidden className="text-subtle">—</span>}
              </span>
              <span className="flex w-14 justify-center">
                {p.channels.includes("push") ? <Switch checked={p.push} label={t("pushAria", { type: label })} onChange={(v) => flip(p.type, "push", v)} /> : <span aria-hidden className="text-subtle">—</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** On/off switch named by `label` (the column header shows the channel). Same look as the UI kit Toggle. */
function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-7 w-12 shrink-0 rounded-full border-none transition-colors", checked ? "bg-brand" : "bg-line-strong")}
    >
      <span className={cn("absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-[left]", checked ? "left-[23px]" : "left-[3px]")} />
    </button>
  );
}
