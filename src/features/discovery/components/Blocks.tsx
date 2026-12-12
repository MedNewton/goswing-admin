import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink, cn } from "@/ui";

/** Page container: the design's 1280px column with phone-friendly gutters. */
export function Wrap({ children, className, as: Tag = "section", id }: { children: ReactNode; className?: string; as?: "section" | "div"; id?: string }) {
  return (
    <Tag id={id} className={cn("mx-auto w-full max-w-[1280px] px-4 sm:px-8", className)}>
      {children}
    </Tag>
  );
}

export function Crumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted">
      {items.map((c, i) => (
        <span key={i} className="flex min-w-0 items-center gap-2">
          {i > 0 ? <span aria-hidden>/</span> : null}
          {c.href ? (
            <Link href={c.href} className="text-muted hover:text-ink">
              {c.label}
            </Link>
          ) : (
            <span aria-current="page" className="max-w-[60vw] truncate font-bold text-ink">
              {c.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Eyebrow + big title, with an optional link on the right (home sections). */
export function SectionTitle({ eyebrow, title, action, level = "h2" }: { eyebrow?: string; title: ReactNode; action?: ReactNode; level?: "h1" | "h2" }) {
  const H = level;
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2.5">
        {eyebrow ? <span className="text-[13px] font-extrabold tracking-[0.08em] text-live-ink">{eyebrow}</span> : null}
        <H className="m-0 text-[32px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[44px]">{title}</H>
      </div>
      {action}
    </div>
  );
}

/** Rounded "Explore all →" outline link. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <ButtonLink href={href} variant="secondary" size="lg" iconRight={<ArrowRight size={16} aria-hidden />}>
      {children}
    </ButtonLink>
  );
}

/** section-head.html: dark icon tile, eyebrow, title, sub line. */
export function SectionHead({ icon, eyebrow, title, sub }: { icon: ReactNode; eyebrow?: string; title: string; sub?: string }) {
  return (
    <div className="flex items-start gap-3.5">
      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-field bg-ink text-white">
        {icon}
      </span>
      <div className="flex min-w-0 flex-col gap-[3px] pt-0.5">
        {eyebrow ? <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">{eyebrow}</span> : null}
        <h2 className="m-0 text-[19px] font-bold tracking-[-0.01em] text-ink">{title}</h2>
        {sub ? <p className="m-0 text-[13px] text-muted">{sub}</p> : null}
      </div>
    </div>
  );
}

/** Dark or violet call-to-action band (app nudge, partner CTA). */
export function CtaBand({ tone, title, body, actions }: { tone: "dark" | "brand"; title: string; body: string; actions: ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-6 rounded-[32px] px-6 py-7 text-white sm:px-12 sm:py-10", tone === "dark" ? "bg-ink" : "bg-brand")}>
      <div className="flex max-w-[640px] flex-col gap-2">
        <span className="text-2xl font-extrabold tracking-[-0.02em] sm:text-[30px]">{title}</span>
        <span className={cn("text-base leading-relaxed", tone === "dark" ? "text-[#C9C6D9]" : "text-[#E4DBFF]")}>{body}</span>
      </div>
      <div className="flex flex-wrap gap-2.5">{actions}</div>
    </div>
  );
}

/** White card with the design's soft shadow. */
export function Panel({ children, className, as: Tag = "section", id }: { children: ReactNode; className?: string; as?: "section" | "div" | "aside"; id?: string }) {
  return (
    <Tag id={id} className={cn("min-w-0 rounded-card bg-surface p-5 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7", className)}>
      {children}
    </Tag>
  );
}

/** Filter chip as a link (server-rendered, shareable URL). */
export function ChipLink({ href, on, children, tone = "solid", className }: { href: string; on: boolean; children: ReactNode; tone?: "solid" | "soft"; className?: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "true" : undefined}
      className={cn(
        "inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border-[1.5px] px-[18px] text-sm font-extrabold no-underline transition-colors",
        tone === "solid"
          ? on
            ? "border-brand bg-brand text-white hover:text-white"
            : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"
          : on
            ? "border-brand-tint bg-brand-soft text-brand-ink hover:text-brand-ink"
            : "border-line-soft bg-surface text-ink hover:border-line-strong hover:text-ink",
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function Pill({ children, tone = "soft", className }: { children: ReactNode; tone?: "soft" | "brand" | "outline" | "white" | "live" | "success"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[30px] max-w-full items-center gap-1 whitespace-nowrap rounded-full px-3 text-[13px] font-extrabold",
        tone === "soft" && "bg-bg text-ink",
        tone === "brand" && "bg-brand-soft text-brand-ink",
        tone === "outline" && "border-[1.5px] border-line bg-surface text-ink",
        tone === "white" && "bg-white text-ink",
        tone === "live" && "bg-live text-white",
        tone === "success" && "bg-success-soft text-success",
        className,
      )}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}
