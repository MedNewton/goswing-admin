"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isPartnerPath } from "./routes";

/** Renders the default header except on the partner pages (they have their own). */
export function HeaderGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  return isPartnerPath(pathname) ? null : <>{children}</>;
}
