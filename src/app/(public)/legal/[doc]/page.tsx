import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CONTACT } from "@/features/site/config";
import { allLegalDocs, findLegalDoc, LEGAL_CONFIG_KEY } from "@/features/site/legal/docs";
import { LegalBlocks } from "@/features/site/legal/LegalBlocks";
import { PrintButton } from "@/features/site/legal/PrintButton";
import { ReportForm } from "@/features/site/legal/ReportForm";
import type { LegalDoc } from "@/features/site/legal/types";
import { getPlatformConfig } from "@/features/site/platformConfig";
import { formatDate } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/ui";

type Props = { params: Promise<{ doc: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doc } = await params;
  const found = findLegalDoc(doc);
  const [t, locale] = await Promise.all([getT("legal"), getLocale()]);
  if (!found) return { title: t("notFoundTitle"), robots: { index: false } };
  const label = found.doc[locale].label;
  return { title: label, description: t("metaDescription", { doc: label }), alternates: { canonical: `/legal/${found.doc.slug}` } };
}

/** Legal documents (design web-legal). FR is the reference; EN shows a translation note. */
export default async function LegalPage({ params }: Props) {
  const { doc: slug } = await params;
  const found = findLegalDoc(slug);
  if (!found) notFound();
  if (!found.canonical) permanentRedirect(`/legal/${found.doc.slug}`);
  const doc = found.doc;

  const configKey = LEGAL_CONFIG_KEY[doc.slug];
  const [t, locale, config] = await Promise.all([getT("legal"), getLocale(), configKey ? getPlatformConfig() : Promise.resolve(null)]);
  const body = doc[locale];
  const docs = allLegalDocs();
  const arts = body.arts.map((a, i) => ({ ...a, id: `art-${i + 1}` }));
  const v = configKey ? config?.legal?.[configKey] : undefined;
  const mark = (s: string) => <mark className="rounded bg-[#FFF1A8] px-1 py-px text-ink">{s}</mark>;
  const versionLine = v ? (
    <>
      {t("version", { version: v.version })} — {t("effective", { date: formatDate(v.effectiveAt, "full", locale) })}
    </>
  ) : (
    <>
      {t("version", { version: "" })}
      {mark("[[VERSION]]")} — {t("effective", { date: "" })}
      {mark("[[DATE]]")}
    </>
  );

  return (
    <section className="mx-auto flex max-w-[1280px] flex-col gap-6 px-4 pb-20 pt-6 sm:px-8 sm:pt-8">
      <nav aria-label={t("crumbAria")} className="flex min-w-0 flex-wrap gap-2 text-sm text-muted print:hidden">
        <Link href="/" className="text-muted">
          {t("home")}
        </Link>
        <span aria-hidden>/</span>
        <span>{t("legal")}</span>
        <span aria-hidden>/</span>
        <span className="min-w-0 truncate font-bold text-ink">{body.label}</span>
      </nav>

      <div className="flex flex-col items-start gap-7 lg:flex-row">
        {/* Phones: collapsible list */}
        <details className="w-full rounded-[24px] bg-surface p-2 lg:hidden print:hidden">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-tile px-3.5 text-sm font-extrabold text-ink">
            {t("navAria")}
            <span className="text-muted">{body.label}</span>
          </summary>
          <DocList docs={docs} current={doc.slug} locale={locale} />
        </details>

        {/* Desktop: sticky sidebar with the current document's sections */}
        <nav
          aria-label={t("navAria")}
          className="sticky top-6 hidden max-h-[calc(100vh-48px)] w-[300px] shrink-0 flex-col gap-0.5 overflow-y-auto rounded-[24px] bg-surface p-2.5 lg:flex print:hidden"
        >
          <DocList docs={docs} current={doc.slug} locale={locale} toc={arts.map((a) => ({ id: a.id, h: a.h }))} tocLabel={t("tocAria")} />
        </nav>

        <article className="flex w-full min-w-0 flex-1 flex-col gap-[18px] rounded-card bg-surface p-[22px] sm:p-8 lg:p-11 print:p-0">
          {locale === "en" ? (
            <div role="note" className="rounded-tile bg-brand-soft px-4 py-3 text-sm font-bold leading-normal text-brand-deep">
              {t("translationNote")}
            </div>
          ) : null}
          <h1 className="m-0 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-balance sm:text-[38px] lg:text-[44px]">{body.label}</h1>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted">{versionLine}</span>
            <PrintButton label={t("print")} />
          </div>

          <LegalBlocks blocks={body.intro} />
          {arts.map((a) => (
            <section key={a.id} id={a.id} className="flex scroll-mt-6 flex-col gap-2.5 pt-1.5">
              <h2 className="m-0 text-xl font-extrabold leading-snug tracking-[-0.01em]">{a.h}</h2>
              <LegalBlocks blocks={a.blocks} />
            </section>
          ))}

          {doc.slug === "report" ? <ReportForm /> : null}

          <div className="mt-2 rounded-[18px] bg-bg px-[18px] py-4 text-sm leading-relaxed text-muted">{t("questions", { email: CONTACT.support })}</div>
          <details className="print:hidden">
            <summary className="cursor-pointer py-1.5 text-[13px] font-extrabold text-brand-ink underline">{t("history")}</summary>
            <div className="mt-2 rounded-[14px] border border-line-soft px-4 py-3 text-[13px] text-muted">
              {versionLine} · {t("firstVersion")}
            </div>
          </details>
        </article>
      </div>
    </section>
  );
}

function DocList({ docs, current, locale, toc, tocLabel }: { docs: LegalDoc[]; current: string; locale: "fr" | "en"; toc?: { id: string; h: string }[]; tocLabel?: string }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
      {docs.map((d, i) => {
        const on = d.slug === current;
        return (
          <li key={d.slug}>
            <Link
              href={`/legal/${d.slug}`}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-start gap-1.5 rounded-[14px] px-3.5 py-[11px] text-sm font-extrabold leading-[1.35] no-underline",
                on ? "bg-brand-soft text-brand-ink hover:text-brand-ink" : "text-ink-2 hover:bg-bg hover:text-ink",
              )}
            >
              <span className="min-w-[22px] font-bold text-subtle">{i + 1}</span>
              <span className="min-w-0">{d[locale].label}</span>
            </Link>
            {on && toc && toc.length > 0 ? (
              <ul aria-label={tocLabel} className="m-0 flex list-none flex-col gap-px py-1 pb-2.5 pl-10 pr-0">
                {toc.map((c) => (
                  <li key={c.id}>
                    <a href={`#${c.id}`} className="block rounded-[10px] px-2.5 py-1.5 text-[13px] font-semibold leading-[1.35] text-muted no-underline hover:bg-bg hover:text-ink">
                      {c.h}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
