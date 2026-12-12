import type { Attempt } from "@/lib/api/client";
import type { ActionResult } from "./types";

/** Map an `attempt()` result to a server-action result. `missing` → code "missing". */
export function toResult<T, R = null>(r: Attempt<T>, map?: (d: T) => R): ActionResult<R> {
  switch (r.status) {
    case "ok":
      return { ok: true, data: (map ? map(r.data) : null) as R };
    case "missing":
      return { ok: false, code: "missing", message: "" };
    case "forbidden":
      return { ok: false, code: r.code || "forbidden", message: "" };
    case "notFound":
      return { ok: false, code: "not_found", message: "" };
    default:
      return { ok: false, code: r.code, message: r.message };
  }
}

export function fail(code: string, message = ""): { ok: false; code: string; message: string } {
  return { ok: false, code, message };
}
