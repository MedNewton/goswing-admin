import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";

const control =
  "w-full min-w-0 rounded-input border-[1.5px] border-line bg-surface px-3.5 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-brand focus:shadow-[var(--shadow-focus)] disabled:bg-bg disabled:text-subtle aria-[invalid=true]:border-danger";

/** Label + control + hint/error. Pass the control as children, or use the Input/Select/Textarea helpers. */
export function Field({ label, hint, error, required, optional, children, className, htmlFor, aside }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; required?: boolean; optional?: string; children: ReactNode; className?: string; htmlFor?: string; aside?: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      {label ? (
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor={htmlFor} className="text-[13px] font-extrabold text-ink">
            {label}
            {required ? <span className="text-danger"> *</span> : null}
            {optional ? <span className="font-semibold text-muted"> · {optional}</span> : null}
          </label>
          {aside}
        </div>
      ) : null}
      {children}
      {error ? <p role="alert" className="m-0 text-xs font-bold text-danger">{error}</p> : hint ? <p className="m-0 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

type Labelled = { label?: ReactNode; hint?: ReactNode; error?: ReactNode; optional?: string; fieldClassName?: string; leading?: ReactNode; trailing?: ReactNode };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Labelled>(function Input(
  { label, hint, error, optional, fieldClassName, className, id, required, leading, trailing, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const input = (
    <div className="relative flex items-center">
      {leading ? <span className="pointer-events-none absolute left-3.5 flex text-muted">{leading}</span> : null}
      <input
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        className={cn(control, "h-12", leading ? "pl-10" : "", trailing ? "pr-12" : "", className)}
        {...rest}
      />
      {trailing ? <span className="absolute right-3.5 flex text-sm text-muted">{trailing}</span> : null}
    </div>
  );
  if (!label && !hint && !error) return input;
  return (
    <Field label={label} hint={hint} error={error} required={required} optional={optional} htmlFor={inputId} className={fieldClassName}>
      {input}
    </Field>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Labelled & { counter?: boolean }>(function Textarea(
  { label, hint, error, optional, fieldClassName, className, id, required, counter, maxLength, value, ...rest },
  ref,
) {
  const auto = useId();
  const tid = id ?? auto;
  const area = (
    <textarea
      ref={ref}
      id={tid}
      required={required}
      maxLength={maxLength}
      value={value}
      aria-invalid={error ? true : undefined}
      className={cn(control, "min-h-28 resize-y py-3 leading-relaxed", className)}
      {...rest}
    />
  );
  const count = counter && maxLength ? <span className="text-xs text-muted tabular">{String(value ?? "").length}/{maxLength}</span> : undefined;
  if (!label && !hint && !error) return area;
  return (
    <Field label={label} hint={hint} error={error} required={required} optional={optional} htmlFor={tid} className={fieldClassName} aside={count}>
      {area}
    </Field>
  );
});

const chevron =
  "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%235E5A72' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")] bg-[length:12px] bg-[position:right_14px_center] bg-no-repeat";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Labelled>(function Select(
  { label, hint, error, optional, fieldClassName, className, id, required, children, ...rest },
  ref,
) {
  const auto = useId();
  const sid = id ?? auto;
  const select = (
    <select ref={ref} id={sid} required={required} aria-invalid={error ? true : undefined} className={cn(control, chevron, "h-12 appearance-none pr-9", className)} {...rest}>
      {children}
    </select>
  );
  if (!label && !hint && !error) return select;
  return (
    <Field label={label} hint={hint} error={error} required={required} optional={optional} htmlFor={sid} className={fieldClassName}>
      {select}
    </Field>
  );
});

/** Search box with a magnifier (the top bar and list filters use it). */
export const SearchInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function SearchInput({ className, ...rest }, ref) {
  return (
    <label className={cn("flex h-11 min-w-0 items-center gap-2.5 rounded-input bg-bg px-3.5", className)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5E5A72" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <input ref={ref} type="search" autoComplete="off" className="min-w-0 flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-muted" {...rest} />
    </label>
  );
});
