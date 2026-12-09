import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Clock, Ellipsis, ExternalLink, ListOrdered, Loader2, Pencil, RotateCcw, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../../convex/_generated/api";
import { useOnlineMutation, useOffline } from "../lib/offline/context";
import type { Item } from "../lib/types";
import { formatDate, formatMinutes } from "../lib/format";
import { Cover } from "./Cover";

export function ItemCard({
  item,
  tagNames,
  onEdit,
  onTagClick,
  selectedTags,
  rank,
  canPlace,
  unranked,
}: {
  item: Item;
  tagNames: string[];
  onEdit: () => void;
  onTagClick: (tag: string) => void;
  selectedTags: string[];
  // Its place in the ranking, when worth showing.
  rank?: number;
  canPlace: boolean;
  // Never compared with anything, in a list sorted by ranking.
  unranked: boolean;
}) {
  const { t } = useTranslation();
  const { offline } = useOffline();
  const setStatus = useOnlineMutation(api.items.setStatus);
  const moveTo = (status: Item["status"]) => () => void setStatus({ itemId: item._id, status });
  const actions: Action[] = [
    ...(item.status === "active"
      ? [
          { label: t("item.markDone"), icon: <Check size={16} />, onClick: moveTo("done"), disabled: offline },
          { label: t("item.discard"), icon: <X size={16} />, onClick: moveTo("discarded"), disabled: offline },
        ]
      : [{ label: t("item.backToList"), icon: <RotateCcw size={16} />, onClick: moveTo("active"), disabled: offline }]),
    ...(canPlace ? [{ label: t("rank.place"), icon: <ListOrdered size={16} />, href: `#/rank/${item._id}` }] : []),
    { label: t("item.edit"), icon: <Pencil size={16} />, onClick: onEdit },
  ];
  return (
    <li className="group card flex gap-3 p-3">
      <button onClick={onEdit} className="shrink-0" aria-label={t("item.editNamed", { title: item.title })}>
        <Cover item={item} tags={tagNames} className="h-20 w-14" />
      </button>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div className="flex items-start gap-2">
          <button onClick={onEdit} className="min-w-0 flex-1 text-left">
            <h3 className="leading-snug font-semibold">
              {rank !== undefined && (
                <span
                  className={`mr-1.5 inline-block rounded-full px-1.5 text-xs leading-5 font-bold ${
                    rank === 1 ? "bg-amber-400 text-amber-950" : "bg-sunken"
                  }`}
                >
                  #{rank}
                </span>
              )}
              {item.title}
              {item.year && <span className="ml-1 font-normal text-muted">({item.year})</span>}
            </h3>
            {item.creator && <p className="text-sm text-muted">{t("item.by", { creator: item.creator })}</p>}
          </button>
          {/* Wide screens: icons on hover. Phones: one button and a menu. */}
          <div className="hidden shrink-0 gap-0.5 transition-opacity sm:flex sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
            {actions.map((a) =>
              a.href ? (
                <a key={a.label} className="btn btn-ghost p-1.5" href={a.href} title={a.label} aria-label={a.label}>
                  {a.icon}
                </a>
              ) : (
                <button
                  key={a.label}
                  className="btn btn-ghost p-1.5"
                  title={a.label}
                  aria-label={a.label}
                  disabled={a.disabled}
                  onClick={a.onClick}
                >
                  {a.icon}
                </button>
              ),
            )}
          </div>
          <ActionMenu actions={actions} label={t("item.actions")} />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {item.aiStatus === "pending" && (
            <span className="inline-flex items-center gap-1 text-accent">
              <Loader2 size={12} className="animate-spin" /> {t("item.cleaningUp")}
            </span>
          )}
          {item.durationMinutes !== undefined && item.durationMode !== "na" && (
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> {formatMinutes(item.durationMinutes)}
              {item.pages ? ` · ${t("item.pagesShort", { count: item.pages })}` : ""}
            </span>
          )}
          {tagNames.map((t) => (
            <button
              key={t}
              className={`chip ${selectedTags.includes(t) ? "border-accent bg-accent-soft" : "hover:border-accent"}`}
              onClick={() => onTagClick(t)}
            >
              {t}
            </button>
          ))}
          {unranked && (
            <a href={`#/rank/${item._id}`} className="underline decoration-dotted hover:text-ink" title={t("rank.place")}>
              {t("rank.notRanked")}
            </a>
          )}
          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-ink"
            >
              <ExternalLink size={12} /> {item.source ?? t("item.link")}
            </a>
          )}
          {item.status !== "active" && item.finishedAt && (
            <span>
              {item.status === "done"
                ? t("item.doneOn", { date: formatDate(item.finishedAt) })
                : t("item.discardedOn", { date: formatDate(item.finishedAt) })}
            </span>
          )}
        </div>
        {item.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.description}</p>}
      </div>
    </li>
  );
}

type Action = { label: string; icon: ReactNode; onClick?: () => void; href?: string; disabled?: boolean };

// The card's actions behind one button, for narrow screens.
function ActionMenu({ actions, label }: { actions: Action[]; label: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative shrink-0 sm:hidden">
      <button
        className="btn btn-ghost -mt-1 -mr-1.5 p-1.5 text-muted"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Ellipsis size={18} />
      </button>
      {open && (
        <div role="menu" className="card absolute top-full right-0 z-20 mt-1 min-w-48 p-1 shadow-lg">
          {actions.map((a) => {
            const cls =
              "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-sunken disabled:opacity-50";
            return a.href ? (
              <a key={a.label} role="menuitem" className={cls} href={a.href} onClick={() => setOpen(false)}>
                {a.icon} {a.label}
              </a>
            ) : (
              <button
                key={a.label}
                role="menuitem"
                className={cls}
                disabled={a.disabled}
                onClick={() => {
                  setOpen(false);
                  a.onClick?.();
                }}
              >
                {a.icon} {a.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
