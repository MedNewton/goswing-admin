// Shared guard for /api/mobile/* routes, called by the GoSwing mobile app.
// The app sends its Clerk session token as "Authorization: Bearer …"; both apps
// use the same Clerk instance, so clerkMiddleware has already verified it.
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const WINDOW_MS = 60_000;
const hits = new Map<string, { start: number; count: number }>();

/** Signed-in user id, or a JSON error response (401 / 429). */
export async function requireMobileUser(
  limitPerMinute = 60,
): Promise<{ userId: string } | { response: NextResponse }> {
  const { userId } = await auth();
  if (!userId) {
    return {
      response: NextResponse.json(
        { error: { code: "unauthenticated", message: "Sign in required." } },
        { status: 401 },
      ),
    };
  }

  // Per-instance rate limit; enough to stop one client from draining the
  // Google quota. Not shared across server instances.
  const now = Date.now();
  const entry = hits.get(userId);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(userId, { start: now, count: 1 });
  } else if (++entry.count > limitPerMinute) {
    return {
      response: NextResponse.json(
        { error: { code: "rate_limited", message: "Too many requests. Try again in a minute." } },
        { status: 429 },
      ),
    };
  }
  if (hits.size > 5000) hits.clear();
  return { userId };
}
