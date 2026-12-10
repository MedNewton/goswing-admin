/* eslint-disable @next/next/no-img-element */
import { cn } from "./cn";

const PALETTE = [
  ["#C9B8FF", "#2B1A70"],
  ["#FFB8CC", "#5C1D3C"],
  ["#BDEBD0", "#16502D"],
  ["#FFD7A8", "#6B3A06"],
  ["#E9E6F3", "#2B2838"],
] as const;

/** Up to two initials, skipping anything that is not a letter or digit ("[seed] Tangerine Club" → "TC"). */
export function initials(name: string | null | undefined) {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0]!)[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1]!)[0] ?? "") : "";
  return (first + last).toUpperCase();
}

function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

/** Round avatar (people) or rounded-square logo (`shape="square"`, organizers). Falls back to initials. */
export function Avatar({ name, src, size = 40, shape = "circle", className }: { name: string | null | undefined; src?: string | null; size?: number; shape?: "circle" | "square"; className?: string }) {
  const [bg, fg] = colorFor(name ?? "");
  const radius = shape === "circle" ? "50%" : Math.round(size * 0.32);
  if (src) {
    return <img src={src} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: radius }} className={cn("shrink-0 object-cover", className)} />;
  }
  return (
    <span aria-hidden style={{ width: size, height: size, borderRadius: radius, background: bg, color: fg, fontSize: Math.max(11, Math.round(size * 0.34)) }} className={cn("inline-flex shrink-0 items-center justify-center font-extrabold", className)}>
      {initials(name)}
    </span>
  );
}
