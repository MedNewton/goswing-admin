"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { AgreementBanner } from "./AgreementBanner";
import type { ShellData } from "./types";

export function Shell({ data, children }: { data: ShellData; children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);
  const close = useCallback(() => setNavOpen(false), []);
  const agreement = data.partner?.agreement;
  return (
    <div className="min-h-screen bg-bg">
      <Sidebar data={data} open={navOpen} onClose={close} />
      <div className="min-w-0 md:pl-[72px]">
        {agreement?.mustAccept && !data.isPending ? <AgreementBanner acceptBy={agreement.acceptBy} timeZone={data.partner?.timeZone} /> : null}
        <TopBar data={data} onOpenNav={() => setNavOpen(true)} />
        <main id="main" className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
