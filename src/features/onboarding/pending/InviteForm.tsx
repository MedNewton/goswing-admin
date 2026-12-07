"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Input } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { inviteTeammateAction, type InviteRole } from "./actions";

const ROLES: InviteRole[] = ["admin", "door", "music", "social"];
const ERR = {
  bad_email: "inviteBadEmail",
  already_member: "inviteMember",
  invitation_exists: "inviteExists",
  rate_limited: "inviteLimit",
  forbidden: "inviteForbidden",
  missing: "inviteMissing",
  error: "inviteError",
} as const;

/** newTeam "Invite a teammate": email + Admin / Door / Music / Social. */
export function InviteForm({ disabled }: { disabled?: boolean }) {
  const t = useT("wsPending");
  const toast = useToast();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("door");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = { admin: t("roleAdmin"), door: t("roleDoor"), music: t("roleMusic"), social: t("roleSocial") };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (disabled || busy) return;
    setBusy(true);
    setError(null);
    const r = await inviteTeammateAction({ email, role });
    setBusy(false);
    if (r.ok) {
      toast(t("inviteOk", { email: email.trim() }), "success");
      setEmail("");
      router.refresh();
      return;
    }
    if (r.code === "bad_email") setError(t("inviteBadEmail"));
    else toast(t(ERR[r.code]), "danger");
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <Input
        label={t("email")}
        type="email"
        autoComplete="off"
        required
        maxLength={200}
        placeholder={t("emailPh")}
        value={email}
        disabled={disabled}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(null);
        }}
        error={error ?? undefined}
      />
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-extrabold text-ink">{t("role")}</span>
        <div role="radiogroup" aria-label={t("role")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={role === r}
              disabled={disabled}
              onClick={() => setRole(r)}
              className={cn(
                "h-10 min-w-0 truncate rounded-field border-2 px-3 text-[13px] font-extrabold transition-colors disabled:opacity-50",
                role === r ? "border-brand bg-brand-soft text-brand-ink" : "border-line bg-surface text-ink hover:border-line-strong",
              )}
            >
              {label[r]}
            </button>
          ))}
        </div>
        <span className="text-[13px] text-muted">{t(`roleHelp_${role}`)}</span>
      </div>
      <Button type="submit" loading={busy} disabled={!!disabled || busy} className="self-start">
        {t("sendInvite")}
      </Button>
    </form>
  );
}
