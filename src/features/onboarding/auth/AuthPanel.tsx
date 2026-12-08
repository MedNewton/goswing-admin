"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useSignIn, useSignUp } from "@clerk/nextjs";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { Notice } from "@/ui/States";
import { cn } from "@/ui/cn";
import { LEGAL_PARTNER_URL, LEGAL_PRIVACY_URL } from "../links";
import { clerkErrorKey, type AuthErrorKey } from "./clerkErrors";
import { OtpInput } from "./OtpInput";

type Mode = "login" | "signup" | "forgot" | "consent";
type OAuth = "oauth_google" | "oauth_apple";
type SecondStrategy = "email_code" | "phone_code" | "totp";

/**
 * Partner log in / sign up (design partner-login-signup), on Clerk custom flows:
 * Google + Apple OAuth, email + password, email code, password reset by code,
 * optional second factor, and the legal consent of the sign-up.
 */
export function AuthPanel({ initialMode, redirectUrl, initialEmail = "", partnerType = null }: { initialMode: "login" | "signup"; redirectUrl: string | null; initialEmail?: string; partnerType?: "venue" | "organizer" | null }) {
  const t = useT("auth");
  const router = useRouter();
  const { isLoaded: inLoaded, signIn, setActive } = useSignIn();
  const { isLoaded: upLoaded, signUp, setActive: setActiveUp } = useSignUp();
  const ready = inLoaded && upLoaded;

  const [mode, setMode] = useState<Mode>(initialMode);
  const [codeStep, setCodeStep] = useState(false); // sign-up: email code
  const [secondStep, setSecondStep] = useState<SecondStrategy | null>(null); // log-in: 2FA
  const [resetStep, setResetStep] = useState(false); // forgot: code + new password
  const [ghostReset, setGhostReset] = useState(false); // no account: keep the answer neutral

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<AuthErrorKey | "consentRequired" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resent, setResent] = useState(false);

  const loginTarget = redirectUrl ?? "/workspace";
  const signupTarget = redirectUrl ?? (partnerType ? `/onboarding?type=${partnerType}` : "/onboarding");

  // An OAuth sign-up that still needs the legal consent comes back here (continueSignUpUrl).
  useEffect(() => {
    if (!upLoaded || !signUp) return;
    if (signUp.status === "missing_requirements" && signUp.missingFields.includes("legal_accepted")) setMode("consent");
  }, [upLoaded, signUp]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const switchMode = (m: "login" | "signup") => {
    setMode(m);
    setCodeStep(false);
    setSecondStep(null);
    setError(null);
    setNotice(null);
    setCode("");
    try {
      const qs = window.location.search;
      window.history.replaceState(null, "", `/${m}${qs}`);
    } catch {
      // ignore
    }
  };

  const fail = (err: unknown) => setError(clerkErrorKey(err));

  const finish = async (sessionId: string | null, target: string, up = false) => {
    if (!sessionId) return setError("errGeneric");
    await (up ? setActiveUp : setActive)?.({ session: sessionId });
    router.replace(target);
  };

  // ── OAuth ───────────────────────────────────────────────────────────────
  const oauth = async (strategy: OAuth) => {
    if (!ready || !signIn || !signUp) return;
    setError(null);
    if (mode === "signup" && !consent) return setError("consentRequired");
    setBusy(strategy);
    try {
      if (mode === "signup") {
        await signUp.authenticateWithRedirect({ strategy, redirectUrl: "/sso-callback", redirectUrlComplete: signupTarget, legalAccepted: true });
      } else {
        await signIn.authenticateWithRedirect({ strategy, redirectUrl: "/sso-callback", redirectUrlComplete: loginTarget });
      }
    } catch (err) {
      fail(err);
      setBusy(null);
    }
  };

  // ── Log in ──────────────────────────────────────────────────────────────
  const startSecondFactor = async () => {
    if (!signIn) return;
    const factors = signIn.supportedSecondFactors ?? [];
    const emailF = factors.find((f) => f.strategy === "email_code");
    const phoneF = factors.find((f) => f.strategy === "phone_code");
    if (emailF && "emailAddressId" in emailF) {
      await signIn.prepareSecondFactor({ strategy: "email_code", emailAddressId: emailF.emailAddressId });
      setSecondStep("email_code");
    } else if (factors.some((f) => f.strategy === "totp")) {
      setSecondStep("totp");
    } else if (phoneF && "phoneNumberId" in phoneF) {
      await signIn.prepareSecondFactor({ strategy: "phone_code", phoneNumberId: phoneF.phoneNumberId });
      setSecondStep("phone_code");
    } else {
      setError("errGeneric");
    }
    setCode("");
  };

  const login = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !signIn) return;
    setError(null);
    setNotice(null);
    setBusy("login");
    try {
      const res = await signIn.create({ identifier: email.trim(), password });
      if (res.status === "complete") await finish(res.createdSessionId, loginTarget);
      else if (res.status === "needs_second_factor") await startSecondFactor();
      else setError("errGeneric");
    } catch (err) {
      const key = clerkErrorKey(err);
      if (key === "errAlreadySignedIn") router.replace(loginTarget);
      else setError(key);
    } finally {
      setBusy(null);
    }
  };

  const verifySecond = async (value = code) => {
    if (!signIn || !secondStep || value.length < 6) return;
    setError(null);
    setBusy("second");
    try {
      const res = await signIn.attemptSecondFactor({ strategy: secondStep, code: value });
      if (res.status === "complete") await finish(res.createdSessionId, loginTarget);
      else setError("errGeneric");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  // ── Sign up ─────────────────────────────────────────────────────────────
  const signup = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !signUp) return;
    setError(null);
    if (!consent) return setError("consentRequired");
    setBusy("signup");
    try {
      await signUp.create({ emailAddress: email.trim(), password, legalAccepted: true });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setCode("");
      setCodeStep(true);
      setCooldown(30);
    } catch (err) {
      const key = clerkErrorKey(err);
      if (key === "errEmailTaken") {
        // Same Clerk account as the app: log in with it instead (spec D.2).
        setMode("login");
        setNotice(t("emailTakenNotice"));
        try {
          window.history.replaceState(null, "", `/login${window.location.search}`);
        } catch {
          // ignore
        }
      } else setError(key);
    } finally {
      setBusy(null);
    }
  };

  const verifyEmail = async (value = code) => {
    if (!signUp || value.length < 6) return;
    setError(null);
    setBusy("verify");
    try {
      const res = await signUp.attemptEmailAddressVerification({ code: value });
      if (res.status === "complete") await finish(res.createdSessionId, signupTarget, true);
      else if (res.missingFields.includes("legal_accepted")) setMode("consent");
      else setError("errGeneric");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setError(null);
    try {
      if (mode === "signup" && signUp) await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      else if (mode === "forgot" && signIn && !ghostReset) await signIn.create({ strategy: "reset_password_email_code", identifier: email.trim() });
      else if (secondStep === "email_code" || secondStep === "phone_code") await startSecondFactor();
      setResent(true);
      setCooldown(30);
      setTimeout(() => setResent(false), 4000);
    } catch (err) {
      fail(err);
    }
  };

  const acceptConsent = async (e: FormEvent) => {
    e.preventDefault();
    if (!signUp) return;
    setError(null);
    if (!consent) return setError("consentRequired");
    setBusy("consent");
    try {
      const res = await signUp.update({ legalAccepted: true });
      if (res.status === "complete") await finish(res.createdSessionId, signupTarget, true);
      else setError("errGeneric");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  // ── Forgot password ─────────────────────────────────────────────────────
  const sendReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    setBusy("forgot");
    try {
      await signIn.create({ strategy: "reset_password_email_code", identifier: email.trim() });
      setGhostReset(false);
      setResetStep(true);
      setCooldown(30);
    } catch (err) {
      const key = clerkErrorKey(err);
      // Never reveal whether the account exists.
      if (key === "errAccountNotFound" || key === "errOauthOnly") {
        setGhostReset(true);
        setResetStep(true);
        setCooldown(30);
      } else setError(key);
    } finally {
      setBusy(null);
    }
  };

  const doReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!signIn) return;
    setError(null);
    if (ghostReset) return setError("errBadCode");
    setBusy("reset");
    try {
      const res = await signIn.attemptFirstFactor({ strategy: "reset_password_email_code", code, password });
      if (res.status === "complete") await finish(res.createdSessionId, loginTarget);
      else if (res.status === "needs_second_factor") {
        setMode("login");
        await startSecondFactor();
      } else setError("errGeneric");
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────
  const heading =
    mode === "consent" ? t("consentTitle") : mode === "forgot" ? t("forgotTitle") : mode === "signup" ? (codeStep ? t("codeTitle") : t("signupTitle")) : secondStep ? t("secondTitle") : t("loginTitle");
  const sub =
    mode === "consent"
      ? t("consentSub")
      : mode === "forgot"
        ? null
        : mode === "signup"
          ? codeStep
            ? t("codeSub")
            : t("signupSub")
          : secondStep
            ? secondStep === "totp"
              ? t("secondSubTotp")
              : secondStep === "phone_code"
                ? t("secondSubPhone")
                : t("secondSubEmail")
            : t("loginSub");
  const showTabs = (mode === "login" || mode === "signup") && !codeStep && !secondStep;

  const errorText = error ? t(error) : null;
  const resendLabel = resent ? t("resent") : cooldown > 0 ? t("resendIn", { s: cooldown }) : t("resend");

  return (
    <div className="flex min-w-0 flex-col gap-[18px] rounded-card bg-surface p-6 shadow-[0_8px_24px_rgba(20,18,31,0.08)] sm:p-9">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">{heading}</h1>
        {sub ? <p className="m-0 text-muted">{sub}</p> : null}
      </div>

      {showTabs ? (
        <div role="tablist" aria-label={t("tabsLabel")} className="flex rounded-full bg-bg p-[5px]">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => mode !== m && switchMode(m)}
              className={cn(
                "h-11 min-w-0 flex-1 truncate rounded-full border-none px-3 text-[15px] font-extrabold text-ink transition-colors",
                mode === m ? "bg-surface shadow-[0_2px_8px_rgba(20,18,31,0.08)]" : "bg-transparent hover:bg-surface/60",
              )}
            >
              {m === "login" ? t("tabLogin") : t("tabSignup")}
            </button>
          ))}
        </div>
      ) : null}

      {notice ? <Notice tone="info">{notice}</Notice> : null}
      {redirectUrl?.startsWith("/invite/") && showTabs ? <Notice tone="info">{t("inviteNotice")}</Notice> : null}

      {/* Log in */}
      {mode === "login" && !secondStep ? (
        <form onSubmit={login} className="flex flex-col gap-[18px]" noValidate>
          <OAuthButtons onPick={oauth} busy={busy} disabled={!ready} />
          <OrLine label={t("or")} />
          <AuthInput label={t("email")} type="email" autoComplete="email" placeholder={t("emailPh")} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <PasswordInput label={t("password")} autoComplete="current-password" placeholder="••••••••" value={password} onChange={setPassword} showLabel={t("showPassword")} hideLabel={t("hidePassword")} />
          <div className="flex justify-end">
            <LinkButton onClick={() => { setMode("forgot"); setResetStep(false); setError(null); setNotice(null); }}>{t("forgotLink")}</LinkButton>
          </div>
          <ErrorLine text={errorText}>
            {error === "errAccountNotFound" ? <LinkButton onClick={() => switchMode("signup")}>{t("createAccount")}</LinkButton> : null}
          </ErrorLine>
          <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "login"} disabled={!ready || !email || !password}>
            {t("loginCta")}
          </Button>
          <p className="m-0 text-center text-sm text-muted">
            {t("newHere")} <LinkButton onClick={() => switchMode("signup")}>{t("createAccount")}</LinkButton>
          </p>
        </form>
      ) : null}

      {/* Log in: second factor */}
      {mode === "login" && secondStep ? (
        <form onSubmit={(e) => { e.preventDefault(); void verifySecond(); }} className="flex flex-col gap-4">
          <OtpInput value={code} onChange={setCode} onComplete={(v) => void verifySecond(v)} digitLabel={(n) => t("digit", { n })} invalid={!!error} autoFocus />
          <ErrorLine text={errorText} />
          <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "second"} disabled={code.length < 6}>
            {t("verify")}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <LinkButton onClick={() => { setSecondStep(null); setError(null); }}>{t("backToLogin")}</LinkButton>
            {secondStep !== "totp" ? <LinkButton onClick={() => void resend()} disabled={cooldown > 0}>{resendLabel}</LinkButton> : null}
          </div>
        </form>
      ) : null}

      {/* Sign up */}
      {mode === "signup" && !codeStep ? (
        <form onSubmit={signup} className="flex flex-col gap-[18px]" noValidate>
          <OAuthButtons onPick={oauth} busy={busy} disabled={!ready} />
          <OrLine label={t("or")} />
          <AuthInput label={t("email")} type="email" autoComplete="email" placeholder={t("emailPh")} value={email} onChange={(e) => setEmail(e.target.value)} required />
          <PasswordInput label={t("newPassword")} autoComplete="new-password" placeholder={t("newPasswordPh")} value={password} onChange={setPassword} showLabel={t("showPassword")} hideLabel={t("hidePassword")} />
          <ConsentBox checked={consent} onChange={(v) => { setConsent(v); if (v && error === "consentRequired") setError(null); }} invalid={error === "consentRequired"} />
          <div id="clerk-captcha" />
          <ErrorLine text={errorText} />
          <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "signup"} disabled={!ready || !email || password.length < 8 || !consent}>
            {t("continue")}
          </Button>
          <p className="m-0 text-center text-[13px] leading-relaxed text-muted">{t("oauthNote")}</p>
        </form>
      ) : null}

      {/* Sign up: email code */}
      {mode === "signup" && codeStep ? (
        <form onSubmit={(e) => { e.preventDefault(); void verifyEmail(); }} className="flex flex-col gap-4">
          <p className="m-0 leading-relaxed text-muted">
            {t("codeSentBefore")} <b className="break-all text-ink">{email}</b>
            {t("codeSentAfter")}
          </p>
          <OtpInput value={code} onChange={setCode} onComplete={(v) => void verifyEmail(v)} digitLabel={(n) => t("digit", { n })} invalid={!!error} autoFocus />
          <ErrorLine text={errorText} />
          <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "verify"} disabled={code.length < 6}>
            {t("verify")}
          </Button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <LinkButton onClick={() => { setCodeStep(false); setError(null); }}>{t("changeEmail")}</LinkButton>
            <LinkButton onClick={() => void resend()} disabled={cooldown > 0}>{resendLabel}</LinkButton>
          </div>
        </form>
      ) : null}

      {/* OAuth sign-up missing the consent */}
      {mode === "consent" ? (
        <form onSubmit={acceptConsent} className="flex flex-col gap-[18px]">
          <ConsentBox checked={consent} onChange={(v) => { setConsent(v); if (v) setError(null); }} invalid={error === "consentRequired"} />
          <ErrorLine text={errorText} />
          <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "consent"} disabled={!consent}>
            {t("continue")}
          </Button>
        </form>
      ) : null}

      {/* Forgot password */}
      {mode === "forgot" ? (
        <div className="flex flex-col gap-[18px]">
          {!resetStep ? (
            <form onSubmit={sendReset} className="flex flex-col gap-[18px]" noValidate>
              <p className="m-0 text-muted">{t("forgotIntro")}</p>
              <AuthInput label={t("email")} type="email" autoComplete="email" placeholder={t("emailPh")} value={email} onChange={(e) => setEmail(e.target.value)} required />
              <ErrorLine text={errorText} />
              <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "forgot"} disabled={!ready || !email}>
                {t("sendCode")}
              </Button>
            </form>
          ) : (
            <form onSubmit={doReset} className="flex flex-col gap-4">
              <div role="status" className="rounded-tile bg-success-soft p-3.5 font-bold text-success">
                {t("forgotSent")}
              </div>
              <span className="text-sm font-extrabold text-ink">{t("resetCode")}</span>
              <OtpInput value={code} onChange={setCode} digitLabel={(n) => t("digit", { n })} invalid={error === "errBadCode" || error === "errCodeExpired"} autoFocus />
              <PasswordInput label={t("newPasswordReset")} autoComplete="new-password" placeholder={t("newPasswordPh")} value={password} onChange={setPassword} showLabel={t("showPassword")} hideLabel={t("hidePassword")} />
              <ErrorLine text={errorText} />
              <Button type="submit" size="lg" className="h-[54px] w-full text-[15px]" loading={busy === "reset"} disabled={code.length < 6 || password.length < 8}>
                {t("resetCta")}
              </Button>
              <div className="flex justify-end text-sm">
                <LinkButton onClick={() => void resend()} disabled={cooldown > 0}>{resendLabel}</LinkButton>
              </div>
            </form>
          )}
          <LinkButton onClick={() => switchMode("login")} className="self-center">
            {t("backToLogin")}
          </LinkButton>
          <p className="m-0 text-[13px] leading-relaxed text-muted">{t("oauthForgotNote")}</p>
        </div>
      ) : null}

      <div className="flex items-center justify-center gap-1.5 text-xs text-muted">
        <Lock size={13} aria-hidden />
        {t("secure")}
      </div>
    </div>
  );
}

