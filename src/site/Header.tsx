import { auth } from "@clerk/nextjs/server";
import { HeaderBar, type HeaderMode } from "./HeaderBar";

/** True when a Clerk session exists. Never throws (Clerk may be unconfigured). */
export async function isSignedIn(): Promise<boolean> {
  try {
    const { userId } = await auth();
    return !!userId;
  } catch {
    return false;
  }
}

/**
 * Public site header (design header.html).
 * - `mode="public"` (default): Explore, Become a partner, Get the app.
 * - `mode="partner"`: the partner marketing pages; Become a partner CTA.
 * The active item follows the URL. Signed-in partners see "Open workspace".
 */
export async function SiteHeader({ mode = "public" }: { mode?: HeaderMode }) {
  const signedIn = await isSignedIn();
  return <HeaderBar mode={mode} signedIn={signedIn} />;
}
