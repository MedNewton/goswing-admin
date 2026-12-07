"use client";

import { useRef, useState, useTransition } from "react";
import { setLocale, useLocale, useT } from "@/i18n/client";
import type { Locale } from "@/i18n/define";
import { Avatar } from "@/ui/Avatar";
import { Button } from "@/ui/Button";
import { Card, CardHeader } from "@/ui/Card";
import { Input, Select } from "@/ui/Field";
import { useToast } from "@/ui/Toast";
import { removeAvatarAction, saveLanguageAction, saveProfileAction, uploadAvatarAction } from "./actions";
import { settingsError } from "./errors";

type Initial = { displayName: string; email: string | null; phone: string; occupation: string; avatarUrl: string | null };

/** My profile: photo, name, phone, job title (routes 62/63, 169) and language (route 15). */
export function ProfileForm({ initial, loadFailed }: { initial: Initial; loadFailed: boolean }) {
  const t = useT("wsSettings");
  const locale = useLocale();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initial.displayName);
  const [phone, setPhone] = useState(initial.phone);
  const [job, setJob] = useState(initial.occupation);
  const [avatar, setAvatar] = useState(initial.avatarUrl);
  const [saving, startSave] = useTransition();
  const [photoBusy, startPhoto] = useTransition();
  const [langBusy, startLang] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    startPhoto(async () => {
      const r = await uploadAvatarAction(fd);
      if (r.ok) {
        setAvatar(r.data.avatarUrl);
        toast(t("photoSaved"), "success");
      } else toast(settingsError(t, r.code), "danger");
    });
  };

  const removePhoto = () =>
    startPhoto(async () => {
      const r = await removeAvatarAction();
      if (r.ok) {
        setAvatar(null);
        toast(t("photoRemoved"), "success");
      } else toast(settingsError(t, r.code), "danger");
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startSave(async () => {
      const r = await saveProfileAction({ displayName: name, phone, occupation: job });
      if (r.ok) toast(t("profileSaved"), "success");
      else setError(settingsError(t, r.code));
    });
  };

  const changeLanguage = (v: Locale) =>
    startLang(async () => {
      await saveLanguageAction(v);
      setLocale(v);
    });

  return (
    <>
      <Card padding="lg">
        <form onSubmit={submit} className="flex flex-col gap-[18px]" noValidate>
          {loadFailed ? <p role="status" className="m-0 rounded-tile bg-warning-soft px-4 py-3 text-[13px] text-ink-3">{t("profileLoadError")}</p> : null}
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name={name !== "" ? name : initial.email} src={avatar} size={88} />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label={t("photoLabel")} onChange={onFile} tabIndex={-1} />
                <Button variant="soft" loading={photoBusy} onClick={() => fileRef.current?.click()}>{t("changePhoto")}</Button>
                {avatar ? (
                  <Button variant="ghost" className="text-danger hover:text-danger" disabled={photoBusy} onClick={removePhoto}>
                    {t("removePhoto")}
                  </Button>
                ) : null}
              </div>
              <span className="text-xs text-muted">{t("photoHint")}</span>
            </div>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Input label={t("fullName")} value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" />
            <Input label={t("email")} value={initial.email ?? ""} readOnly disabled hint={t("emailHint")} type="email" />
            <Input label={t("phone")} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" placeholder={t("phonePlaceholder")} maxLength={30} autoComplete="tel" />
            <Input label={t("jobTitle")} value={job} onChange={(e) => setJob(e.target.value)} placeholder={t("jobTitlePlaceholder")} maxLength={100} autoComplete="organization-title" />
          </div>
          <p className="m-0 text-[13px] leading-relaxed text-muted">{t("sameAccount")}</p>
          {error ? <p role="alert" className="m-0 text-sm font-bold text-danger">{error}</p> : null}
          <Button type="submit" className="self-end" loading={saving} disabled={name.trim() === ""}>{t("saveProfile")}</Button>
        </form>
      </Card>

      <Card padding="lg">
        <CardHeader title={t("language")} sub={t("languageHint")} />
        <Select aria-label={t("language")} value={locale} disabled={langBusy} onChange={(e) => changeLanguage(e.target.value === "en" ? "en" : "fr")} className="max-w-[320px]">
          <option value="fr">{t("langFr")}</option>
          <option value="en">{t("langEn")}</option>
        </Select>
      </Card>
    </>
  );
}
