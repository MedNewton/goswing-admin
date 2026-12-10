import type { Membership, PartnerType, VerificationStatus, MemberRole } from "../context";

/** What the client shell needs (serializable subset of Workspace). */
export type ShellData = {
  user: { displayName: string; email: string | null; avatarUrl: string | null };
  partner: { id: string; name: string; logoUrl: string | null; partnerType: PartnerType; verificationStatus: VerificationStatus; timeZone: string; agreement: { mustAccept: boolean; acceptBy: string | null } | null } | null;
  role: MemberRole;
  isPending: boolean;
  memberships: Membership[];
};
