"use client";

import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatRelative } from "@/i18n/format";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { resendInvitationAction, revokeInvitationAction } from "./actions";
import { errorText, PERM_KEY } from "./labels";
import type { TeamInvitation } from "./types";

/** Pending invitations with Resend / Cancel (routes 243–245, or the Clerk fallback). */
export function InvitationsList({ invitations }: { invitations: TeamInvitation[] }) {
  const t = useT("wsTeam");
  const locale = useLocale();
  const toast = useToast();
  const [items, setItems] = useState(invitations);
  const [seen, setSeen] = useState(invitations);
  if (seen !== invitations) {
    setSeen(invitations);
    setItems(invitations);
  }
  const [busy, setBusy] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<TeamInvitation | null>(null);
  const [, startTransition] = useTransition();

  const resend = (i: TeamInvitation) => {
    setBusy(i.id);
    startTransition(async () => {
      const r = await resendInvitationAction(i.id);
      setBusy(null);
      if (r.ok) {
        setItems((xs) => xs.map((x) => (x.id === i.id ? { ...x, status: "pending", sentAt: new Date().toISOString() } : x)));
        toast(t("resent"), "success");
      } else toast(errorText(t, r.code), "danger");
    });
  };

  const revoke = () => {
    const i = revoking;
    if (!i) return;
    setBusy(i.id);
    startTransition(async () => {
      const r = await revokeInvitationAction(i.id, i.source);
      setBusy(null);
      if (r.ok) {
        setItems((xs) => xs.filter((x) => x.id !== i.id));
        setRevoking(null);
        toast(t("revoked"), "success");
      } else toast(errorText(t, r.code), "danger");
    });
  };

  if (items.length === 0) return <p className="m-0 rounded-tile bg-bg px-4 py-3.5 text-sm text-muted">{t("invitesEmpty")}</p>;

  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((i) => {
          const perms = i.role === "admin" ? t("permAdmin") : i.permissions.map((p) => t(PERM_KEY[p])).join(", ");
          return (
            <li key={i.id} className="flex flex-wrap items-center gap-2.5 rounded-panel bg-bg px-3.5 py-3">
              <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-0.5">
                <span className="truncate text-sm font-extrabold text-ink">{i.recipient}</span>
                <span className="text-xs text-muted">{i.sentAt ? t("inviteMeta", { perms, when: formatRelative(i.sentAt, locale) }) : t("inviteMetaNoDate", { perms })}</span>
              </span>
              {i.status === "expired" ? <Badge tone="warning" size="sm">{t("inviteExpired")}</Badge> : null}
              <span className="flex shrink-0 gap-1">
                {i.source === "api" ? (
                  <Button size="sm" variant="secondary" loading={busy === i.id && !revoking} disabled={busy !== null} onClick={() => resend(i)}>
                    {t("resend")}
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" className="text-danger hover:text-danger" disabled={busy !== null} onClick={() => setRevoking(i)}>
                  {t("cancelInvite")}
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      <Modal
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title={t("revokeTitle")}
        size="sm"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRevoking(null)}>{t("keep")}</Button>
            <Button variant="danger" loading={busy !== null} onClick={revoke}>{t("revokeConfirm")}</Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-3">{t("revokeBody", { recipient: revoking?.recipient ?? "" })}</p>
      </Modal>
    </>
  );
}
