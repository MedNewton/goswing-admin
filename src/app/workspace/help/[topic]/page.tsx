import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown } from "lucide-react";
import { requireWorkspace } from "@/workspace/guards";
import { getT } from "@/i18n/server";
import { Card } from "@/ui/Card";
import { Page, PageHeader } from "@/ui/Page";
import { HELP_TOPICS, topicsFor } from "@/features/help/content";
import { Helpful } from "@/features/help/Helpful";
import { TopicIcon } from "@/features/help/icons";
import { SupportBlock } from "@/features/help/SupportBlock";

type Props = { params: Promise<{ topic: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { topic } = await params;
  const found = HELP_TOPICS.find((x) => x.id === topic);
  const t = await getT("wsHelp");
  return { title: found ? t(found.title) : t("title") };
}

export default async function WorkspacePage({ params }: Props) {
  const ws = await requireWorkspace();
  const { topic } = await params;
  const t = await getT("wsHelp");
  const topics = topicsFor(ws.partner.partnerType);
  const index = topics.findIndex((x) => x.id === topic);
  const current = topics[index];
  if (!current) notFound();
  const related = [1, 2, 3]
    .map((n) => topics[(index + n) % topics.length])
    .filter((x): x is NonNullable<typeof x> => x !== undefined && x.id !== current.id);

  return (
    <Page width="narrow">
      <PageHeader
        crumbs={[{ label: t("allTopics"), href: "/workspace/help" }, { label: t(current.title) }]}
        title={
          <span className="flex items-center gap-3.5">
            <TopicIcon id={current.id} index={index} size="lg" />
            <span className="min-w-0">{t(current.title)}</span>
          </span>
        }
        sub={t(current.sub)}
      />

      <Card padding="none" className="gap-0 overflow-hidden">
        {current.qa.map((x, i) => (
          <details key={`${x.q}-${x.a}`} id={`q-${i}`} open={i === 0} className="group scroll-mt-24 border-t border-line-soft first:border-t-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-[15px] font-extrabold text-ink hover:bg-surface-2 sm:px-6 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">{t(x.q)}</span>
              <ChevronDown size={18} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="flex flex-col gap-3 px-5 pb-5 sm:px-6">
              <p className="m-0 text-[15px] leading-relaxed text-ink-2">{t(x.a)}</p>
              {x.href && x.link ? (
                <Link href={x.href} className="inline-flex items-center gap-1.5 self-start text-sm font-extrabold text-brand no-underline hover:underline">
                  {t(x.link)}
                  <ArrowRight size={15} aria-hidden />
                </Link>
              ) : null}
            </div>
          </details>
        ))}
      </Card>

      <Card padding="sm" className="px-5 sm:px-6">
        <Helpful />
      </Card>

      {related.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="m-0 text-lg font-extrabold tracking-[-0.01em] text-ink">{t("relatedTopics")}</h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
            {related.map((r) => (
              <li key={r.id} className="min-w-0">
                <Link href={`/workspace/help/${r.id}`} className="flex h-full items-center gap-3 rounded-card bg-surface p-4 text-sm font-extrabold text-ink no-underline hover:text-brand-ink">
                  <TopicIcon id={r.id} index={topics.indexOf(r)} />
                  <span className="min-w-0">{t(r.title)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link href="/workspace/help" className="self-start text-sm font-extrabold text-brand no-underline hover:underline">
        ← {t("allTopics")}
      </Link>

      <SupportBlock email={ws.user.email} />
    </Page>
  );
}
