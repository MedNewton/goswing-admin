"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { useT } from "@/i18n/client";
import { Button } from "@/ui/Button";
import { useToast } from "@/ui/Toast";
import { cn } from "@/ui/cn";
import { AuthHeader } from "../auth/AuthHeader";
import { saveDraftAction, submitOnboardingAction, type SubmitResult } from "./actions";
import { defaultState, firstInvalidStep, restoreState, validateStep, type FieldError, type Step, type WizardState } from "./model";
import { Preview } from "./Preview";
import { StepKind, StepProfile } from "./StepsStart";
import { StepPage, type MusicTag } from "./StepPage";
import { StepVenue } from "./StepVenue";
import { StepOrganizer } from "./StepOrganizer";
import { DoneCard, StepReview } from "./StepReview";

type Props = {
  initial: WizardState;
  draftId: string | null;
  /** updatedAt of the server draft (route 64), to compare with this tab's copy. */
  draftUpdatedAt: string | null;
  tags: MusicTag[];
  loginEmail: string;
  /** `?new=1`: a second partner profile for an existing user. */
  isNew: boolean;
  agreementVersion: string | null;
  reviewDays: number | null;
};

type Stored = { savedAt: number; draftId: string | null; state: unknown };

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

function readStored(key: string): Stored | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Stored;
    return v && typeof v.savedAt === "number" ? v : null;
  } catch {
    return null;
  }
}

