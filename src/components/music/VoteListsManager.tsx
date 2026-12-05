"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MusicIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { groupSuggestions } from "@/components/music/TrackSourcePicker";
import { VoteListForm } from "@/components/music/VoteListForm";
import {
  createVoteListAction,
  deleteVoteListAction,
  refreshVoteListsAction,
  setVoteListStatusAction,
  updateVoteListAction,
  type VoteListInput,
} from "@/lib/actions/eventMusic";
import { actionErrorMessage } from "@/lib/i18n/apiErrors";
import { translate } from "@/lib/i18n/client";
import type { Locale, TranslationKey } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils/format";
import type { Song, VoteList, VoteListStatus } from "@/types";

/** The spec polls the public vote list every 5 s (§ A.5); the admin view follows. */
const POLL_MS = 5_000;

const STATUS_BADGE: Record<VoteListStatus, { variant: "draft" | "live" | "secondary"; label: TranslationKey }> = {
  draft: { variant: "draft", label: "voteLists.status.draft" },
  open: { variant: "live", label: "voteLists.status.open" },
  closed: { variant: "secondary", label: "voteLists.status.closed" },
};

function VoteListCard({
  locale,
  list,
  busy,
  onOpen,
  onClose,
  onEdit,
  onDelete,
}: {
  locale: Locale;
  list: VoteList;
  busy: boolean;
  onOpen: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const totalVotes = list.tracks.reduce((sum, t) => sum + t.voteCount, 0);
  const maxVotes = Math.max(1, ...list.tracks.map((t) => t.voteCount));
  const badge = STATUS_BADGE[list.status];

  return (
    <div className={`rounded-2xl border p-5 ${list.status === "open" ? "border-emerald-200 bg-emerald-50/40" : "border-gray-200 bg-white"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-lg font-semibold text-gray-900">{list.title || "—"}</h3>
            <Badge variant={badge.variant}>{translate(locale, badge.label)}</Badge>
          </div>
          <p className="mt-1 text-sm text-gray-500">
            {list.tracks.length} {translate(locale, "voteLists.tracksCount")} • {list.votesPerUser}{" "}
            {translate(locale, "voteLists.votesEach")} • {totalVotes} {translate(locale, "voteLists.votesTotal")}
            {list.closesAt && ` • ${translate(locale, "voteLists.closes")} ${formatDateTime(list.closesAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {list.status === "draft" && (
            <Button size="sm" onClick={onOpen} disabled={busy}>
              {translate(locale, "voteLists.open")}
            </Button>
          )}
          {list.status === "open" && (
            <Button size="sm" onClick={onClose} disabled={busy}>
              {translate(locale, "voteLists.close")}
            </Button>
          )}
          {list.status === "closed" && (
            <Button size="sm" variant="outline" onClick={onOpen} disabled={busy}>
              {translate(locale, "voteLists.reopen")}
            </Button>
          )}
          {list.status !== "closed" && (
            <Button size="sm" variant="outline" onClick={onEdit} disabled={busy}>
              {translate(locale, "common.edit")}
            </Button>
          )}
          {list.status === "draft" &&
            (confirmDelete ? (
              <>
                <Button size="sm" variant="outline" className="border-red-300 text-red-700" onClick={onDelete} disabled={busy}>
                  {translate(locale, "common.confirm")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  {translate(locale, "common.cancel")}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="ghost" className="text-red-600" onClick={() => setConfirmDelete(true)} disabled={busy}>
                {translate(locale, "common.delete")}
              </Button>
            ))}
        </div>
      </div>

      {list.tracks.length > 0 && (
        <ol className="mt-4 space-y-2">
          {list.tracks.map((track, index) => (
            <li key={track.trackId} className="flex items-center gap-3">
              <span className="w-5 text-right text-xs font-semibold text-gray-400">{index + 1}</span>
              {track.artworkUrl ? (
                <Image src={track.artworkUrl} alt={track.title} width={32} height={32} className="h-8 w-8 rounded-md object-cover" />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-purple-100 text-purple-600">
                  <MusicIcon className="h-4 w-4" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-gray-900">
                    {track.title} <span className="font-normal text-gray-500">— {track.artistName}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-gray-700">{track.voteCount}</span>
                </div>
                {list.status !== "draft" && (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${(track.voteCount / maxVotes) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Vote lists of one event (routes 176–179), with live counts while one is open. */
export function VoteListsManager({
  locale,
  eventId,
  initialVoteLists,
  initialError,
  songs,
}: {
  locale: Locale;
  eventId: string;
  initialVoteLists: VoteList[];
  initialError: string | null;
  songs: Song[];
}) {
  const [lists, setLists] = useState<VoteList[]>(initialVoteLists);
  const [error, setError] = useState<string | null>(initialError);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<{ kind: "create" } | { kind: "edit"; list: VoteList } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const suggestions = useMemo(() => groupSuggestions(songs), [songs]);
  const hasOpen = lists.some((l) => l.status === "open");

  const refresh = useCallback(async () => {
    const res = await refreshVoteListsAction(eventId);
    if (res.success) {
      setLists(res.voteLists);
    } else {
      setError(actionErrorMessage(locale, res));
    }
  }, [eventId, locale]);

  useEffect(() => {
    if (!hasOpen) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [hasOpen, refresh]);

  const conflictOverrides = { conflict: "voteLists.errorAlreadyOpen", "status:409": "voteLists.errorAlreadyOpen" } as const;

  const changeStatus = (list: VoteList, status: "open" | "closed") => {
    setBusyId(list.id);
    setError(null);
    void setVoteListStatusAction(list.id, status).then(async (res) => {
      if (!res.success) {
        setError(actionErrorMessage(locale, res, conflictOverrides));
      }
      await refresh();
      setBusyId(null);
    });
  };

  const remove = (list: VoteList) => {
    setBusyId(list.id);
    setError(null);
    void deleteVoteListAction(list.id).then((res) => {
      setBusyId(null);
      if (!res.success) {
        setError(
          actionErrorMessage(locale, res, { conflict: "voteLists.errorDeleteDraftOnly", "status:409": "voteLists.errorDeleteDraftOnly", "status:422": "voteLists.errorDeleteDraftOnly" }),
        );
        return;
      }
      setLists((prev) => prev.filter((l) => l.id !== list.id));
    });
  };

  const submitForm = (input: VoteListInput) => {
    if (!formMode) return;
    setSubmitting(true);
    setFormError(null);
    const request =
      formMode.kind === "create"
        ? createVoteListAction(eventId, input)
        : updateVoteListAction(formMode.list.id, input);
    void request.then(async (res) => {
      setSubmitting(false);
      if (!res.success) {
        setFormError(actionErrorMessage(locale, res, conflictOverrides));
        return;
      }
      setFormMode(null);
      await refresh();
    });
  };

  return (
    <section className="rounded-[2rem] border border-gray-200 bg-white p-6 shadow-lg shadow-gray-100">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gray-950 text-white shadow-sm">
            <MusicIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gray-500">
              {translate(locale, "voteLists.eyebrow")}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-gray-950">{translate(locale, "voteLists.title")}</h2>
            <p className="mt-1 text-sm text-gray-500">{translate(locale, "voteLists.description")}</p>
          </div>
        </div>
        {!formMode && (
          <Button onClick={() => { setFormMode({ kind: "create" }); setFormError(null); }}>
            <PlusIcon className="h-4 w-4" />
            {translate(locale, "voteLists.new")}
          </Button>
        )}
      </div>

      {hasOpen && (
        <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
          <Badge variant="live">{translate(locale, "voteLists.liveCounts")}</Badge>
        </p>
      )}
      {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {formMode && (
        <div className="mt-6">
          <VoteListForm
            key={formMode.kind === "edit" ? formMode.list.id : "create"}
            locale={locale}
            suggestions={suggestions}
            existing={formMode.kind === "edit" ? formMode.list : null}
            submitting={submitting}
            error={formError}
            onSubmit={submitForm}
            onCancel={() => setFormMode(null)}
          />
        </div>
      )}

      <div className="mt-6 space-y-4">
        {lists.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-8 text-center text-sm text-gray-500">
            {translate(locale, "voteLists.empty")}
          </p>
        ) : (
          lists.map((list) => (
            <VoteListCard
              key={list.id}
              locale={locale}
              list={list}
              busy={busyId === list.id}
              onOpen={() => changeStatus(list, "open")}
              onClose={() => changeStatus(list, "closed")}
              onEdit={() => { setFormMode({ kind: "edit", list }); setFormError(null); }}
              onDelete={() => remove(list)}
            />
          ))
        )}
      </div>
    </section>
  );
}
