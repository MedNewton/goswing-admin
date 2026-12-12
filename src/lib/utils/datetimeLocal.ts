/**
 * Helpers for <input type="datetime-local">. Conversion happens in the
 * browser so the user's timezone is used, never the server's.
 */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** ISO → "YYYY-MM-DDTHH:mm" in the browser's local time ("" for null). */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "YYYY-MM-DDTHH:mm" (local) → ISO, or null when empty/invalid. */
export function localInputToIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
