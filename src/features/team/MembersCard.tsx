"use client";

import { MoreHorizontal } from "lucide-react";
import { useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatRelative } from "@/i18n/format";
import { Avatar } from "@/ui/Avatar";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { Menu, type MenuItem } from "@/ui/Menu";
import { Modal } from "@/ui/Modal";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import type { Permission } from "@/workspace/context";
import { removeMemberAction, updateMemberAction } from "./actions";
import { errorText, PERM_KEY, PERM_TONE, ROLE_KEY } from "./labels";
import { AdminSwitch, EventAccessField, PermissionChecks } from "./PermissionFields";
import { PERMISSIONS, type EventAccess, type PickableEvent, type TeamMember } from "./types";

type Props = { members: TeamMember[]; legacy: boolean; isOwner: boolean; partnerName: string; events: PickableEvent[] };

const GRID = "md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,2fr)_minmax(0,0.9fr)_minmax(0,1fr)_44px] md:items-center md:gap-3";

/** Members table (design `team`): inline Entry / Music / Social toggles and a ⋯ menu per member. */
export function MembersCard({ members: initial, legacy, isOwner, partnerName, events }: Props) {
  const t = useT("wsTeam");
  const locale = useLocale();
  const toast = useToast();
  const [members, setMembers] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);

  // Server data changed (revalidatePath): take it.
  const [seen, setSeen] = useState(initial);
  if (seen !== initial) {
    setSeen(initial);
    setMembers(initial);
  }

  /** Why a row can't be edited, or null. */
  const lockReason = (m: TeamMember) => (m.role === "owner" ? t("lockedOwner") : m.isYou ? t("lockedSelf") : null);

  const save = (m: TeamMember, next: { role: "admin" | "member"; permissions: Permission[]; eventAccess?: EventAccess }, after?: () => void) => {
    const before = members;
    setMembers((xs) => xs.map((x) => (x.memberId === m.memberId ? { ...x, role: next.role, permissions: next.permissions, eventAccess: next.eventAccess ?? x.eventAccess } : x)));
    startTransition(async () => {
      const r = await updateMemberAction(m.memberId, next, legacy);
      if (r.ok) {
        toast(t("saved"), "success");
        after?.();
      } else {
        setMembers(before);
        toast(errorText(t, r.code), "danger");
      }
    });
  };

  const toggle = (m: TeamMember, p: Permission) => {
    const on = m.permissions.includes(p);
    const permissions = legacy ? [p] : on ? m.permissions.filter((x) => x !== p) : PERMISSIONS.filter((x) => x === p || m.permissions.includes(x));
    if (legacy && on) return;
    save(m, { role: m.role === "admin" ? "admin" : "member", permissions });
  };

  const menuFor = (m: TeamMember): MenuItem[] => {
    const items: MenuItem[] = [{ label: t("menuEdit"), onSelect: () => setEditing(m) }];
    if (m.role === "member") items.push({ label: t("menuMakeAdmin"), onSelect: () => save(m, { role: "admin", permissions: legacy ? ["entry", "music", "social"] : m.permissions }) });
    if (m.role === "admin" && isOwner) items.push({ label: t("menuMakeMember"), onSelect: () => setEditing({ ...m, role: "member" }) });
    if (m.role === "member" || isOwner) items.push({ kind: "divider" }, { label: t("menuRemove"), danger: true, onSelect: () => setRemoving(m) });
    return items;
  };

  const confirmRemove = () => {
    const m = removing;
    if (!m) return;
    startTransition(async () => {
      const r = await removeMemberAction(m.memberId);
      if (r.ok) {
        setMembers((xs) => xs.filter((x) => x.memberId !== m.memberId));
        toast(t("removed", { name: m.displayName }), "success");
        setRemoving(null);
      } else {
        toast(errorText(t, r.code), "danger");
      }
    });
  };

  return (
    <section className="min-w-0 rounded-card bg-surface py-2">
      <div aria-hidden className={cn("hidden border-b border-line-soft px-6 py-3.5 text-xs font-extrabold uppercase tracking-[0.06em] text-muted", GRID)}>
        <span>{t("colMember")}</span>
        <span>{t("colRole")}</span>
        <span>{t("colPermissions")}</span>
        <span>{t("colStatus")}</span>
        <span>{t("colLastActive")}</span>
        <span className="sr-only">{t("colActions")}</span>
      </div>
      <ul className="m-0 list-none p-0">
        {members.map((m) => {
          const lock = lockReason(m);
          // Admins are changed by the owner only (role); their app permissions stay editable.
          const permLocked = lock !== null || (legacy && m.role !== "member");
          const name = m.isYou ? t("you", { name: m.displayName }) : m.displayName;
          return (
            <li key={m.memberId} className={cn("flex flex-col gap-3 border-b border-line-soft px-4 py-4 last:border-b-0 sm:px-6 md:py-3.5", GRID)}>
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={m.displayName} src={m.avatarUrl} size={44} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-extrabold text-ink">{name}</span>
                  {m.email ? <span className="truncate text-[13px] text-muted">{m.email}</span> : null}
                </span>
                <span className="md:hidden">{lock ? null : <RowMenu label={t("moreActions", { name: m.displayName })} items={menuFor(m)} />}</span>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-2 md:contents">
                <span className="text-sm font-bold text-ink">
                  {t(ROLE_KEY[m.role])}
                  {m.role === "member" && m.eventAccess !== "all" ? <span className="block text-xs font-semibold text-muted">{t("eventsSome", { count: m.eventAccess.length })}</span> : null}
                </span>
                <span className="text-muted md:hidden" aria-hidden>·</span>
                <span className="md:order-none md:justify-self-start">
                  <Badge tone={m.status === "active" ? "success" : "warning"} size="sm">{t(m.status === "active" ? "statusActive" : "statusSuspended")}</Badge>
                </span>
                <span className="text-[13px] text-muted md:hidden" aria-hidden>·</span>
                <span className="text-[13px] text-muted">{m.lastActiveAt ? formatRelative(m.lastActiveAt, locale) : t("neverActive")}</span>
              </div>
              <div className="flex min-w-0 flex-wrap gap-1.5 md:col-start-3 md:row-start-1" title={lock ?? undefined}>
                {PERMISSIONS.map((p) => {
                  const on = m.permissions.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={on}
                      aria-label={t("permAria", { perm: t(PERM_KEY[p]), name: m.displayName })}
                      disabled={permLocked || pending || (legacy && p === "social")}
                      onClick={() => toggle(m, p)}
                      className={cn("h-9 whitespace-nowrap rounded-full border-[1.5px] px-3 text-xs font-extrabold transition-colors disabled:cursor-default", on ? PERM_TONE[p].on : PERM_TONE[p].off, !permLocked && "hover:border-line-strong")}
                    >
                      {t(PERM_KEY[p])}
                    </button>
                  );
                })}
              </div>
              <span className="hidden md:col-start-6 md:row-start-1 md:flex md:justify-end">{lock ? null : <RowMenu label={t("moreActions", { name: m.displayName })} items={menuFor(m)} />}</span>
            </li>
          );
        })}
      </ul>

      {editing ? (
        <EditMemberModal
          member={editing}
          legacy={legacy}
          canChangeRole={isOwner || editing.role === "member"}
          partnerName={partnerName}
          events={events}
          busy={pending}
          onClose={() => setEditing(null)}
          onSave={(next) => save(editing, next, () => setEditing(null))}
        />
      ) : null}

      <Modal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("removeTitle", { name: removing?.displayName ?? "" })}
        tone="danger"
        size="sm"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>{t("cancel")}</Button>
            <Button variant="danger" loading={pending} onClick={confirmRemove}>{t("removeConfirm")}</Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-3">{t("removeBody", { name: removing?.displayName ?? "", partner: partnerName })}</p>
      </Modal>
    </section>
  );
}