// ── Small pieces ──────────────────────────────────────────────────────────

function OAuthButtons({ onPick, busy, disabled }: { onPick: (s: OAuth) => void; busy: string | null; disabled: boolean }) {
  const t = useT("auth");
  const cls =
    "flex h-[52px] w-full min-w-0 items-center justify-center gap-3 rounded-tile border-[1.5px] border-line bg-surface px-4 text-[15px] font-extrabold text-ink transition-colors hover:border-line-strong hover:bg-bg disabled:cursor-not-allowed disabled:opacity-60";
  return (
    <div className="flex flex-col gap-2.5">
      <button type="button" className={cls} disabled={disabled || !!busy} onClick={() => onPick("oauth_google")}>
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden className="shrink-0">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
        </svg>
        <span className="truncate">{busy === "oauth_google" ? t("redirecting") : t("google")}</span>
      </button>
      <button type="button" className={cls} disabled={disabled || !!busy} onClick={() => onPick("oauth_apple")}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="#14121F" aria-hidden className="shrink-0">
          <path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.2-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.8-4.1zM14 5.1c.7-.8 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z" />
        </svg>
        <span className="truncate">{busy === "oauth_apple" ? t("redirecting") : t("apple")}</span>
      </button>
    </div>
  );
}

function OrLine({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted">
      <span className="h-px flex-1 bg-line" />
      {label}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

const inputCls =
  "h-[52px] w-full min-w-0 rounded-tile border-[1.5px] border-line bg-surface px-4 text-base font-medium text-ink outline-none transition-[border-color,box-shadow] placeholder:text-subtle focus:border-brand focus:shadow-[var(--shadow-focus)] aria-[invalid=true]:border-danger";

function AuthInput({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-extrabold text-ink">
        {label}
      </label>
      <input id={id} className={inputCls} {...rest} />
    </div>
  );
}

function PasswordInput({ label, value, onChange, showLabel, hideLabel, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type"> & { label: string; value: string; onChange: (v: string) => void; showLabel: string; hideLabel: string }) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-extrabold text-ink">
        {label}
      </label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, "pr-14")} {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? hideLabel : showLabel} aria-pressed={show} className="absolute right-1.5 top-1.5 flex size-10 items-center justify-center rounded-full border-none bg-transparent text-muted hover:bg-bg hover:text-ink">
          {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
    </div>
  );
}

function ConsentBox({ checked, onChange, invalid }: { checked: boolean; onChange: (v: boolean) => void; invalid?: boolean }) {
  const t = useT("auth");
  const id = useId();
  return (
    <div className={cn("flex gap-2.5 rounded-tile text-sm leading-normal text-muted", invalid && "bg-danger-soft p-3")}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={invalid ? true : undefined} className="mt-0.5 size-5 shrink-0 accent-brand" />
      <label htmlFor={id}>
        {t("consentA")}{" "}
        <Link href={LEGAL_PARTNER_URL} target="_blank" className="font-bold">
          {t("partnerAgreement")}
        </Link>{" "}
        {t("consentB")}{" "}
        <Link href={LEGAL_PRIVACY_URL} target="_blank" className="font-bold">
          {t("privacy")}
        </Link>
        {t("consentC")}
      </label>
    </div>
  );
}

function LinkButton({ children, onClick, disabled, className }: { children: ReactNode; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn("border-none bg-transparent p-0 text-sm font-extrabold text-brand-ink hover:text-brand-deep disabled:cursor-default disabled:text-subtle", className)}>
      {children}
    </button>
  );
}

function ErrorLine({ text, children }: { text: string | null; children?: ReactNode }) {
  if (!text) return null;
  return (
    <p role="alert" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-tile bg-danger-soft px-3.5 py-3 text-sm font-bold text-danger">
      <span>{text}</span>
      {children}
    </p>
  );
}
