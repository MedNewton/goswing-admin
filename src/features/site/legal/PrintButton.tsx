"use client";

import { Icon } from "@/site/icons";
import { buttonClass } from "@/ui";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClass("secondary", "md", "print:hidden")}>
      <Icon name="printer" size={16} />
      {label}
    </button>
  );
}