function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return (
    <Menu
      label={label}
      items={items}
      width={240}
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label={label} className="flex size-11 shrink-0 items-center justify-center rounded-full border-none bg-bg text-ink-3 hover:bg-surface-2">
          <MoreHorizontal size={20} />
        </button>
      )}
    />
  );
}

function EditMemberModal({ member, legacy, canChangeRole, partnerName, events, busy, onClose, onSave }: {
  member: TeamMember;
  legacy: boolean;
  canChangeRole: boolean;
  partnerName: string;
  events: PickableEvent[];
  busy: boolean;
  onClose: () => void;
  onSave: (next: { role: "admin" | "member"; permissions: Permission[]; eventAccess?: EventAccess }) => void;
}) {
  const t = useT("wsTeam");
  const [admin, setAdmin] = useState(member.role === "admin");
  const [perms, setPerms] = useState<Permission[]>(legacy && member.role === "member" ? member.permissions.slice(0, 1) : member.permissions);
  const [access, setAccess] = useState<EventAccess>(member.eventAccess);
  const invalid = (!admin && perms.length === 0) || (!admin && access !== "all" && access.length === 0);
  return (
    <Modal
      open
      onClose={onClose}
      title={t("editTitle")}
      sub={member.displayName}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t("cancel")}</Button>
          <Button
            loading={busy}
            disabled={invalid}
            onClick={() => onSave({ role: admin ? "admin" : "member", permissions: admin && legacy ? ["entry", "music", "social"] : perms, ...(admin || legacy ? {} : { eventAccess: access }) })}
          >
            {t("save")}
          </Button>
        </>
      }
    >
      <AdminSwitch checked={admin} onChange={setAdmin} disabled={!canChangeRole} />
      {admin && legacy ? (
        <p className="m-0 text-[13px] text-muted">{t("adminHasAll")}</p>
      ) : (
        <PermissionChecks value={perms} onChange={setPerms} partnerName={partnerName} single={legacy} />
      )}
      {!admin && !legacy ? <EventAccessField value={access} onChange={setAccess} events={events} /> : null}
      {!admin && perms.length === 0 ? <p role="alert" className="m-0 text-xs font-bold text-danger">{t("err_permission_required")}</p> : null}
    </Modal>
  );
}
