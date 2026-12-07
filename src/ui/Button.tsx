import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "dark" | "secondary" | "soft" | "ghost" | "danger" | "light";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-ink disabled:bg-line disabled:text-muted",
  dark: "bg-ink text-white hover:bg-ink-2 disabled:bg-line disabled:text-muted",
  secondary: "bg-surface text-ink border-[1.5px] border-line hover:border-line-strong hover:bg-bg disabled:text-subtle",
  soft: "bg-brand-soft text-brand-ink hover:bg-brand-tint/50 disabled:text-subtle",
  ghost: "bg-transparent text-ink-2 hover:bg-surface-2 disabled:text-subtle",
  danger: "bg-danger text-white hover:bg-[#912018] disabled:bg-line disabled:text-muted",
  light: "bg-white text-ink hover:bg-bg disabled:text-subtle",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[13px] gap-1.5",
  md: "h-11 px-[18px] text-sm gap-2",
  lg: "h-[46px] px-5 text-sm gap-2",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-extrabold no-underline transition-colors disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    // Links keep the button colours (the global a{} rule would override them).
    variant === "primary" || variant === "dark" || variant === "danger" ? "hover:text-white" : "",
    className,
  );
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; icon?: ReactNode; iconRight?: ReactNode; loading?: boolean };

export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement>;

/** Pill button, the design's main action shape. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon, iconRight, loading, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={(disabled ?? false) || (loading ?? false)} aria-busy={loading ? true : undefined} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <Spinner /> : icon}
      {children}
      {iconRight}
    </button>
  );
});

export type ButtonLinkProps = Common & { href: string; className?: string; children?: ReactNode; external?: boolean; "aria-label"?: string; title?: string };

/** Same look as Button, for navigation. */
export function ButtonLink({ variant = "primary", size = "md", icon, iconRight, href, className, children, external, ...rest }: ButtonLinkProps) {
  const cls = buttonClass(variant, size, className);
  if (external) {
    return (
      <a href={href} className={cls} target="_blank" rel="noreferrer" {...rest}>
        {icon}
        {children}
        {iconRight}
      </a>
    );
  }
  return (
    <Link href={href} className={cls} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)} />;
}

/** Round icon-only button (44px), e.g. the top bar bell. Always give it an aria-label. */
export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { size?: "sm" | "md"; tone?: "bg" | "white" | "dark" }>(
  function IconButton({ className, size = "md", tone = "bg", type = "button", ...rest }, ref) {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full border-none text-ink transition-colors disabled:opacity-50",
          size === "md" ? "size-11" : "size-10",
          tone === "bg" && "bg-bg hover:bg-surface-2",
          tone === "white" && "bg-surface hover:bg-bg",
          tone === "dark" && "bg-[#2A2640] text-white hover:bg-ink-2",
          className,
        )}
        {...rest}
      />
    );
  },
);
