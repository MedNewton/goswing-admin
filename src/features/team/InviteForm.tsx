"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { Button, ButtonLink } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import type { Permission } from "@/workspace/context";
import { sendInvitationAction } from "./actions";
import { errorText } from "./labels";
import { AdminSwitch, EventAccessField, PermissionChecks } from "./PermissionFields";
import type { EventAccess, PickableEvent } from "./types";

/**
 * Invite a member (design `teamInvite`): email or phone, Entry / Music / Social,
 * "Admin of this workspace", and which events. `legacy` = the current Clerk
 * flow (email, one permission, all events) while route 242 is not deployed.
 */
export function InviteForm({ partnerName, events, legacy }: { partnerName: string; events: PickableEvent[]; legacy: boolean }) {
  const t = useT("wsTeam");
  const locale = useLocale();
  const toast = useToast();
  const router = useRouter();
  const [recipient, setRecipient] = useState("");
  const [perms, setPerms] = useState<Permission[]>(["entry"]);
  const [admin, setAdmin] = useState(false);
  const [access, setAccess] = useState<EventAccess>("all");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!admin && perms.length === 0) return setError(t("err_permission_required"));
    if (!admin && access !== "all" && access.length === 0) return setError(t("err_event_required"));
    startTransition(async () => {
      const r = await sendInvitationAction({ recipient, role: admin ? "admin" : "member", permissions: admin ? ["entry", "music", "social"] : perms, eventAccess: admin ? "all" : access, locale });
      if (r.ok) {
        toast(t(r.data.status === "added" ? "inviteAdded" : "inviteSent", { recipient: recipient.trim() }), "success");
        router.push("/workspace/team");
        router.refresh();
      } else setError(errorText(t, r.code));
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-[18px]" noValidate>
      {legacy ? <p className="m-0 rounded-tile bg-brand-soft px-4 py-3 text-[13px] leading-relaxed text-ink-3">{t("fallbackNotice")}</p> : null}
      <Input
        label={t("recipientLabel")}
        hint={legacy ? undefined : t("recipientHint")}
        placeholder={t("recipientPlaceholder")}
        value={recipient}
        onChange={(e) => setRecipient(e.target.value)}
        autoComplete="off"
        required
        maxLength={254}
      />
      {admin ? (
        <p className="m-0 rounded-tile bg-bg px-4 py-3 text-[13px] text-muted">{t("adminHasAll")}</p>
      ) : (
        <PermissionChecks value={perms} onChange={setPerms} partnerName={partnerName} single={legacy} />
      )}
      <AdminSwitch checked={admin} onChange={setAdmin} />
      {!admin && !legacy ? <EventAccessField value={access} onChange={setAccess} events={events} /> : null}
      {error ? <p role="alert" className="m-0 text-sm font-bold text-danger">{error}</p> : null}
      <div className="flex flex-wrap justify-end gap-2.5">
        <ButtonLink href="/workspace/team" variant="secondary">{t("cancel")}</ButtonLink>
        <Button type="submit" loading={pending} disabled={recipient.trim() === ""}>{t("sendInvite")}</Button>
      </div>
    </form>
  );
}
