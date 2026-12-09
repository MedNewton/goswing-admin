"use client";

import { useReverification } from "@clerk/nextjs";
import { isReverificationCancelledError } from "@clerk/nextjs/errors";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Input, Select } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { transferOwnershipAction } from "./actions";
import { errorText } from "./labels";

/** Owner-only "Transfer ownership" (route 250): pick a member, type the partner name. */
export function TransferOwnership({ partnerName, candidates }: { partnerName: string; candidates: { memberId: string; name: string }[] }) {
  const t = useT("wsTeam");
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // Shows Clerk's sign-in check when the session is older than 10 minutes, then retries.
  const transfer = useReverification(transferOwnershipAction);
  const matches = confirm.trim().toLowerCase() === partnerName.trim().toLowerCase();

  const close = () => {
    setOpen(false);
    setError(null);
    setConfirm("");
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      let r;
      try {
        r = await transfer(memberId, confirm);
      } catch (e) {
        if (isReverificationCancelledError(e)) return;
        setError(errorText(t, "network"));
        return;
      }
      if (r.ok) {
        toast(t("transferDone", { name: candidates.find((c) => c.memberId === memberId)?.name ?? "" }), "success");
        close();
        router.refresh();
      } else setError(errorText(t, r.code));
    });
  };

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>{t("transferOwnership")}</Button>
      <Modal
        open={open}
        onClose={close}
        title={t("transferTitle", { name: partnerName })}
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={close}>{t("cancel")}</Button>
            <Button variant="danger" loading={pending} disabled={!memberId || !matches} onClick={submit}>{t("transferCta")}</Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-3">{t("transferBody")}</p>
        {candidates.length === 0 ? (
          <p className="m-0 rounded-tile bg-bg px-4 py-3 text-sm text-muted">{t("transferNoMembers")}</p>
        ) : (
          <>
            <Select label={t("transferMember")} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">{t("transferPick")}</option>
              {candidates.map((c) => (
                <option key={c.memberId} value={c.memberId}>{c.name}</option>
              ))}
            </Select>
            <Input label={t("transferConfirmLabel", { name: partnerName })} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" placeholder={partnerName} />
          </>
        )}
        {error ? <p role="alert" className="m-0 text-sm font-bold text-danger">{error}</p> : null}
      </Modal>
    </>
  );
}
