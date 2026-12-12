"use client";

import { Copy } from "lucide-react";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui";
import { DuplicateModal, type DuplicateChoice } from "./DuplicateModal";

/** Page header button: pick any of your own events and copy it as a new draft. */
export function DuplicatePastButton({ choices, tz }: { choices: DuplicateChoice[]; tz: string }) {
  const t = useT("wsEvents");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="lg" icon={<Copy size={16} aria-hidden />} onClick={() => setOpen(true)}>
        {t("duplicatePast")}
      </Button>
      {open ? <DuplicateModal open onClose={() => setOpen(false)} choices={choices} tz={tz} /> : null}
    </>
  );
}