/** Partner onboarding (design partner-onboarding): 5 steps, live preview, draft, route 65. */
export function Wizard({ initial, draftId: initialDraftId, draftUpdatedAt, tags, loginEmail, isNew, agreementVersion: initialAgreement, reviewDays }: Props) {
  const t = useT("onboarding");
  const toast = useToast();
  const router = useRouter();
  const storageKey = isNew ? "gs_onboarding_v1_new" : "gs_onboarding_v1";

  const [s, setS] = useState<WizardState>(initial);
  const [draftId, setDraftId] = useState(initialDraftId);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [done, setDone] = useState<"venue" | "organizer" | null>(null);
  const [agreementVersion, setAgreementVersion] = useState(initialAgreement);
  const restored = useRef(false);
  const idem = useRef<{ sig: string; key: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  // This tab's copy wins when it is newer than the server draft (e.g. after the language switch reload).
  useEffect(() => {
    const st = readStored(storageKey);
    const serverAt = draftUpdatedAt ? Date.parse(draftUpdatedAt) : 0;
    if (st && st.savedAt > (Number.isFinite(serverAt) ? serverAt : 0)) {
      setS(restoreState(st.state, defaultState(initial.language)));
      if (st.draftId) setDraftId(st.draftId);
    }
    restored.current = true;
  }, [storageKey, draftUpdatedAt, initial.language]);

  useEffect(() => {
    if (!restored.current || done) return;
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), draftId, state: s } satisfies Stored));
    } catch {
      // storage full or blocked: the server draft still works
    }
  }, [s, draftId, storageKey, done]);

  const set = useCallback((patch: Partial<WizardState>) => {
    setS((cur) => ({ ...cur, ...patch }));
    setSaved(false);
    setErrors((errs) => (errs.length ? errs.filter((e) => !(e in patch) && !(e === "address" && "googlePlaceId" in patch)) : errs));
  }, []);

  const step = s.step;
  const venue = s.kind === "venue";
  const titles: Record<Step, string> = { 1: t("step1"), 2: t("step2"), 3: venue ? t("step3Venue") : t("step3Org"), 4: venue ? t("step4Venue") : t("step4Org"), 5: t("step5") };
  const subs: Record<Step, string> = { 1: t("sub1"), 2: t("sub2"), 3: t("sub3"), 4: venue ? t("sub4Venue") : t("sub4Org"), 5: t("sub5") };
  const pct = done ? 100 : Math.round(((step - 1) / 4) * 100);

  const scrollTop = () => top.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const go = (n: Step) => {
    setS((cur) => ({ ...cur, step: n }));
    setErrors([]);
    scrollTop();
  };

  const saveDraft = async (state: WizardState) => {
    const r = await saveDraftAction({ draftId, state });
    if (r.ok) setDraftId(r.draftId);
    return r;
  };

  const next = () => {
    const errs = validateStep(s, step);
    if (errs.length) {
      setErrors(errs);
      toast(t("fixErrors"), "danger");
      return;
    }
    const n = Math.min(5, step + 1) as Step;
    const nextState = { ...s, step: n };
    setS(nextState);
    setErrors([]);
    scrollTop();
    void saveDraft(nextState); // silent: the tab copy covers a missing route
  };

  const saveExit = async () => {
    setSaving(true);
    const r = await saveDraft(s);
    setSaving(false);
    if (r.ok) {
      setSaved(true);
      toast(t("savedToast"), "success");
      router.push("/");
    } else if (r.code === "missing") {
      setSaved(true);
      toast(t("savedLocalToast"));
    } else toast(t("saveFailed"), "danger");
  };

  const submitError = (r: Exclude<SubmitResult, { ok: true }>) => {
    const msg: Record<typeof r.code, Parameters<typeof t>[0]> = {
      conflict: "errConflict",
      agreement_version_outdated: "errAgreement",
      venue_required: "errVenueRequired",
      venue_not_allowed: "errVenueNotAllowed",
      unknown_upload: "errUnknownUpload",
      rate_limited: "errRateLimited",
      validation_failed: "errValidation",
      consent: "consentRequired",
      missing: "errMissing",
      unauthenticated: "errUnauthenticated",
      error: "errGeneric",
    };
    toast(t(msg[r.code]), "danger");
    if (r.code === "agreement_version_outdated") {
      setConsent(false);
      if (r.current) setAgreementVersion(r.current);
    }
    if (r.code === "unauthenticated") router.push(`/login?redirect_url=${encodeURIComponent(isNew ? "/onboarding?new=1" : "/onboarding")}`);
    if (r.step) {
      go(r.step);
      setErrors(r.code === "conflict" ? ["name"] : validateStep(s, r.step));
    }
  };

  const submit = async () => {
    const bad = firstInvalidStep(s);
    if (bad) {
      go(bad);
      setErrors(validateStep(s, bad));
      toast(t("fixErrors"), "danger");
      return;
    }
    if (!consent) {
      setConsentError(true);
      return;
    }
    const sig = JSON.stringify(s);
    if (idem.current?.sig !== sig) idem.current = { sig, key: newKey() };
    setBusy(true);
    const r = await submitOnboardingAction({ state: s, draftId, idempotencyKey: idem.current.key, consent, agreementVersion });
    setBusy(false);
    if (!r.ok) {
      submitError(r);
      return;
    }
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
    setDone(r.partnerType);
    scrollTop();
    router.refresh();
  };

  const stepper: Step[] = [1, 2, 3, 4, 5];

  return (
    <>
      <AuthHeader
        homeLabel={t("homeAria")}
        pill={t("pill")}
        actions={
          done ? null : (
            <Button variant="secondary" size="sm" onClick={() => void saveExit()} loading={saving} disabled={saving || busy} aria-label={t("saveExit")} className="px-3 sm:px-3.5">
              {saved ? <Check size={16} aria-hidden /> : <Save size={16} aria-hidden />}
              <span className="hidden sm:inline">{saved ? t("saved") : t("saveExit")}</span>
            </Button>
          )
        }
      />
      <main ref={top} className="mx-auto flex w-full max-w-[1240px] scroll-mt-4 flex-col gap-6 px-4 pb-20 pt-5 sm:px-8 sm:pt-8">
        <div className="relative flex flex-col gap-5 overflow-hidden rounded-card bg-ink p-5 text-white sm:p-8">
          <span aria-hidden className="pointer-events-none absolute -right-16 -top-28 size-[340px] rounded-full bg-[radial-gradient(circle,rgba(91,54,242,0.6),transparent_70%)]" />
          <span aria-hidden className="pointer-events-none absolute -bottom-40 right-52 size-[300px] rounded-full bg-[radial-gradient(circle,rgba(224,41,107,0.35),transparent_70%)]" />
          <div className="relative flex items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs font-extrabold tracking-[0.1em] text-[#F4B3CC]">{(isNew ? t("eyebrowNew", { n: done ? 5 : step }) : t("eyebrow", { n: done ? 5 : step })).toUpperCase()}</div>
              <h1 className="m-0 mb-1 mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[40px]">{done ? t("doneTitle") : titles[step]}</h1>
              <div className="text-[15px] text-[#CFCBDD] sm:text-base">{done ? t("doneSub") : subs[step]}</div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[26px] font-extrabold tabular sm:text-[32px]">{pct}%</div>
              <div className="text-[13px] text-[#CFCBDD]">{t("complete")}</div>
            </div>
          </div>
          <div className="relative h-2 rounded-full bg-ink-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("complete")}>
            <span className="block h-2 rounded-full bg-gradient-to-r from-brand to-live transition-[width]" style={{ width: `${Math.max(4, pct)}%` }} />
          </div>
          <nav aria-label={t("stepsAria")} className="relative flex flex-wrap gap-2">
            {stepper.map((n) => {
              const cur = n === step && !done;
              const past = n < step || !!done;
              const canGo = !done && n <= step;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={!canGo}
                  aria-current={cur ? "step" : undefined}
                  onClick={() => canGo && go(n)}
                  className={cn(
                    "flex h-11 items-center gap-2.5 whitespace-nowrap rounded-full border-none pl-1.5 text-sm font-extrabold disabled:cursor-default",
                    cur ? "bg-surface pr-4 text-ink" : past ? "bg-ink-2 pr-1.5 text-white sm:pr-4" : "bg-ink-2 pr-1.5 text-subtle sm:pr-4",
                  )}
                >
                  <span className={cn("flex size-8 items-center justify-center rounded-full text-[13px] text-white", cur ? "bg-ink" : past ? "bg-success" : "bg-[#3A3648]")}>
                    {past ? <Check size={15} aria-hidden /> : n}
                  </span>
                  <span className={cn(!cur && "sr-only sm:not-sr-only")}>{titles[n]}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-5">
            {done ? (
              <DoneCard kind={done} reviewDays={reviewDays} />
            ) : (
              <>
                {step === 1 ? <StepKind s={s} set={set} errors={errors} /> : null}
                {step === 2 ? <StepProfile s={s} set={set} errors={errors} loginEmail={loginEmail} /> : null}
                {step === 3 ? <StepPage s={s} set={set} errors={errors} tags={tags} /> : null}
                {step === 4 && venue ? <StepVenue s={s} set={set} errors={errors} /> : null}
                {step === 4 && !venue ? <StepOrganizer s={s} set={set} errors={errors} /> : null}
                {step === 5 ? (
                  <StepReview
                    s={s}
                    tags={tags}
                    consent={consent}
                    consentError={consentError && !consent}
                    onConsent={(v) => {
                      setConsent(v);
                      if (v) setConsentError(false);
                    }}
                    go={go}
                  />
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {step > 1 ? (
                    <Button variant="ghost" onClick={() => go((step - 1) as Step)} disabled={busy}>
                      {t("prev")}
                    </Button>
                  ) : (
                    <span />
                  )}
                  {step < 5 ? (
                    <Button size="lg" onClick={next} className="px-7">
                      {t("next")}
                    </Button>
                  ) : (
                    <Button size="lg" onClick={() => void submit()} loading={busy} disabled={busy} className="px-7">
                      {busy ? t("creating") : t("create")}
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
          <Preview s={s} step={done ? 5 : step} tags={tags} />
        </div>
      </main>
    </>
  );
}
