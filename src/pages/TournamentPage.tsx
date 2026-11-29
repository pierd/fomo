import { useMemo, useState } from "react";
import { ArrowLeft, Check, Layers, Swords, Trash2, Trophy, Undo2 } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { buildBracket, buildRanking, hashString, type Bracket, type Result } from "../../convex/lib/ranking";
import { seriesNext } from "../../convex/lib/series";
import { useTranslation } from "react-i18next";
import { errorMessage, formatDate, tournamentName } from "../lib/format";
import type { Item } from "../lib/types";
import { cacheKey, useCachedQuery, useOffline, useOnlineMutation, useOutbox } from "../lib/offline/context";
import { isLocalId, newId, newLocalId, type CreateOp } from "../lib/offline/outbox";
import {
  localTournament,
  participants,
  playTournament,
  previewLocal,
  seriesWithLocal,
  type SeriesData,
  type TournamentData,
} from "../lib/offline/overlay";
import { navigate } from "../lib/router";
import { Cover } from "../components/Cover";
import { Duel } from "../components/Duel";

type Data = NonNullable<FunctionReturnType<typeof api.tournaments.get>>;
type TItem = Data["items"][number];
type ItemId = Id<"items">;

export function TournamentPage({ tournamentId, items }: { tournamentId: string; items: Item[] }) {
  const { t } = useTranslation();
  const { offline } = useOffline();
  const { ops, aliases } = useOutbox();
  // Made on this device: first known by an id of its own.
  const id = aliases[tournamentId] ?? tournamentId;
  const create = ops.find((op): op is CreateOp => op.kind === "create" && op.clientId === id);
  const saved = useCachedQuery(
    api.tournaments.get,
    isLocalId(id) ? "skip" : { tournamentId: id as Id<"tournaments"> },
  );
  const base = useMemo(() => (create ? localTournament(create, items) : saved), [create, items, saved]);
  const data = useMemo(() => base && playTournament(base, ops, id), [base, ops, id]);
  if (data) return <TournamentView data={data} unsynced={create !== undefined} items={items} />;
  return (
    <p className="text-muted">
      {isLocalId(id) ? t("errors.notFound") : offline ? t("offline.notSaved") : t("common.loading")}
    </p>
  );
}

