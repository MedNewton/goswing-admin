"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useT } from "@/i18n/client";
import { Card } from "@/ui/Card";
import { SearchInput } from "@/ui/Field";
import { POPULAR, type HelpTopic } from "./content";
import { TopicIcon } from "./icons";

function fold(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Help center home: dark hero with search, popular chips, topic grid, live search results. */
export function HelpCenter({ topics }: { topics: HelpTopic[] }) {
  const t = useT("wsHelp");
  const [q, setQ] = useState("");
  const query = fold(q.trim());

  const results = useMemo(() => {
    if (query.length < 2) return [];
    const words = query.split(/\s+/);
    return topics.flatMap((topic, ti) =>
      topic.qa
        .map((x, i) => ({ topic, ti, i, q: t(x.q), a: t(x.a) }))
        .filter((x) => {
          const hay = fold(`${x.q} ${x.a} ${t(topic.title)}`);
          return words.every((w) => hay.includes(w));
        }),
    );
  }, [query, topics, t]);

  const indexOf = (id: string) => topics.findIndex((x) => x.id === id);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-4 rounded-card bg-ink px-5 py-8 text-white sm:px-10 sm:py-10">
        <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-white/60">{t("eyebrow")}</span>
        <h1 className="m-0 text-[28px] font-extrabold leading-tight tracking-[-0.02em] sm:text-4xl">{t("title")}</h1>
        <p className="m-0 max-w-[560px] text-[15px] text-white/70">{t("sub")}</p>
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchLabel")}
          className="mt-1 h-[52px] w-full max-w-[640px] bg-surface"
        />
        <nav aria-label={t("popularLabel")} className="flex flex-wrap gap-2">
          {POPULAR.map((p) =>
            indexOf(p.topic) >= 0 ? (
              <Link key={p.label} href={`/workspace/help/${p.topic}`} className="inline-flex h-9 items-center rounded-full bg-white/10 px-3.5 text-[13px] font-bold text-white no-underline hover:bg-white/20 hover:text-white">
                {t(p.label)}
              </Link>
            ) : null,
          )}
        </nav>
      </section>

      {query.length >= 2 ? (
        <Card aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-lg font-extrabold text-ink">{t("results", { count: results.length, q: q.trim() })}</h2>
            <button type="button" onClick={() => setQ("")} className="text-sm font-extrabold text-brand hover:underline">
              {t("clearSearch")}
            </button>
          </div>
          {results.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t("noResults", { q: q.trim() })}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {results.map((r) => (
                <li key={`${r.topic.id}-${r.i}`} className="border-t border-line-soft first:border-t-0">
                  <Link href={`/workspace/help/${r.topic.id}#q-${r.i}`} className="flex items-start gap-3 py-3.5 text-ink no-underline hover:text-brand-ink">
                    <TopicIcon id={r.topic.id} index={r.ti} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-xs font-extrabold uppercase tracking-[0.06em] text-muted">{t(r.topic.title)}</span>
                      <span className="text-[15px] font-extrabold">{r.q}</span>
                      <span className="line-clamp-2 text-sm text-muted">{r.a}</span>
                    </span>
                    <ChevronRight size={18} className="mt-3 shrink-0 text-subtle" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <section aria-label={t("topicsLabel")}>
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {topics.map((topic, i) => (
            <li key={topic.id} className="min-w-0">
              <Link href={`/workspace/help/${topic.id}`} className="flex h-full items-start gap-3.5 rounded-card border-[1.5px] border-transparent bg-surface p-5 text-ink no-underline transition-colors hover:border-brand/30 hover:text-ink">
                <TopicIcon id={topic.id} index={i} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-[15px] font-extrabold">{t(topic.title)}</span>
                  <span className="text-sm text-muted">{t(topic.sub)}</span>
                  <span className="mt-1 text-xs font-extrabold text-brand-ink">{t("articles", { count: topic.qa.length })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
