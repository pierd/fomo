import { describe, expect, it } from "vitest";
import { MAX_PARTICIPANTS, Ranking, TOP_K } from "./ranking";
import { heatPlan, nextHeat, seriesNext, type SeriesHeat } from "./series";

const idsOf = (n: number, from = 0) => Array.from({ length: n }, (_, i) => `i${from + i}`);

// Plays a tournament to the end; lower number = better, `ties` pairs them up.
function play(ids: string[], seed: number, ties = false) {
  const score = (id: string) => (ties ? Math.floor(Number(id.slice(1)) / 2) : Number(id.slice(1)));
  const r = new Ranking(ids);
  for (let k = 0; ; k++) {
    const pair = r.nextPair(seed + k);
    if (!pair) break;
    const [a, b] = pair;
    r.add({ a, b, result: score(a) === score(b) ? "draw" : score(a) < score(b) ? "a" : "b" });
  }
  return r;
}

describe("series", () => {
  it("splits evenly into heats no bigger than a tournament", () => {
    expect(heatPlan(300)).toEqual({ heats: 1, size: 300 });
    expect(heatPlan(301)).toEqual({ heats: 2, size: 151 });
    expect(heatPlan(1840)).toEqual({ heats: 7, size: 263 });
    for (const n of [301, 599, 600, 601, 1234, 5000]) {
      const { heats, size } = heatPlan(n);
      expect(size).toBeLessThanOrEqual(MAX_PARTICIPANTS);
      expect(heats * size).toBeGreaterThanOrEqual(n);
    }
  });

  it("deals every item into exactly one heat, the same way each time", () => {
    const all = idsOf(1000);
    expect(nextHeat(all, "s1")).toEqual(nextHeat([...all].reverse(), "s1"));
    expect(nextHeat(all, "s1")).not.toEqual(nextHeat(all, "s2"));
    const heats: SeriesHeat[] = [];
    for (;;) {
      const next = seriesNext(heats, false, all, "s1");
      if (next.kind !== "heat") break;
      heats.push({ participantIds: next.participantIds, status: "active" });
    }
    expect(heats.map((h) => h.participantIds.length)).toEqual([250, 250, 250, 250]);
    expect(new Set(heats.flatMap((h) => h.participantIds)).size).toBe(1000);
  });

  it("crowns the true top 4, as one huge tournament would", () => {
    for (const [n, ties] of [
      [620, false],
      [610, true],
    ] as const) {
      // Heats are dealt in a shuffled order, not the true one.
      const all = idsOf(n);
      const heats: SeriesHeat[] = [];
      for (let guard = 0; guard < 50; guard++) {
        const next = seriesNext(heats, false, all, `s${n}`);
        if (next.kind === "final") {
          const final = play(next.participantIds, 3, ties);
          // The true top 4: lowest numbers first; tied items share a rank, in any order.
          const sorted = final.standings().sort((x, y) => x.rank - y.rank || (x.itemId < y.itemId ? -1 : 1));
          expect(sorted).toEqual(
            ties
              ? [{ itemId: "i0", rank: 1 }, { itemId: "i1", rank: 1 }, { itemId: "i2", rank: 3 }, { itemId: "i3", rank: 3 }]
              : [{ itemId: "i0", rank: 1 }, { itemId: "i1", rank: 2 }, { itemId: "i2", rank: 3 }, { itemId: "i3", rank: 4 }],
          );
          break;
        }
        expect(next.kind).toBe("heat");
        if (next.kind !== "heat") return;
        const r = play(next.participantIds, guard, ties);
        heats.push({ participantIds: next.participantIds, status: "completed", standings: r.standings() });
      }
      expect(heats.length).toBe(heatPlan(n).heats);
    }
  });

  it("waits for heats in progress, and takes in items added since", () => {
    const all = idsOf(400);
    const first = seriesNext([], false, all, "s");
    if (first.kind !== "heat") throw new Error("expected a heat");
    const heat1: SeriesHeat = { participantIds: first.participantIds, status: "active" };
    const second = seriesNext([heat1], false, all, "s");
    if (second.kind !== "heat") throw new Error("expected a heat");
    const heat2: SeriesHeat = { participantIds: second.participantIds, status: "active" };
    expect(seriesNext([heat1, heat2], false, all, "s")).toEqual({ kind: "wait", unplayed: 0 });

    const top = (h: SeriesHeat) => h.participantIds.slice(0, TOP_K).map((itemId, i) => ({ itemId, rank: i + 1 }));
    const done = [heat1, heat2].map((h) => ({ ...h, status: "completed" as const, standings: top(h) }));
    // Two added since, and one finalist done meanwhile: it doesn't go on.
    const gone = done[0].standings[0].itemId;
    const now = [...all.filter((id) => id !== gone), "new1", "new2"];
    const final = seriesNext(done, false, now, "s");
    expect(final.kind).toBe("final");
    if (final.kind !== "final") return;
    expect(final.participantIds).toHaveLength(2 * TOP_K - 1 + 2);
    expect(final.participantIds).toContain("new1");
    expect(final.participantIds).not.toContain(gone);
    expect(seriesNext(done, true, now, "s")).toEqual({ kind: "none" });
  });

  it("plays another heat when the leftovers don't fit in the final", () => {
    const all = idsOf(301);
    const first = seriesNext([], false, all, "s");
    if (first.kind !== "heat") throw new Error("expected a heat");
    const heat1 = { participantIds: first.participantIds, status: "completed" as const, standings: [] };
    const next = seriesNext([heat1], false, [...all, ...idsOf(200, 1000)], "s");
    expect(next).toMatchObject({ kind: "heat", unplayed: 150 + 200 });
  });
});
