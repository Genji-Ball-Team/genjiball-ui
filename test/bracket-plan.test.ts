import { describe, expect, test } from "vitest";
import { card, layOut, roundName } from "../src/bracket-layout.js";
import {
  type BracketMatch,
  fillBracket,
  pickWinner,
  planBracket,
  scoreOf,
  seedOrder,
  seriesWinner,
} from "../src/bracket-plan.js";

const count = (matches: BracketMatch[], part: string) =>
  matches.filter((match) => match.part === part).length;

/** Plays every match, the better seed winning, until the bracket is decided. */
function playOut(matches: BracketMatch[]): BracketMatch[] {
  let now = matches;
  for (const { id } of matches) {
    now = fillBracket(now);
    now = now.map((match) => {
      const [a, b] = match.sides;
      if (match.id !== id || a === null || b === null) return match;
      return { ...match, winner: a < b ? 0 : 1 };
    });
  }
  return now;
}

test("the best two seeds are in different halves", () => {
  expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
});

test("a result only counts once both sides are known", () => {
  const [semi, , final] = planBracket(4, { format: "single" }) as [
    BracketMatch,
    BracketMatch,
    BracketMatch,
  ];
  const early = fillBracket([semi, { ...final, winner: 0, games: [[15, 9]] }]);
  expect(early[1]?.winner).toBeUndefined();
  expect(early[1]?.games).toBeUndefined();
});

test("a later pick never brings back a result that no longer stands", () => {
  const matches = planBracket(4, { format: "single" }).map((match) =>
    match.part === "winners" && match.round === 2 ? { ...match, winner: 0 as const } : match,
  );
  const picks = new Map([
    [1, 1],
    [2, 2],
  ]);
  const final = fillBracket(matches, picks).at(-1);
  expect(final?.sides).toEqual([1, 2]);
  expect(final?.winner).toBeUndefined();
});

test("the order the matches come in doesn't change the picture", () => {
  const matches = planBracket(8, { format: "single", third: true });
  const places = (list: BracketMatch[]) =>
    [...layOut(list).places].toSorted(([a], [b]) => Number(a) - Number(b));
  expect(places(matches.toReversed())).toEqual(places(matches));
});

test("only the losers of a single elimination is nothing to draw, third place or not", () => {
  const layout = layOut(planBracket(8, { format: "single", third: true }), { show: "losers" });
  expect(layout.places.size).toBe(0);
  expect(layout.width).toBeGreaterThanOrEqual(0);
});

describe("planBracket", () => {
  test.each([2, 3, 4, 5, 6, 7, 8, 9, 12, 16, 21])(
    "%i sides, double: all but one lose twice",
    (n) => {
      const matches = planBracket(n);
      expect(matches).toHaveLength(2 * (n - 1));
      expect(count(matches, "winners")).toBe(n - 1);
      const played = playOut(matches);
      expect(played.every((match) => match.winner !== undefined)).toBe(true);
      const losses = new Map<unknown, number>();
      for (const { sides, winner } of played) {
        const loser = sides[winner === 0 ? 1 : 0];
        losses.set(loser, (losses.get(loser) ?? 0) + 1);
      }
      expect(losses.get(1)).toBeUndefined();
      // The runner-up lost the grand final, and one match before it.
      for (let seed = 2; seed <= n; seed++) expect(losses.get(seed)).toBe(2);
    },
  );

  test("single elimination has one match less than its sides, and one more for third place", () => {
    expect(planBracket(6, { format: "single" })).toHaveLength(5);
    const matches = planBracket(8, { format: "single", third: true });
    expect(count(matches, "third")).toBe(1);
    const third = playOut(matches).find((match) => match.part === "third");
    expect(third?.sides).toEqual([4, 3]);
  });

  test("nobody to play makes no bracket", () => {
    for (const entrants of [1, 0, 2.5, Number.NaN, Number.POSITIVE_INFINITY])
      expect(planBracket(entrants)).toEqual([]);
  });
});

describe("correcting a result", () => {
  /** `match` with a result, or without one. */
  const set = (matches: BracketMatch[], id: number, winner: 0 | 1 | undefined) =>
    fillBracket(matches.map((match) => (match.id === id ? { ...match, winner } : match)));

  test("moves the right side on, and takes back what the wrong one did after it", () => {
    let matches = set(planBracket(4, { format: "single" }), 1, 0);
    matches = set(set(matches, 2, 0), 3, 0);
    expect(matches[2]).toMatchObject({ sides: [1, 2], winner: 0 });
    matches = set(matches, 1, 1);
    expect(matches[2]?.sides).toEqual([4, 2]);
    expect(matches[2]?.winner).toBeUndefined();
    expect(matches[1]?.winner).toBe(0);
  });

  test("moves the loser too", () => {
    const matches = set(set(planBracket(4), 1, 0), 1, 1);
    expect(matches.find(({ part }) => part === "losers")?.sides[0]).toBe(1);
  });

  test("withdrawing it empties the next match", () => {
    expect(set(set(planBracket(4), 1, 0), 1, undefined)[2]?.sides).toEqual([null, null]);
  });

  test("a grand final turned round takes the decider away again", () => {
    const start = set(planBracket(2, { decider: true }), 1, 0);
    const reset = set(set(start, 2, 1), 3, 0);
    expect(reset[2]).toMatchObject({ sides: [2, 1], winner: 0 });
    const over = set(reset, 2, 0)[2];
    expect(over?.sides).toEqual([null, null]);
    expect(over?.winner).toBeUndefined();
  });

  test("filling a bracket that's right changes nothing", () => {
    const played = playOut(planBracket(12));
    expect(fillBracket(played)).toEqual(played);
  });
});