function TournamentView({ data, unsynced, items: all }: { data: Data; unsynced: boolean; items: Item[] }) {
  const { t } = useTranslation();
  const { tournament, items, comparisons } = data;
  const { outbox, offline } = useOffline();
  const remove = useOnlineMutation(api.tournaments.remove);
  const setStatus = useOnlineMutation(api.items.setStatus);
  const [error, setError] = useState<string | null>(null);
  const [discarded, setDiscarded] = useState<TItem | null>(null);

  const byId = useMemo(() => new Map(items.map((i) => [i._id, i])), [items]);
  const ranking = useMemo(
    () => buildRanking<ItemId>(items.map((i) => i._id), comparisons),
    [items, comparisons],
  );
  const asked = comparisons.filter((c) => !c.imported).length;
  const pair = useMemo(
    () => ranking.nextPair(hashString(tournament._id) + comparisons.length),
    [ranking, tournament._id, comparisons.length],
  );
  const progress = ranking.progress();

  // Answers take effect at once and are synced in the background.
  const answer = (result: Result) => {
    if (!pair) return;
    outbox.add({
      kind: "answer",
      clientId: newId(),
      tournament: tournament._id,
      a: pair[0],
      b: pair[1],
      result,
      at: Date.now(),
    });
  };
  // Not interested any more: it leaves every tournament still being played.
  const discard = (item: TItem) => {
    setError(null);
    setStatus({ itemId: item._id, status: "discarded" })
      .then(() => setDiscarded(item))
      .catch((e) => setError(errorMessage(e)));
  };
  const restore = (item: TItem) => {
    setDiscarded(null);
    setStatus({ itemId: item._id, status: "active" }).catch((e) => setError(errorMessage(e)));
  };
  const series = tournament.seriesId ? <SeriesPanel data={data} items={all} /> : null;

  const last = comparisons.at(-1);
  const canUndo = last !== undefined && !last.imported;
  const doUndo = () => {
    if (!canUndo) return;
    outbox.add({
      kind: "undo",
      clientId: newId(),
      tournament: tournament._id,
      target: last.clientId ?? last._id,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <a href="#/tournaments" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft size={14} /> {t("nav.tournaments")}
        </a>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-2xl font-bold">{tournamentName(tournament)}</h1>
          <span className="text-sm text-muted">
            {t("count.item", { count: items.length })} · {t("count.answer", { count: asked })}
            {tournament.importedCount > 0 && <> · {t("count.importedResult", { count: tournament.importedCount })}</>}
            {tournament.conflictCount > 0 && <> · {t("tournaments.skippedConflicts", { count: tournament.conflictCount })}</>}
          </span>
        </div>
      </div>

      {tournament.status === "active" && pair ? (
        <div className="space-y-4">
          <div>
            <div className="mb-1 flex justify-between text-xs text-muted">
              <span>
                {t("play.ruledOut", { ruledOut: progress.ruledOut, total: progress.total })}
              </span>
              <span>{t("play.questionsLeft", { count: progress.left })}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-sunken">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{
                  width: `${Math.max(3, (asked / Math.max(1, asked + progress.left)) * 100)}%`,
                }}
              />
            </div>
          </div>
          <Duel
            a={byId.get(pair[0])!}
            b={byId.get(pair[1])!}
            onAnswer={answer}
            onUndo={canUndo ? doUndo : undefined}
            onDiscard={offline ? undefined : (side) => discard(byId.get(pair[side === "a" ? 0 : 1])!)}
          />
          {discarded && (
            <p className="text-center text-sm text-muted">
              {t("play.discarded", { title: discarded.title })}{" "}
              <button className="font-medium text-accent hover:underline" onClick={() => restore(discarded)}>
                {t("play.undo")}
              </button>
            </p>
          )}
          {series}
        </div>
      ) : (
        <>
          {series}
          <Results data={data} byId={byId} ranking={ranking} onUndo={canUndo ? doUndo : undefined} />
        </>
      )}

      <div className="border-t border-line pt-4">
        <button
          className="btn btn-ghost text-sm text-red-600"
          disabled={offline || unsynced}
          onClick={() => {
            if (confirm(t("tournaments.confirmDelete", { name: tournament.name }))) {
              remove({ tournamentId: tournament._id })
                .then(() => navigate("/tournaments"))
                .catch((e) => setError(errorMessage(e)));
            }
          }}
        >
          <Trash2 size={14} /> {t("tournaments.delete")}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}

// Where this heat or final stands in its series, and what to start next.
function SeriesPanel({ data, items }: { data: Data; items: Item[] }) {
  const saved = useCachedQuery(api.tournaments.series, { seriesId: data.tournament.seriesId! });
  return saved === undefined ? null : <SeriesSteps data={data} items={items} saved={saved} />;
}

function SeriesSteps({ data, items, saved }: { data: Data; items: Item[]; saved: SeriesData }) {
  const { t } = useTranslation();
  const { tournament } = data;
  const seriesId = tournament.seriesId!;
  const { cache, outbox } = useOffline();
  const { ops } = useOutbox();

  // Each tournament as it stands on this device, when it knows it.
  const play = (id: string): TournamentData | undefined => {
    if (id === tournament._id) return data;
    const made = ops.find((op): op is CreateOp => op.kind === "create" && op.clientId === id);
    const base = made
      ? localTournament(made, items)
      : (cache.get(cacheKey(api.tournaments.get, { tournamentId: id as Id<"tournaments"> })) as TournamentData | undefined);
    return base && playTournament(base, ops, id);
  };
  const series = seriesWithLocal(saved, seriesId, ops, play);
  const heats = series.filter((s) => !s.final).sort((a, b) => (a.heat ?? 0) - (b.heat ?? 0));
  const final = series.find((s) => s.final);
  const next = seriesNext(heats, final !== undefined, participants(items, tournament.tagIds), seriesId);
  const unfinished = heats.filter((h) => h.status !== "completed").length;

  const start = () => {
    if (next.kind !== "heat" && next.kind !== "final") return;
    // Earlier results carry over: the final knows every heat's order.
    const first = heats[0]?.importedFrom ?? [];
    const importFrom = next.kind === "final" ? [...first, ...heats.map((h) => h._id)] : first;
    const sources = importFrom.flatMap((id) => play(id) ?? []);
    const { accepted, conflicts } = previewLocal(next.participantIds, sources);
    const clientId = newLocalId();
    outbox.add({
      kind: "create",
      clientId,
      name: tournament.name,
      tagIds: tournament.tagIds,
      importFrom,
      participantIds: next.participantIds,
      seriesId,
      heat: next.kind === "heat" ? Math.max(0, ...heats.map((h) => h.heat ?? 0)) + 1 : undefined,
      final: next.kind === "final" || undefined,
      // Only runs on a click; the rule can't tell here.
      // eslint-disable-next-line react-hooks/purity
      at: Date.now(),
      imported: accepted,
      conflicts,
    });
    navigate(`/tournaments/${clientId}`);
  };

  return (
    <div className="card space-y-3 p-4">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm">
        <Layers size={15} className="mr-1 text-muted" />
        {[...heats, ...(final ? [final] : [])].map((s) => {
          const here = s._id === tournament._id || (s.clientId !== undefined && s.clientId === tournament.clientId);
          return (
            <li key={s._id}>
              <a
                href={`#/tournaments/${s._id}`}
                className={`chip ${here ? "border-accent bg-accent-soft font-medium" : "hover:border-accent"}`}
              >
                {s.status === "completed" && <Check size={12} className="text-accent" />}
                {s.final ? t("series.final") : t("series.heat", { n: s.heat })}
              </a>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">
        {tournament.final ? t("series.aboutFinal") : t("series.aboutHeat")}
      </p>
      {next.kind === "heat" && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">{t("series.unplayed", { count: next.unplayed })}</span>
          <button className="btn btn-primary px-4" onClick={() => start()}>
            <Swords size={16} /> {t("series.startHeat", { n: Math.max(0, ...heats.map((h) => h.heat ?? 0)) + 1 })}
          </button>
          {unfinished > 0 && <span className="text-xs text-muted">{t("series.finishHeats", { count: unfinished })}</span>}
        </div>
      )}
      {next.kind === "final" && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm">{t("series.finalReady", { count: next.participantIds.length })}</span>
          <button className="btn btn-primary px-4" onClick={() => start()}>
            <Trophy size={16} /> {t("series.startFinal")}
          </button>
        </div>
      )}
      {next.kind === "wait" && <p className="text-sm">{t("series.finishHeats", { count: unfinished })}</p>}
    </div>
  );
}

function Results({
  data,
  byId,
  ranking,
  onUndo,
}: {
  data: Data;
  byId: Map<ItemId, TItem>;
  ranking: ReturnType<typeof buildRanking<ItemId>>;
  onUndo?: () => void;
}) {
  const { t } = useTranslation();
  const standings = ranking.standings();
  const winner = standings[0]?.itemId;
  const bracket = winner ? buildBracket<ItemId>(data.comparisons, winner) : null;
  return (
    <div className="space-y-8">
      <div>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">{t("results.title")}</h2>
          {data.tournament.completedAt && (
            <span className="text-xs text-muted">{t("results.finishedOn", { date: formatDate(data.tournament.completedAt) })}</span>
          )}
        </div>
        <ol className="grid gap-2 sm:grid-cols-2">
          {standings.map((s, i) => {
            const item = byId.get(s.itemId);
            if (!item) return null;
            return (
              <li
                key={s.itemId}
                className={`card flex items-center gap-3 p-3 ${i === 0 ? "border-accent sm:col-span-2" : ""}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    s.rank === 1 ? "bg-amber-400 text-amber-950" : "bg-sunken"
                  }`}
                >
                  {s.rank === 1 ? <Trophy size={16} /> : s.rank}
                </span>
                <Cover item={item} className={i === 0 ? "h-24 w-16" : "h-14 w-10"} />
                <div className="min-w-0">
                  <div className={`font-semibold ${i === 0 ? "text-lg" : ""}`}>{item.title}</div>
                  {item.creator && <div className="text-sm text-muted">{item.creator}</div>}
                  {item.status !== "active" && <div className="text-xs text-muted">{t(`results.already.${item.status}`)}</div>}
                </div>
              </li>
            );
          })}
        </ol>
        {onUndo && (
          <button className="btn btn-ghost mt-2 text-xs" onClick={onUndo}>
            <Undo2 size={14} /> {t("results.undoLast")}
          </button>
        )}
      </div>

      {bracket && bracket.kind === "match" && (
        <div>
          <h2 className="mb-3 text-lg font-semibold">{t("results.bracket")}</h2>
          <div className="card overflow-x-auto p-4">
            <BracketView node={bracket} byId={byId} />
          </div>
        </div>
      )}
    </div>
  );
}

function BracketEntry({ item, winner }: { item: TItem | undefined; winner: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      className={`w-40 truncate rounded-md border px-2 py-1 text-xs ${
        winner ? "border-accent bg-accent-soft font-semibold" : "border-line bg-surface text-muted"
      }`}
      title={item?.title}
    >
      {item?.title ?? t("common.deleted")}
    </div>
  );
}

// Earlier rounds on the left, the final on the right.
function BracketView({ node, byId }: { node: Bracket<ItemId>; byId: Map<ItemId, TItem> }) {
  if (node.kind === "leaf") return <BracketEntry item={byId.get(node.itemId)} winner={false} />;
  return (
    <div className="flex items-center">
      <div className="flex flex-col">
        {[node.left, node.right].map((child, i) => (
          <div
            key={i}
            className={`relative py-1 pr-4 before:absolute before:top-1/2 before:right-0 before:w-4 before:border-t before:border-line after:absolute after:right-0 after:h-1/2 after:border-r after:border-line ${
              i === 0 ? "after:top-1/2" : "after:top-0"
            }`}
          >
            <BracketView node={child} byId={byId} />
          </div>
        ))}
      </div>
      <div className="w-4 border-t border-line" />
      <BracketEntry item={byId.get(node.itemId)} winner />
    </div>
  );
}
