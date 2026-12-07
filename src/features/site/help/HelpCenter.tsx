"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/ui";
import { Icon } from "@/site/icons";
import { CONTACT } from "../config";
import { ContactForm } from "./ContactForm";
import { FAQ, type Audience } from "./faq";

type HelpKey = Parameters<ReturnType<typeof useT<"help">>>[0];

/**
 * Help center body (design web-help): audience switch, search, topic cards,
 * FAQ accordion, legal links and the contact form. `#partners` opens the
 * partner FAQ; `#contact` scrolls to the form.
 */
export function HelpCenter() {
  const t = useT("help");
  const k = (key: string, vars?: Record<string, string>) => t(key as HelpKey, vars);
  const [audience, setAudience] = useState<Audience>("guests");
  const [topic, setTopic] = useState(0);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (h === "partners" || h === "partenaires") {
        setAudience("partners");
        setTopic(0);
        setOpen(null);
      }
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const vars = { privacy: CONTACT.privacy, support: CONTACT.support, partners: CONTACT.partners };
  const { prefix, topics } = FAQ[audience];
  const all = useMemo(
    () =>
      topics.flatMap((tp) =>
        Array.from({ length: tp.count }, (_, i) => ({
          id: `${tp.id}-${i + 1}`,
          q: k(`${prefix}_${tp.id}_q${i + 1}`),
          a: k(`${prefix}_${tp.id}_a${i + 1}`, vars),
          topic: tp.id,
        })),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t changes with the locale
    [t, prefix, topics],
  );
  const query = q.trim().toLowerCase();
  const hits = query ? all.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(query)) : null;
  const current = topics[Math.min(topic, topics.length - 1)] ?? topics[0]!;
  const faqs = hits ?? all.filter((f) => f.topic === current.id);

  const legal = [
    { href: "/legal/terms", label: t("legalTerms") },
    { href: "/legal/terms-of-sale", label: t("legalSale") },
    { href: "/legal/refunds", label: t("legalRefunds") },
    { href: "/legal/privacy", label: t("legalPrivacy") },
    { href: "/legal/delete-account", label: t("legalDelete") },
    { href: "/legal/report", label: t("legalReport") },
  ];

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col gap-7 px-4 pb-20 pt-6 sm:px-8 sm:pt-8">
      <div className="flex flex-col items-center gap-[18px] rounded-card bg-ink px-5 py-10 text-center text-white sm:p-12">
        <h1 className="m-0 text-[34px] font-extrabold leading-tight tracking-[-0.04em] text-balance sm:text-[52px]">{t("h1")}</h1>
        <label className="flex h-[60px] w-full max-w-[640px] items-center gap-2.5 rounded-full bg-white px-[22px] text-ink">
          <Icon name="search" size={20} className="shrink-0 text-muted" />
          <span className="sr-only">{t("searchAria")}</span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(null);
            }}
            placeholder={t("searchPh")}
            className="min-w-0 flex-1 border-none bg-transparent text-base text-ink outline-none placeholder:text-muted"
          />
        </label>
        <div role="radiogroup" aria-label={t("audienceAria")} className="flex max-w-full flex-wrap justify-center gap-2">
          {(["guests", "partners"] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={audience === a}
              onClick={() => {
                setAudience(a);
                setTopic(0);
                setOpen(null);
              }}
              className={cn(
                "min-h-11 rounded-full border-none px-5 py-2 text-[15px] font-extrabold transition-colors",
                audience === a ? "bg-white text-ink" : "bg-ink-2 text-white hover:bg-[#3A3650]",
              )}
            >
              {t(a)}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label={t("topicsAria")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {topics.map((tp, i) => {
          const on = !hits && i === topic;
          return (
            <button
              key={tp.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setTopic(i);
                setOpen(null);
                setQ("");
              }}
              className={cn(
                "flex min-w-0 flex-col gap-1.5 rounded-[24px] border-2 bg-surface p-[22px] text-left text-ink shadow-[0_4px_16px_rgba(20,18,31,0.05)] transition-colors",
                on ? "border-brand" : "border-transparent hover:border-line",
              )}
            >
              <span className="text-[19px] font-extrabold">{k(`${prefix}_${tp.id}_title`)}</span>
              <span className="text-sm leading-normal text-muted">{k(`${prefix}_${tp.id}_desc`)}</span>
            </button>
          );
        })}
      </div>

      <div>
        <div className="mb-2 text-[13px] font-extrabold uppercase tracking-[0.08em] text-live-ink">{t("faqEyebrow")}</div>
        <h2 className="m-0 text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[32px]" aria-live="polite">
          {hits ? t("results") : k(`${prefix}_${current.id}_title`)}
        </h2>
      </div>

      {faqs.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          {faqs.map((f) => {
            const isOpen = open === f.id;
            return (
              <div key={f.id} className="overflow-hidden rounded-panel bg-surface">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${f.id}`}
                  onClick={() => setOpen(isOpen ? null : f.id)}
                  className="flex w-full items-start justify-between gap-4 border-none bg-transparent px-[22px] py-5 text-left text-[17px] font-extrabold text-ink"
                >
                  <span className="min-w-0">{f.q}</span>
                  <span aria-hidden className="shrink-0 text-xl leading-none text-brand-ink">
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                {isOpen ? (
                  <div id={`faq-${f.id}`} className="px-[22px] pb-5 leading-[1.7] text-ink-2">
                    {f.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="m-0 text-muted">{t("noHits")}</p>
      )}

      <nav aria-label={t("legalAria")} className="flex flex-wrap items-center gap-2 rounded-[24px] bg-surface px-5 py-[18px]">
        <span className="mr-1.5 text-[13px] font-extrabold tracking-[0.06em] text-muted">{t("legalEyebrow")}</span>
        {legal.map((l) => (
          <Link key={l.href} href={l.href} className="flex h-10 items-center whitespace-nowrap rounded-full bg-bg px-3.5 text-sm font-bold text-ink-2 no-underline hover:bg-brand-soft hover:text-ink">
            {l.label}
          </Link>
        ))}
      </nav>

      <div id="contact" className="grid scroll-mt-6 gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-2 rounded-card bg-surface p-6 shadow-[0_4px_16px_rgba(20,18,31,0.05)] sm:p-7">
          <h2 className="m-0 text-[26px] font-extrabold">{t("stuck")}</h2>
          <p className="m-0 leading-relaxed text-muted">
            {t("stuckP1")} {t("stuckP2")}
          </p>
          <div className="mt-3 flex flex-col gap-2 font-extrabold">
            <a href={`mailto:${audience === "partners" ? CONTACT.partners : CONTACT.support}`} className="flex items-center gap-2 break-all">
              <Icon name="mail" size={18} className="shrink-0" />
              {audience === "partners" ? CONTACT.partners : CONTACT.support}
            </a>
            <Link href="/legal/safety">{t("safety")}</Link>
          </div>
        </div>
        <ContactForm audience={audience} />
      </div>
    </section>
  );
}
