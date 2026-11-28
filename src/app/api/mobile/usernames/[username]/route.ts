// GET /api/mobile/usernames/:username — is this Clerk username free?
// 200 { username, available, reason: "taken" | "reserved" | "invalid" | null }.
// Usernames live in Clerk (Username must be enabled in the Clerk dashboard).
import { clerkClient } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { requireMobileUser } from "@/lib/mobile/guard";

export const dynamic = "force-dynamic";

const RESERVED = new Set([
  "admin", "administrator", "goswing", "gooswing", "support", "help", "root", "staff",
  "official", "team", "contact", "security", "system", "null", "undefined", "me",
]);

const VALID = /^(?![._])[a-z0-9._]{3,24}(?<![._])$/;

export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  const guard = await requireMobileUser(30);
  if ("response" in guard) return guard.response;

  const username = decodeURIComponent((await ctx.params).username).trim().toLowerCase();
  const reply = (available: boolean, reason: "taken" | "reserved" | "invalid" | null) =>
    NextResponse.json({ username, available, reason });

  if (!VALID.test(username) || /[._]{2}/.test(username)) return reply(false, "invalid");
  if (RESERVED.has(username)) return reply(false, "reserved");

  if (!process.env.CLERK_SECRET_KEY) {
    return NextResponse.json(
      { error: { code: "upstream_unavailable", message: "CLERK_SECRET_KEY is not configured." } },
      { status: 503 },
    );
  }

  try {
    const client = await clerkClient();
    const { data } = await client.users.getUserList({ username: [username], limit: 1 });
    const owner = data[0];
    if (!owner || owner.id === guard.userId) return reply(true, null);
    return reply(false, "taken");
  } catch (error) {
    console.error("[mobile/usernames] Clerk lookup failed", error);
    return NextResponse.json(
      { error: { code: "upstream_unavailable", message: "Could not check the username." } },
      { status: 503 },
    );
  }
}
