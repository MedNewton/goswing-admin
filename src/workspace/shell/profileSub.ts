import type { Membership } from "../context";

type Keys = "typeVenue" | "typeOrganizer" | "typeNewVenue" | "typeNewOrganizer" | "roleOwner" | "roleAdmin" | "roleMember" | "statusReview" | "statusNeeded" | "statusRejected";

/** "Venue · Admin", "New venue · In review", "Organizer · Owner"… */
export function profileSub(m: Pick<Membership, "partnerType" | "verificationStatus" | "role">, t: (k: Keys) => string) {
  const venue = m.partnerType === "venue";
  if (m.verificationStatus !== "verified") {
    const type = t(venue ? "typeNewVenue" : "typeNewOrganizer");
    const st = m.verificationStatus === "review" ? "statusReview" : m.verificationStatus === "rejected" ? "statusRejected" : "statusNeeded";
    return `${type} · ${t(st)}`;
  }
  const role = m.role === "owner" ? "roleOwner" : m.role === "admin" ? "roleAdmin" : "roleMember";
  return `${t(venue ? "typeVenue" : "typeOrganizer")} · ${t(role)}`;
}
