"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatMoney } from "@/i18n/format";
import { Button } from "@/ui/Button";
import { Input, Textarea } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { saveCashCounts } from "./actions";

type Staff = { userId: string; name: string; cashCents: number; countedCents: number | null };

/** "Mark cash as counted" (route 320): one counted amount per staff member. */
export function CashCountButton({ eventId, staff, currency }: { eventId: string; staff: Staff[]; currency: string }) {
  const t = useT("wsDoor");
  const tc = useT("common");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const withCash = staff.filter((s) => s.cashCents > 0);

  function openModal() {
    setValues(Object.fromEntries(withCash.map((s) => [s.userId, ((s.countedCents ?? s.cashCents) / 100).toString()])));
    setNote("");
    setOpen(true);
  }

  const parse = (v: string | undefined) => {
    const n = Number.parseFloat((v ?? "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  };
  const counts = withCash.map((s) => ({ staffUserId: s.userId, countedCents: parse(values[s.userId]) }));
  const valid = counts.every((c) => c.countedCents !== null);

  async function submit() {
    if (!valid) return;
    setBusy(true);
    const r = await saveCashCounts({ eventId, counts: counts.map((c) => ({ staffUserId: c.staffUserId, countedCents: c.countedCents ?? 0 })), note: note.trim() || null });
    setBusy(false);
    if (!r.ok) {
      toast(r.code === "missing" ? t("unavailable") : r.code === "nothing_to_count" ? t("nothingToCount") : t("errGeneric"), "danger");
      return;
    }
    toast(r.data.gaps > 0 ? t("countedGap", { count: r.data.gaps }) : t("counted"), r.data.gaps > 0 ? "danger" : "success");
    setOpen(false);
    router.refresh();
  }

  if (withCash.length === 0) return null;
  return (
    <>
      <Button variant="secondary" onClick={openModal}>
        {t("markCounted")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        closeLabel={tc("close")}
        title={t("countTitle")}
        sub={t("countSub")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button loading={busy} disabled={!valid} onClick={() => void submit()}>
              {t("countCta")}
            </Button>
          </>
        }
      >
        {withCash.map((s) => (
          <Input
            key={s.userId}
            label={s.name}
            hint={t("recorded", { amount: formatMoney(s.cashCents, currency, locale) })}
            inputMode="decimal"
            value={values[s.userId] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [s.userId]: e.target.value }))}
            error={parse(values[s.userId]) === null ? t("countInvalid") : undefined}
            trailing={<span className="text-sm font-bold text-muted">{currency}</span>}
          />
        ))}
        <Textarea label={t("countNote")} optional={tc("optional")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      </Modal>
    </>
  );
}
