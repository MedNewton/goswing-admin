"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_ORG_COOKIE } from "@/lib/api/client";

/** Account switcher: remember the partner and reload the workspace (§ D.10). */
export async function switchPartner(organizerId: string) {
  if (!/^[\w-]{1,64}$/.test(organizerId)) return;
  (await cookies()).set(ACTIVE_ORG_COOKIE, organizerId, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  redirect("/workspace");
}
