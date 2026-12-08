"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { acceptInvitationAction, declineInvitationAction, type InviteCode } from "./actions";

const ERR: Record<InviteCode, "errMismatch" | "errExpired" | "errRevoked" | "errNotPending" | "errNotFound" | "tokUnavailable" | "errUnauthenticated" | "errGeneric"> = {
  mismatch: "errMismatch",
  expired: "errExpired",
  revoked: "errRevoked",
  not_pending: "errNotPending",
  not_found: "errNotFound",
  missing: "tokUnavailable",
  unauthenticated: "errUnauthenticated",
  error: "errGeneric",
};

/** Accept (route 248) / Decline (route 249) for one invitation. */
export function InviteActions({ token, partnerName, acceptLabel, afterDecline = "refresh" }: { token: string; partnerName: string; acceptLabel?: string; afterDecline?: "refresh" | "onboarding" }) {
  const t = useT("onboarding");
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const closeConfirm = useCallback(() => setConfirm(false), []);

  async function accept() {
    setBusy("accept");
    const r = await acceptInvitationAction(token);
    if (r.ok) {
      toast(t("accepted"), "success");
      router.push("/workspace");
      router.refresh();
      return;
    }
    setBusy(null);
    toast(t(ERR[r.code]), "danger");
    if (r.code !== "error" && r.code !== "missing") router.refresh();
  }

  async function decline() {
    setBusy("decline");
    const r = await declineInvitationAction(token);
    setBusy(null);
    setConfirm(false);
    if (r.ok) {
      toast(t("declined"));
      if (afterDecline === "onboarding") router.push("/onboarding?invites=skip");
      else router.refresh();
      return;
    }
    toast(t(ERR[r.code]), "danger");
  }

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={() => void accept()} loading={busy === "accept"} disabled={!!busy}>
          {acceptLabel ?? t("accept")}
        </Button>
        <Button variant="secondary" onClick={() => setConfirm(true)} disabled={!!busy}>
          {t("decline")}
        </Button>
      </div>
      <Modal
        open={confirm}
        onClose={closeConfirm}
        title={t("decline")}
        size="sm"
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)} disabled={busy === "decline"}>
              {t("cancel")}
            </Button>
            <Button variant="danger" onClick={() => void decline()} loading={busy === "decline"} disabled={busy === "decline"}>
              {t("decline")}
            </Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-2">{t("declineConfirm", { partner: partnerName })}</p>
      </Modal>
    </>
  );
}
