import type { KeyOf, Vars } from "@/i18n/define";
import type { Registry } from "@/i18n/registry";
import type { Tone } from "@/ui/Badge";
import type { BookingRow, DisplayStatus, PaymentMethod, TicketOption } from "./types";

/** `t` for the wsBookings namespace, from getT (server) or useT (client). */
export type BT = (key: KeyOf<Registry["wsBookings"]>, vars?: Vars) => string;

/** Status pill colour and label key for each booking status (§ J.0). */
export const STATUS_UI: Record<DisplayStatus, { tone: Tone; key: `st_${DisplayStatus}` }> = {
  confirmed: { tone: "success", key: "st_confirmed" },
  checkedIn: { tone: "brand", key: "st_checkedIn" },
  partlyCheckedIn: { tone: "brand", key: "st_partlyCheckedIn" },
  payAtVenue: { tone: "warning", key: "st_payAtVenue" },
  refundRequested: { tone: "live", key: "st_refundRequested" },
  refunded: { tone: "danger", key: "st_refunded" },
  partlyRefunded: { tone: "success", key: "st_partlyRefunded" },
  cancelled: { tone: "neutral", key: "st_cancelled" },
  declined: { tone: "neutral", key: "st_declined" },
  pendingApproval: { tone: "warning", key: "st_pendingApproval" },
  awaitingPayment: { tone: "neutral", key: "st_awaitingPayment" },
};

export const OPTION_KEY: Record<TicketOption, `opt_${TicketOption}`> = {
  single: "opt_single",
  duo: "opt_duo",
  student: "opt_student",
  groupPack: "opt_groupPack",
  comp: "opt_comp",
};

export const METHOD_KEY: Record<PaymentMethod, `pm_${PaymentMethod}`> = {
  card: "pm_card",
  apple_pay: "pm_apple_pay",
  google_pay: "pm_google_pay",
  door_cash: "pm_door_cash",
  door_card: "pm_door_card",
  payment_link: "pm_payment_link",
  none: "pm_none",
  test: "pm_test",
};

/** Status pill text: "Checked in 2/6" for partial check-ins. */
export function statusLabel(row: Pick<BookingRow, "status" | "ticketsCheckedIn" | "ticketsTotal">, t: BT) {
  if (row.status === "partlyCheckedIn" && row.ticketsCheckedIn !== null && row.ticketsTotal !== null) {
    return t("st_partlyCheckedInN", { n: row.ticketsCheckedIn, total: row.ticketsTotal });
  }
  return t(STATUS_UI[row.status].key);
}

/** "2 × Entry + 2 drinks · Duo" for each line of a booking. */
export function ticketsLabel(row: Pick<BookingRow, "items">, t: BT) {
  if (row.items.length === 0) return "—";
  return row.items
    .map((i) => `${i.quantity} × ${i.ticketTypeName}${i.option && i.option !== "single" ? ` · ${t(OPTION_KEY[i.option])}` : ""}`)
    .join(", ");
}

/** Payment column text ("Card ·· 4242", "At the door", "—"). */
export function paymentLabel(row: Pick<BookingRow, "paymentMethod" | "cardLastFour" | "paymentLinkSent" | "status" | "totalCents">, t: BT) {
  if (row.paymentLinkSent) return t("pm_payment_link");
  if (row.paymentMethod === "card" && row.cardLastFour) return t("pm_cardLast", { last: row.cardLastFour });
  if (row.paymentMethod) return t(METHOD_KEY[row.paymentMethod]);
  if (row.status === "payAtVenue") return t("pm_door_cash");
  return "—";
}

/** "Yanis B. + 5 friends" / "Group booking" / "Team · comp". */
export function guestLabel(row: Pick<BookingRow, "buyerName" | "buyerEmail" | "guestCount" | "isGroup" | "isComp">, t: BT) {
  const name = row.buyerName ?? t("guestUnnamed");
  const friends = row.isGroup && row.guestCount && row.guestCount > 1 ? row.guestCount - 1 : 0;
  return {
    name: friends > 0 ? t("plusFriends", { name, count: friends }) : name,
    sub: row.isComp ? t("teamComp") : friends > 0 ? t("groupBooking") : (row.buyerEmail ?? ""),
  };
}
