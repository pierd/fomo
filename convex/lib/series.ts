// Too many items for one tournament: play them in heats, then a final. Shared
// by the backend and the frontend (offline too). Pure: no Convex APIs.
//
// A tournament only settles its top K. An item in the overall top K has fewer
// than K items above it, so fewer than K in its own heat too: it is in its
// heat's top K. The final, made of every heat's top K plus whatever hasn't
// played yet, therefore crowns the same top K as one huge tournament would.
import { hashString, MAX_PARTICIPANTS } from "./ranking";

export type SeriesHeat<Id extends string = string> = {
  participantIds: Id[];
  status: "active" | "completed";
  standings?: { itemId: Id; rank: number }[];
};

// How many heats this many items take, and how big each one is.
export function heatPlan(count: number) {
  const heats = Math.max(1, Math.ceil(count / MAX_PARTICIPANTS));
  return { heats, size: Math.ceil(count / heats) };
}

// Shuffled, but the same on the device and the server: heats mix old and new
// items, and each next heat takes the next ones in the same order.
export function heatOrder<Id extends string>(ids: Id[], seriesId: string): Id[] {
  const key = new Map(ids.map((id) => [id, hashString(seriesId + id)]));
  return [...ids].sort((a, b) => key.get(a)! - key.get(b)! || (a < b ? -1 : a > b ? 1 : 0));
}

// Who plays the next heat, out of the items that haven't played yet.
export function nextHeat<Id extends string>(unplayed: Id[], seriesId: string): Id[] {
  return heatOrder(unplayed, seriesId).slice(0, heatPlan(unplayed.length).size);
}

export type SeriesNext<Id extends string = string> =
  // Start the final with these.
  | { kind: "final"; participantIds: Id[] }
  // Start another heat with these.
  | { kind: "heat"; participantIds: Id[]; unplayed: number }
  // Nothing to start until the heats in progress are finished.
  | { kind: "wait"; unplayed: number }
  // There's a final already, or nothing left worth playing.
  | { kind: "none" };

// `eligible`: the items that would take part if the series started now
// (unfinished, with its tags). Items that stopped being eligible (done,
// discarded, deleted) don't go further; items added since play in a later heat.
export function seriesNext<Id extends string>(
  heats: SeriesHeat<Id>[],
  hasFinal: boolean,
  eligible: Id[],
  seriesId: string,
): SeriesNext<Id> {
  if (hasFinal) return { kind: "none" };
  const played = new Set(heats.flatMap((h) => h.participantIds));
  const unplayed = eligible.filter((id) => !played.has(id));
  const finished = heats.every((h) => h.status === "completed");
  if (finished) {
    const still = new Set(eligible);
    const finalists = [...new Set(heats.flatMap((h) => (h.standings ?? []).map((s) => s.itemId)))].filter((id) =>
      still.has(id),
    );
    const all = [...finalists, ...unplayed];
    // A few items added since join the final; more than that make a heat, so
    // the final stays between heat winners, as planned.
    const few = unplayed.length < 2 || unplayed.length <= finalists.length;
    if (all.length <= MAX_PARTICIPANTS && few) {
      return all.length >= 2 ? { kind: "final", participantIds: all } : { kind: "none" };
    }
  }
  if (unplayed.length >= 2) {
    return { kind: "heat", participantIds: nextHeat(unplayed, seriesId), unplayed: unplayed.length };
  }
  return { kind: "wait", unplayed: unplayed.length };
}
