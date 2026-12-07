"use client";

import { useClerk, useSession, useUser } from "@clerk/nextjs";
import { ExternalLink, Laptop, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useLocale, useT } from "@/i18n/client";
import { formatRelative } from "@/i18n/format";
import { Badge } from "@/ui/Badge";
import { Button, ButtonLink } from "@/ui/Button";
import { Card, CardHeader } from "@/ui/Card";
import { Input } from "@/ui/Field";
import { Modal } from "@/ui/Modal";
import { Skeleton } from "@/ui/States";
import { Checkbox } from "@/ui/Toggle";
import { useToast } from "@/ui/Toast";
import { deleteAccountAction, requestDataExportAction } from "./actions";
import { clerkError, settingsError } from "./errors";

type SessionRow = { id: string; device: string; place: string; lastActiveAt: string; mobile: boolean; revoke: () => Promise<unknown> };

/**
 * Account & security (§ S.5–S.7): sign-in email, password, two-step verification
 * and sessions through Clerk; data export (route 171); delete account (route 13).
 */
export function AccountSection({ ownedPartners }: { ownedPartners: string[] }) {
  return (
    <>
      <SecurityCard />
      <LegalCard />
      <ExportCard />
      <DeleteCard ownedPartners={ownedPartners} />
    </>
  );
}

function SecurityCard() {
  const t = useT("wsSettings");
  const { user, isLoaded } = useUser();
  const { openUserProfile } = useClerk();
  const [pwOpen, setPwOpen] = useState(false);

  if (!isLoaded || !user) {
    return (
      <Card padding="lg">
        <CardHeader title={t("signInTitle")} />
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </Card>
    );
  }

  return (
    <Card padding="lg">
      <CardHeader title={t("signInTitle")} />
      <Row title={t("signInEmail")} sub={user.primaryEmailAddress?.emailAddress ?? "—"}>
        <Button variant="secondary" size="sm" onClick={() => openUserProfile()}>{t("manage")}</Button>
      </Row>
      <Row title={t("passwordTitle")} sub={user.passwordEnabled ? t("passwordOn") : t("passwordNone")}>
        <Button variant="secondary" size="sm" onClick={() => setPwOpen(true)}>{user.passwordEnabled ? t("changePassword") : t("setPassword")}</Button>
      </Row>
      <div className={user.twoFactorEnabled ? "flex flex-wrap items-center gap-3 rounded-[20px] bg-success-soft p-4" : "flex flex-wrap items-center gap-3 rounded-[20px] bg-warning-soft p-4"}>
        <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
          <span className={user.twoFactorEnabled ? "text-base font-extrabold text-success" : "text-base font-extrabold text-warning"}>{user.twoFactorEnabled ? t("twoStepOn") : t("twoStepOff")}</span>
          <span className={user.twoFactorEnabled ? "text-[13px] text-success" : "text-[13px] text-warning"}>{user.twoFactorEnabled ? t("twoStepOnHint") : t("twoStepHint")}</span>
        </span>
        <Button variant={user.twoFactorEnabled ? "light" : "dark"} size="sm" onClick={() => openUserProfile()}>{user.twoFactorEnabled ? t("manage") : t("turnOn")}</Button>
      </div>
      <Sessions />
      {pwOpen ? <PasswordModal hasPassword={user.passwordEnabled} onClose={() => setPwOpen(false)} /> : null}
    </Card>
  );
}

function Row({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line-soft pb-3.5">
      <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
        <span className="text-base font-extrabold text-ink">{title}</span>
        <span className="break-words text-[13px] text-muted">{sub}</span>
      </span>
      {children}
    </div>
  );
}