describe("the decider", () => {
  const matches = planBracket(2, { decider: true });
  const after = (winner: 0 | 1) => {
    const [first, final, decider] = matches as [BracketMatch, BracketMatch, BracketMatch];
    return fillBracket([{ ...first, winner: 0 }, { ...final, winner }, decider])[2];
  };

  test("is only there when the losers bracket's side wins the grand final", () => {
    expect(after(0)?.sides).toEqual([null, null]);
    expect(after(1)?.sides).toEqual([2, 1]);
  });

  test("takes no room until then", () => {
    expect(layOut(fillBracket(matches)).headings.map(({ text }) => text)).not.toContain("Decider");
  });
});

describe("picks", () => {
  const matches = planBracket(4, { format: "single" });

  test("a picked side goes on to the next match", () => {
    const picks = pickWinner(matches, new Map(), 1, 4);
    expect(fillBracket(matches, picks)[2]?.sides).toEqual([4, null]);
  });

  test("changing an early pick takes away the later ones it made", () => {
    let picks = pickWinner(matches, new Map(), 1, 1);
    picks = pickWinner(matches, picks, 2, 2);
    picks = pickWinner(matches, picks, 3, 1);
    expect(pickWinner(matches, picks, 2, 3).get(3)).toBe(1);
    expect([...pickWinner(matches, picks, 1, 4)]).toEqual([
      [1, 4],
      [2, 2],
    ]);
  });

  test("a pick a result proved wrong stays when another one changes", () => {
    const eight = planBracket(8, { format: "single" });
    let picks = pickWinner(eight, pickWinner(eight, new Map(), 1, 1), 5, 1);
    const upset = (id: number) => ({ winner: id === 1 ? (1 as const) : (0 as const) });
    const played = fillBracket(
      fillBracket(
        eight.map((match) =>
          [1, 2].includes(Number(match.id)) ? { ...match, ...upset(Number(match.id)) } : match,
        ),
      ).map((match) => (match.id === 5 ? { ...match, winner: 0 as const } : match)),
    );
    expect(played[4]).toMatchObject({ sides: [8, 4], winner: 0 });
    picks = pickWinner(played, picks, 3, 2);
    expect(picks.get(5)).toBe(1);
  });

  test("a result counts over a pick", () => {
    const [first, ...rest] = matches as [BracketMatch, ...BracketMatch[]];
    const played = [{ ...first, winner: 0 as const }, ...rest];
    expect(fillBracket(played, new Map([[1, 4]]))[2]?.sides[0]).toBe(1);
  });
});

test("a score is games won in a series, points in one game, FF for a forfeit", () => {
  const [match] = planBracket(2) as [BracketMatch];
  expect(scoreOf(match)).toEqual(["", ""]);
  expect(scoreOf({ ...match, games: [[10, 15]] })).toEqual(["10", "15"]);
  expect(scoreOf({ ...match, bestOf: 3, games: [[10, 15]] })).toEqual(["0", "1"]);
  const games = [
    [10, 15],
    [15, 8],
    [15, 13],
  ] as const;
  expect(scoreOf({ ...match, bestOf: 3, games })).toEqual(["2", "1"]);
  expect(scoreOf({ ...match, winner: 1, forfeit: true })).toEqual(["FF", "W"]);
});

test("a series is won with more than half of its games", () => {
  expect(seriesWinner([[15, 3]], 3)).toBeUndefined();
  expect(
    seriesWinner(
      [
        [15, 3],
        [15, 9],
      ],
      3,
    ),
  ).toBe(0);
  expect(seriesWinner([[4, 10]], 1)).toBe(1);
});

describe("layOut", () => {
  test.each([3, 5, 8, 11, 16])("%i sides: no two matches overlap, and all are inside", (n) => {
    const { places, width, height } = layOut(planBracket(n));
    const all = [...places.values()];
    expect(all).toHaveLength(2 * (n - 1));
    expect(Math.min(...all.map(({ x }) => x))).toBe(card.gutter);
    for (const [i, a] of all.entries()) {
      expect(a.x + card.width).toBeLessThanOrEqual(width);
      expect(a.y + card.height).toBeLessThanOrEqual(height);
      for (const b of all.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= card.width || Math.abs(a.y - b.y) >= card.height).toBe(true);
    }
  });

  test("two sides: the grand final alone, and nothing at all, still have a size", () => {
    const { height, places } = layOut(planBracket(2), { show: "losers" });
    expect(height).toBeGreaterThanOrEqual((places.get(2)?.y ?? 0) + card.height);
    expect(layOut([])).toMatchObject({ width: 0, height: 0 });
  });

  test("a line for every winner who plays on", () => {
    // Of the 14 matches of 8 sides, only the grand final's winner goes nowhere.
    expect(layOut(planBracket(8)).links).toHaveLength(13);
  });

  test("the rounds' names", () => {
    expect([1, 2, 3, 4].map((round) => roundName("winners", round, 4, false))).toEqual([
      "Round 1",
      "Quarterfinals",
      "Semifinals",
      "Final",
    ]);
    expect(roundName("winners", 2, 3, true)).toBe("Winners semifinals");
    expect(roundName("losers", 3, 4, true)).toBe("Losers round 3");
    expect(roundName("losers", 4, 4, true)).toBe("Losers final");
  });
});
