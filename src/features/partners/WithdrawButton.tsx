"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useT } from "@/i18n/client";
import { Button, Modal, useToast } from "@/ui";
import { withdrawHostingRequestAction } from "./actions";

/** Withdraw a pending hosting request (route 279), after a confirmation. */
export function WithdrawButton({ id, venue }: { id: string; venue: string }) {
  const t = useT("wsPartners");
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const confirm = () =>
    start(async () => {
      const r = await withdrawHostingRequestAction(id);
      if (r.ok) {
        toast(t("withdrawn"), "success");
        setOpen(false);
        router.refresh();
        return;
      }
      toast(r.code === "missing" ? t("withdrawMissing") : r.code === "forbidden" ? t("errForbidden") : t("errGeneric"), "danger");
    });
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {t("withdraw")}
      </Button>
      {open ? (
        <Modal
          open
          size="sm"
          onClose={() => setOpen(false)}
          title={t("withdrawTitle")}
          closeLabel={t("close")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t("keep")}
              </Button>
              <Button variant="danger" loading={pending} onClick={confirm}>
                {t("withdraw")}
              </Button>
            </>
          }
        >
          <p className="m-0 text-sm leading-relaxed text-ink-2">{t("withdrawBody", { venue })}</p>
        </Modal>
      ) : null}
    </>
  );
}