function PasswordModal({ hasPassword, onClose }: { hasPassword: boolean; onClose: () => void }) {
  const t = useT("wsSettings");
  const toast = useToast();
  const { user } = useUser();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const mismatch = confirm !== "" && confirm !== next;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || next.length < 8 || next !== confirm) return;
    setError(null);
    startTransition(async () => {
      try {
        await user.updatePassword({ newPassword: next, signOutOfOtherSessions: signOutOthers, ...(hasPassword ? { currentPassword: current } : {}) });
        toast(t("passwordSaved"), "success");
        onClose();
      } catch (err) {
        setError(clerkError(t, err));
      }
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={hasPassword ? t("changePassword") : t("setPassword")}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t("cancel")}</Button>
          <Button type="submit" form="pw-form" loading={pending} disabled={next.length < 8 || next !== confirm || (hasPassword && current === "")}>{t("save")}</Button>
        </>
      }
    >
      <form id="pw-form" onSubmit={submit} className="flex flex-col gap-3.5">
        {hasPassword ? <Input label={t("currentPassword")} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /> : null}
        <Input label={t("newPassword")} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} hint={t("passwordRule")} required minLength={8} />
        <Input label={t("confirmPassword")} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={mismatch ? t("passwordMismatch") : undefined} required />
        <Checkbox checked={signOutOthers} onChange={setSignOutOthers} label={t("signOutOthers")} />
        {error ? <p role="alert" className="m-0 text-sm font-bold text-danger">{error}</p> : null}
      </form>
    </Modal>
  );
}

