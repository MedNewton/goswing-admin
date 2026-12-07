/** Public site header (design header.html). Owned by the public chrome agent. */
export async function SiteHeader({ variant = "light" }: { variant?: "light" | "dark" | "partner" }) {
  return <header data-variant={variant} className="h-[72px] border-b border-line-soft bg-surface" />;
}
