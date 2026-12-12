import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

/**
 * The site is public by default. Only the partner workspace and onboarding
 * need a session; role and verification checks happen in the workspace layout
 * (one route-60 call per page, cached per request).
 */
const isProtected = createRouteMatcher(["/workspace(.*)", "/onboarding(.*)"]);
const isApiRoute = createRouteMatcher(["/api(.*)"]);

const hasClerkConfig = !!process.env.CLERK_SECRET_KEY && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
let warned = false;

const protectedMiddleware = clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect_url", `${req.nextUrl.pathname}${req.nextUrl.search}`);
    await auth.protect({ unauthenticatedUrl: loginUrl.toString() });
  }
  return NextResponse.next();
});

function hasClerkSessionCookie(req: NextRequest): boolean {
  return req.cookies.getAll().some(({ name, value }) => {
    if (name === "__session" || name.startsWith("__session_")) return value.length > 0;
    if (name === "__client_uat" || name.startsWith("__client_uat_")) return value !== "" && value !== "0";
    return false;
  });
}

function fallback(req: NextRequest) {
  if (!isProtected(req)) return NextResponse.next();
  // Clerk failed for a signed-in user: show a retry page instead of a login loop.
  if (hasClerkConfig && hasClerkSessionCookie(req)) {
    if (isApiRoute(req)) {
      return NextResponse.json({ error: { code: "auth_unavailable", message: "Please retry." } }, { status: 503, headers: { "Retry-After": "2" } });
    }
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GooSwing</title></head><body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;background:#F5F3FB;color:#14121F"><div style="text-align:center;padding:24px"><h1 style="font-size:20px;margin:0 0 8px">Connexion momentanément indisponible</h1><p style="margin:0 0 20px;color:#5E5A72">Sign-in is temporarily unavailable. Please try again.</p><a href="" onclick="location.reload();return false" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#5B36F2;color:#fff;text-decoration:none;font-weight:800">Réessayer / Retry</a></div></body></html>`;
    return new NextResponse(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "2" } });
  }
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("redirect_url", `${req.nextUrl.pathname}${req.nextUrl.search}`);
  return NextResponse.redirect(loginUrl);
}

export default async function middleware(req: NextRequest, event: NextFetchEvent) {
  if (!hasClerkConfig) {
    if (!warned) {
      warned = true;
      console.error("[middleware] Clerk is DISABLED: CLERK_SECRET_KEY or NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is missing.");
    }
    return fallback(req);
  }
  for (let attempt = 1; ; attempt++) {
    try {
      return await protectedMiddleware(req, event);
    } catch (error) {
      console.error("[middleware] Clerk middleware failed", { path: req.nextUrl.pathname, attempt, message: error instanceof Error ? error.message : String(error) });
      if (attempt >= 2) return fallback(req);
    }
  }
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
