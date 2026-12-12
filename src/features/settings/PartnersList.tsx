"use client";

import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Button, ButtonLink } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { switchPartner } from "@/workspace/actions";
import { leavePartnerAction } from "./actions";
import { settingsError } from "./errors";

export type PartnerRow = { organizerId: string; name: string; logoUrl: string | null; sub: string; isOwner: boolean; current: boolean };

/** Settings › Partner profiles (route 232 via the workspace context, leave = route 233). */
export function PartnersList({ rows }: { rows: PartnerRow[] }) {
  const t = useT("wsSettings");
  const toast = useToast();
  const [items, setItems] = useState(rows);
  const [leaving, setLeaving] = useState<PartnerRow | null>(null);
  const [pending, startTransition] = useTransition();

  const leave = () => {
    const p = leaving;
    if (!p) return;
    startTransition(async () => {
      const r = await leavePartnerAction(p.organizerId);
      if (r.ok) {
        setItems((xs) => xs.filter((x) => x.organizerId !== p.organizerId));
        setLeaving(null);
        toast(t("left", { name: p.name }), "success");
        if (p.current) window.location.assign("/workspace");
      } else toast(settingsError(t, r.code), "danger");
    });
  };

  return (
    <>
      {items.length === 0 ? <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{t("noPartners")}</p> : null}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {items.map((p) => (
          <li key={p.organizerId} className="flex flex-wrap items-center gap-3 rounded-[20px] bg-bg p-3.5">
            <Avatar name={p.name} src={p.logoUrl} size={44} shape="square" />
            <span className="flex min-w-0 flex-[1_1_180px] flex-col gap-0.5">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[15px] font-extrabold text-ink">{p.name}</span>
                {p.current ? <Badge tone="brand" size="sm">{t("current")}</Badge> : null}
              </span>
              <span className="text-[13px] text-muted">{p.sub}</span>
            </span>
            <span className="flex shrink-0 flex-wrap gap-1.5">
              {p.current ? (
                <ButtonLink href="/workspace" size="sm" variant="light">{t("openWorkspace")}</ButtonLink>
              ) : (
                <Button size="sm" variant="light" disabled={pending} onClick={() => startTransition(() => switchPartner(p.organizerId))}>
                  {t("openWorkspace")}
                </Button>
              )}
              {p.isOwner ? null : (
                <Button size="sm" variant="ghost" className="text-danger hover:text-danger" onClick={() => setLeaving(p)}>
                  {t("leave")}
                </Button>
              )}
            </span>
            {p.isOwner && items.length > 1 ? <span className="w-full pl-14 text-xs text-muted">{t("ownerCantLeave")}</span> : null}
          </li>
        ))}
      </ul>
      <Modal
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        title={t("leaveTitle", { name: leaving?.name ?? "" })}
        tone="danger"
        size="sm"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeaving(null)}>{t("cancel")}</Button>
            <Button variant="danger" loading={pending} onClick={leave}>{t("leaveConfirm")}</Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-3">{t("leaveBody")}</p>
      </Modal>
    </>
  );
}
