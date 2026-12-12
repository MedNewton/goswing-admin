import Link from "next/link";
import type { ReactNode } from "react";
import { Music2 } from "lucide-react";
import { LangSwitch } from "./LangSwitch";

/**
 * Top bar of the login, sign-up, invitation and onboarding pages:
 * logo + optional pill on the left, language switch (+ actions) on the right.
 * No async / server-only code: client pages (the wizard) render it too.
 */
export function AuthHeader({ pill, homeLabel, actions }: { pill?: string; homeLabel: string; actions?: ReactNode }) {
  return (
    <header className="flex h-[68px] items-center justify-between gap-3 border-b border-line-soft bg-surface px-4 sm:h-[76px] sm:px-8">
      <Link href="/" aria-label={homeLabel} className="flex min-w-0 items-center gap-2.5 text-ink no-underline hover:text-ink">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-brand text-white">
          <Music2 size={20} aria-hidden />
        </span>
        <span className="text-[20px] font-extrabold tracking-[-0.02em] sm:text-[22px]">GooSwing</span>
        {pill ? (
          <span className="ml-1.5 hidden h-[30px] items-center whitespace-nowrap rounded-full bg-brand-soft px-3 text-[13px] font-extrabold text-brand-ink sm:inline-flex">
            {pill}
          </span>
        ) : null}
      </Link>
      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <LangSwitch />
        {actions}
      </div>
    </header>
  );
}