function Sessions() {
  const t = useT("wsSettings");
  const locale = useLocale();
  const toast = useToast();
  const { user } = useUser();
  const { session } = useSession();
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const list = await user.getSessions();
      setRows(
        list
          .filter((s) => s.status === "active")
          .sort((a, b) => (a.id === session?.id ? -1 : b.id === session?.id ? 1 : b.lastActiveAt.getTime() - a.lastActiveAt.getTime()))
          .map((s) => {
            const a = s.latestActivity;
            const device = [a.browserName, a.deviceType].filter(Boolean).join(" · ");
            return { id: s.id, device, place: [a.city, a.country].filter(Boolean).join(", "), lastActiveAt: s.lastActiveAt.toISOString(), mobile: a.isMobile ?? false, revoke: () => s.revoke() };
          }),
      );
    } catch {
      setFailed(true);
    }
  }, [user, session?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const revoke = async (targets: SessionRow[], message: string) => {
    setBusy(targets.length > 1 ? "all" : (targets[0]?.id ?? null));
    try {
      await Promise.all(targets.map((r) => r.revoke()));
      setRows((xs) => (xs ?? []).filter((x) => !targets.some((r) => r.id === x.id)));
      toast(message, "success");
    } catch (err) {
      toast(clerkError(t, err), "danger");
    } finally {
      setBusy(null);
    }
  };

  const others = (rows ?? []).filter((r) => r.id !== session?.id);

  return (
    <div className="flex flex-col gap-1 pt-1.5">
      <h3 className="m-0 text-base font-extrabold text-ink">{t("sessionsTitle")}</h3>
      {failed ? (
        <p className="m-0 py-2 text-sm text-muted">{t("sessionsError")}</p>
      ) : rows === null ? (
        <Skeleton className="mt-2 h-12" />
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((r) => {
            const mine = r.id === session?.id;
            const Icon = r.mobile ? Smartphone : Laptop;
            return (
              <li key={r.id} className="flex items-center gap-3 border-t border-line-soft py-3 first:border-t-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-tile bg-bg text-ink-3"><Icon size={18} aria-hidden /></span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-extrabold text-ink">{[r.device || t("sessionUnknown"), r.place].filter(Boolean).join(" · ")}</span>
                  <span className="text-xs text-muted">{t("sessionActive", { when: formatRelative(r.lastActiveAt, locale) })}</span>
                </span>
                {mine ? (
                  <Badge tone="success" size="sm">{t("thisDevice")}</Badge>
                ) : (
                  <Button size="sm" variant="secondary" loading={busy === r.id} disabled={busy !== null} onClick={() => void revoke([r], t("signedOutDevice"))}>
                    {t("signOut")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows !== null && others.length === 0 && !failed ? <p className="m-0 text-[13px] text-muted">{t("sessionsEmpty")}</p> : null}
      {others.length > 0 ? (
        <Button variant="ghost" className="self-start text-danger hover:text-danger" loading={busy === "all"} disabled={busy !== null} onClick={() => void revoke(others, t("signedOutOthers"))}>
          {t("signOutEverywhere")}
        </Button>
      ) : null}
    </div>
  );
}

function LegalCard() {
  const t = useT("wsSettings");
  const docs = [
    { title: t("partnerAgreement"), sub: t("partnerAgreementSub"), href: "/workspace/verification", cta: t("open"), external: false },
    { title: t("dpa"), sub: t("dpaSub"), href: "/legal/partners", cta: t("read"), external: true },
    { title: t("terms"), sub: t("termsSub"), href: "/legal/terms", cta: t("read"), external: true },
    { title: t("privacy"), sub: t("privacySub"), href: "/legal/privacy", cta: t("read"), external: true },
  ];
  return (
    <Card padding="lg">
      <CardHeader title={t("legalTitle")} sub={t("legalIntro")} />
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {docs.map((d) => (
          <li key={d.href + d.title} className="flex flex-wrap items-center gap-3 rounded-panel border-[1.5px] border-line-soft px-4 py-3.5">
            <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
              <b className="text-[15px] text-ink">{d.title}</b>
              <span className="text-[13px] text-muted">{d.sub}</span>
            </span>
            <ButtonLink href={d.href} size="sm" variant="secondary" external={d.external} iconRight={d.external ? <ExternalLink size={14} aria-hidden /> : undefined}>
              {d.cta}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ExportCard() {
  const t = useT("wsSettings");
  const toast = useToast();
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <Card padding="lg">
      <CardHeader title={t("exportTitle")} />
      <p className="m-0 text-sm leading-relaxed text-ink-2">{t("exportBody")}</p>
      {done ? (
        <p role="status" className="m-0 rounded-tile bg-success-soft px-4 py-3 text-sm font-extrabold text-success">{t("exportDone")}</p>
      ) : (
        <Button
          className="self-start"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await requestDataExportAction();
              if (r.ok) setDone(true);
              else toast(settingsError(t, r.code), "danger");
            })
          }
        >
          {t("exportCta")}
        </Button>
      )}
      <p className="m-0 text-[13px] text-muted">{t("exportNote")}</p>
    </Card>
  );
}

function DeleteCard({ ownedPartners }: { ownedPartners: string[] }) {
  const t = useT("wsSettings");
  const toast = useToast();
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const blocked = ownedPartners.length > 0;
  const expected = t("deleteWord");

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const r = await deleteAccountAction(word);
      if (r.ok) {
        toast(t("deleteDone"), "success");
        await signOut({ redirectUrl: "/" });
      } else setError(settingsError(t, r.code));
    });
  };

  return (
    <Card padding="lg" className="border-[1.5px] border-danger/25">
      <CardHeader title={<span className="text-danger">{t("deleteTitle")}</span>} />
      <p className="m-0 text-sm leading-relaxed text-ink-2">{t("deleteBody")}</p>
      {blocked ? <p className="m-0 rounded-tile bg-danger-soft px-4 py-3 text-[13px] font-bold text-danger">{t("deleteOwner", { names: ownedPartners.join(", ") })}</p> : null}
      <div className="flex flex-wrap gap-2">
        {blocked ? <ButtonLink href="/workspace/team" variant="secondary">{t("transferOwnership")}</ButtonLink> : null}
        <Button variant="danger" disabled={blocked} onClick={() => setOpen(true)}>{t("deleteCta")}</Button>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t("deleteConfirmTitle")}
        tone="danger"
        size="sm"
        closeLabel={t("close")}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button variant="danger" loading={pending} disabled={word.trim().toUpperCase() !== expected} onClick={submit}>{t("deleteCta")}</Button>
          </>
        }
      >
        <p className="m-0 text-sm leading-relaxed text-ink-3">{t("deleteBody")}</p>
        <Input label={t("deleteConfirmLabel", { word: expected })} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
        {error ? <p role="alert" className="m-0 text-sm font-bold text-danger">{error}</p> : null}
      </Modal>
    </Card>
  );
}
