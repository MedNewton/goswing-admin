import { auth } from "@clerk/nextjs/server";
import { cookies } from "next/headers";

/**
 * Thin fetch wrapper for the Gooswing REST API (https://web.gooswing.com).
 *
 * Two entry points:
 *   • adminApiCall()  — authenticated /v1/admin/* calls. Mints a fresh Clerk
 *                       session token per request (tokens expire in ~60s).
 *   • publicApiCall() — unauthenticated /v1/public/* calls used by the
 *                       server-rendered discover pages.
 */

const DEFAULT_BASE_URL = "https://web.gooswing.com";

export const API_BASE_URL: string =
  process.env.GOOSWING_API_BASE_URL ??
  process.env.NEXT_PUBLIC_GOOSWING_API_BASE_URL ??
  DEFAULT_BASE_URL;

export type ApiCallOptions = Readonly<{
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Plain object → JSON body; FormData → multipart body. */
  body?: unknown;
  headers?: Record<string, string>;
  /** Only meaningful for public calls; admin calls are always no-store. */
  revalidate?: number;
  /** Abort the request after this many milliseconds. */
  timeoutMs?: number;
}>;

type ApiErrorBody = Readonly<{
  error?: Readonly<{
    code?: string;
    message?: string;
    details?: unknown;
  }>;
}>;

export class ApiError extends Error {
  readonly code: string;
  readonly details: unknown;
  readonly status: number;

  constructor(
    code: string,
    message: string,
    details: unknown = null,
    status = 0,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** True when the error is a 404 — used to map "missing" to null/empty. */
export function isNotFound(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

function buildQueryString(query: ApiCallOptions["query"]): string {
  if (!query) return "";
  const parts = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    );
  return parts.length > 0 ? `?${parts.join("&")}` : "";
}

async function rawApiCall<T>(
  path: string,
  token: string | null,
  opts: ApiCallOptions = {},
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && opts.body instanceof FormData;

  const cacheOptions: RequestInit & { next?: { revalidate: number } } =
    opts.revalidate !== undefined && token === null
      ? { next: { revalidate: opts.revalidate } }
      : { cache: "no-store" };

  const res = await fetch(`${API_BASE_URL}${path}${buildQueryString(opts.query)}`, {
    method: opts.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.body !== undefined && !isFormData
        ? { "Content-Type": "application/json" }
        : {}),
      ...(opts.headers ?? {}),
    },
    body:
      opts.body === undefined
        ? undefined
        : isFormData
          ? opts.body
          : JSON.stringify(opts.body),
    ...cacheOptions,
    ...(opts.timeoutMs !== undefined
      ? { signal: AbortSignal.timeout(opts.timeoutMs) }
      : {}),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
    const error = body?.error ?? {};
    throw new ApiError(
      error.code ?? `http_${res.status}`,
      error.message ?? res.statusText,
      error.details ?? null,
      res.status,
    );
  }

  if (res.status === 204) return undefined as T;
  return JSON.parse(await res.text(), absolutizeAssets) as T;
}

const ASSET_PATH = /^\/web\/(image|content)(\/|\?|$)/;
const API_ORIGIN = new URL(API_BASE_URL).origin;

/**
 * Workspace routes send Odoo files as server-relative paths ("/web/image/2801");
 * on our pages those would resolve against the site's own host. Make them absolute.
 */
function absolutizeAssets(_key: string, value: unknown) {
  return typeof value === "string" && ASSET_PATH.test(value) ? `${API_ORIGIN}${value}` : value;
}

/**
 * Authenticated call to /v1/admin/*. A fresh Clerk session token is minted
 * per request — the default session token, NOT the legacy "supabase" template.
 */
export async function adminApiCall<T>(
  path: string,
  opts: ApiCallOptions = {},
): Promise<T> {
  const { getToken } = await auth();
  const token = await getToken();
  if (!token) {
    throw new ApiError("unauthenticated", "No Clerk session", null, 401);
  }
  const orgId = await activeOrganizerId();
  return rawApiCall<T>(path, token, {
    ...opts,
    headers: { ...(orgId ? { "X-Organizer-Id": orgId } : {}), ...(opts.headers ?? {}) },
  });
}

/** Cookie holding the partner picked in the account switcher (Phase 5 § A.2). */
export const ACTIVE_ORG_COOKIE = "gs_org";

async function activeOrganizerId(): Promise<string | null> {
  try {
    const v = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
    return v && /^[\w-]{1,64}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Anonymous server-to-server read of an app route (Phase 5 § A.7 / § C.1):
 * no user JWT, the `X-Api-Key` header instead. Used by the public site.
 */
export async function anonApiCall<T>(
  path: string,
  opts: ApiCallOptions = {},
): Promise<T> {
  const key = process.env.GOOSWING_API_KEY;
  return rawApiCall<T>(path, null, {
    revalidate: 60,
    ...opts,
    headers: { ...(key ? { "X-Api-Key": key } : {}), ...(opts.headers ?? {}) },
  });
}

/**
 * Result of a call to a route that may not exist on the server yet.
 *  - ok:        the data.
 *  - missing:   the route is not deployed (HTML 404/405, 501, or JSON 405 method_not_allowed).
 *  - forbidden: 403 (role, permission or `partner_not_verified`).
 *  - notFound:  a JSON 404 (the resource does not exist).
 *  - error:     anything else.
 */
export type Attempt<T> =
  | { status: "ok"; data: T }
  | { status: "missing" }
  | { status: "forbidden"; code: string; details: unknown }
  | { status: "notFound" }
  | { status: "error"; code: string; message: string };

/**
 * True when the route is not deployed: an answer without a JSON error body (HTML 404/405, 501),
 * or the JSON `405 method_not_allowed` the API sends for a method a path does not have yet.
 */
export function isMissingRoute(error: unknown): boolean {
  if (!isApiError(error)) return false;
  if (error.status === 405 && error.code === "method_not_allowed") return true;
  return error.code.startsWith("http_") && (error.status === 404 || error.status === 405 || error.status === 501);
}

export async function attempt<T>(fn: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return { status: "ok", data: await fn() };
  } catch (error) {
    if (isMissingRoute(error)) return { status: "missing" };
    if (isApiError(error)) {
      if (error.status === 403) return { status: "forbidden", code: error.code, details: error.details };
      if (error.status === 404) return { status: "notFound" };
      return { status: "error", code: error.code, message: error.message };
    }
    // Next.js control flow (redirect/notFound) must keep propagating.
    if (error && typeof error === "object" && "digest" in error) throw error;
    return { status: "error", code: "network", message: error instanceof Error ? error.message : String(error) };
  }
}

/** Data or a fallback when the call did not succeed. */
export async function attemptOr<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  const r = await attempt(fn);
  return r.status === "ok" ? r.data : fallback;
}

/** Unauthenticated call to /v1/public/* (server-rendered discover pages). */
export async function publicApiCall<T>(
  path: string,
  opts: ApiCallOptions = {},
): Promise<T> {
  return rawApiCall<T>(path, null, opts);
}

/**
 * Authenticated call with an explicit token — for contexts where auth() is
 * not available the usual way (e.g. middleware passes the token it minted).
 */
export async function adminApiCallWithToken<T>(
  path: string,
  token: string,
  opts: ApiCallOptions = {},
): Promise<T> {
  return rawApiCall<T>(path, token, opts);
}
