/**
 * A tournament bracket as data, with no DOM code, so a server can use it too: who meets whom, where
 * the winner and loser of each match go, and what's decided so far. `<gb-bracket>` draws it.
 */
import type { Tier } from "./tiers.js";

/** An id. Within one plan no two may read the same: not both 1 and "1". */
export type Id = string | number;

/** A player in a side. */
export interface Member {
  name: string;
  href?: string;
  tier?: Tier;
}

/** One side of a match: a player, or a team with its members. */
export interface Side {
  id: Id;
  name: string;
  seed?: number;
  /** The region it plays for, where that matters (the final between regions). */
  region?: string;
  href?: string;
  members?: readonly Member[];
}

/** Where a side of a match comes from: the winner or loser of an earlier one. */
export interface Feed {
  match: Id;
  take: "winner" | "loser";
}

/** The parts of a bracket. `third` is the match for third place. */
export type Part = "winners" | "losers" | "final" | "third";

export interface BracketMatch {
  id: Id;
  part: Part;
  /** The round in its part, from 1. */
  round: number;
  /** Its place in the round from the top, from 0, counting the byes, which aren't in the list. */
  order: number;
  /** Who plays, by their id: `null` while it isn't known. */
  sides: readonly [Id | null, Id | null];
  /** The matches the sides come from: `null` for one who starts here. */
  from: readonly [Feed | null, Feed | null];
  /** Each game's score, first side first. */
  games?: readonly (readonly [number, number])[];
  /** Which side won, once it's decided. */
  winner?: 0 | 1;
  /** The side that didn't win gave it up. */
  forfeit?: boolean;
  live?: boolean;
  /** When it's played, already in words ("Sat 20:00"). */
  when?: string;
  /** The most games it can take: 3 for a best of three. */
  bestOf?: number;
  /** The match's page. */
  href?: string;
  /** The second grand final, played only when the losers bracket's winner takes the first. */
  decider?: boolean;
}

/** Who a viewer thinks wins: a match's id with a side's. */
export type Picks = ReadonlyMap<Id, Id>;

/** Who comes out of a slot: a side who starts there, an earlier match's winner or loser, or no one. */
type Source = { seed: number } | { feed: Feed } | null;

/** The seeds in the order a first round lists them, so the best two can only meet in the final. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((seed) => [seed, 2 * order.length + 1 - seed]);
  return order;
}

/** Pairs up the sources of a round into its matches; one with no opponent goes on without playing. */
class Plan {
  readonly matches: BracketMatch[] = [];

  /** One match, or none for a bye. Returns who wins and who loses it. */
  play(part: Part, round: number, order: number, pair: [Source, Source]): [Source, Source] {
    const [a, b] = pair;
    if (!a || !b) return [a ?? b, null];
    const id = this.matches.length + 1;
    const side = (source: NonNullable<Source>) => ("seed" in source ? source.seed : null);
    const feed = (source: NonNullable<Source>) => ("feed" in source ? source.feed : null);
    this.matches.push({
      id,
      part,
      round,
      order,
      sides: [side(a), side(b)],
      from: [feed(a), feed(b)],
    });
    return [{ feed: { match: id, take: "winner" } }, { feed: { match: id, take: "loser" } }];
  }

  /** A round: each two sources next to each other meet. */
  round(part: Part, round: number, sources: readonly Source[]): { won: Source[]; lost: Source[] } {
    const won: Source[] = [];
    const lost: Source[] = [];
    for (let i = 0; i < sources.length; i += 2) {
      const pair: [Source, Source] = [sources[i] ?? null, sources[i + 1] ?? null];
      const [winner, loser] = this.play(part, round, i / 2, pair);
      won.push(winner);
      lost.push(loser);
    }
    return { won, lost };
  }
}

/** Each two lists' entries in turn: a1 b1 a2 b2. */
const alternate = (a: readonly Source[], b: readonly Source[]): Source[] =>
  a.flatMap((source, i) => [source, b[i] ?? null]);

/**
 * The empty bracket for `entrants` sides, which are 1 to `entrants` by seed until you give the
 * matches their own ids. The best seeds get the byes.
 *
 * - `format`: `double` (a loss drops you to the losers bracket) or `single`.
 * - `third`: with `single`, a match for third place.
 * - `decider`: with `double`, the second grand final (`BracketMatch.decider`).
 */
export function planBracket(
  entrants: number,
  options: { format?: "single" | "double"; third?: boolean; decider?: boolean } = {},
): BracketMatch[] {
  if (!Number.isInteger(entrants) || entrants < 2) return [];
  const plan = new Plan();
  const size = 2 ** Math.ceil(Math.log2(entrants));
  let winners: Source[] = seedOrder(size).map((seed) => (seed <= entrants ? { seed } : null));
  const drops: Source[][] = [];
  for (let round = 1; winners.length > 1; round++) {
    const { won, lost } = plan.round("winners", round, winners);
    winners = won;
    drops.push(lost);
  }
  const champion = winners[0] ?? null;
  if (options.format === "single") {
    const semis = drops.at(-2);
    if (options.third && semis) plan.play("third", 1, 0, [semis[0] ?? null, semis[1] ?? null]);
    return plan.matches;
  }
  const survivor = losersBracket(plan, drops);
  const [first, second] = plan.play("final", 1, 0, [champion, survivor]);
  if (options.decider) {
    plan.play("final", 2, 0, [first, second]);
    const last = plan.matches.at(-1);
    if (last) last.decider = true;
  }
  return plan.matches;
}

/** The losers bracket: its own rounds, with each winners round's losers dropping in between them. */
function losersBracket(plan: Plan, drops: readonly Source[][]): Source {
  const [first = [], ...later] = drops;
  let round = 1;
  let left = first;
  if (left.length > 1) left = plan.round("losers", round++, left).won;
  later.forEach((dropped, i) => {
    // Every other round drops in from the bottom up, so two sides don't meet again straight away.
    const order = i % 2 === 0 ? [...dropped].reverse() : dropped;
    left = plan.round("losers", round++, alternate(left, order)).won;
    if (left.length > 1) left = plan.round("losers", round++, left).won;
  });
  return left[0] ?? null;
}

/** The side that won `match`: its result, else what a viewer picked. */
export function winnerOf(match: BracketMatch, picks?: Picks): Id | null {
  if (match.winner !== undefined) return match.sides[match.winner];
  const pick = picks?.get(match.id);
  return pick !== undefined && match.sides.includes(pick) ? pick : null;
}

/**
 * The matches with every side filled in that the results, and the picks, decide. A side that comes
 * from another match is always worked out again, so a corrected or withdrawn result moves the right
 * one on. A match decided between other sides, or before both were known, loses its result: it has to
 * be played, or entered, again. To put a side in by hand, take its feed out of `from`.
 */
export function fillBracket(matches: readonly BracketMatch[], picks?: Picks): BracketMatch[] {
  // Picks only go on from what's really been played, so the results are settled first.
  const settled = picks ? fillBracket(matches) : matches;
  const given = new Map(settled.map((match) => [match.id, match]));
  const filled = new Map<Id, BracketMatch>();

  const sideOf = (match: BracketMatch, at: 0 | 1): Id | null => {
    const feed = match.from[at];
    const source = feed && given.get(feed.match);
    if (!source) return match.sides[at];
    const played = fill(source);
    const winner = winnerOf(played, picks);
    if (winner === null || feed.take === "winner") return winner;
    return played.sides[0] === winner ? played.sides[1] : played.sides[0];
  };
  function fill(match: BracketMatch): BracketMatch {
    const known = filled.get(match.id);
    if (known) return known;
    // Held while its own sides are looked up, so a bracket that feeds itself can't loop.
    filled.set(match.id, match);
    let sides: [Id | null, Id | null] = [sideOf(match, 0), sideOf(match, 1)];
    // The grand final isn't played again when the winners bracket's side won it.
    const first = match.decider && match.from[0] ? filled.get(match.from[0].match) : undefined;
    if (first && winnerOf(first, picks) === first.sides[0]) sides = [null, null];
    const changed = match.sides.some((side, at) => side !== null && side !== sides[at]);
    // Nor does a result count while it isn't known who played.
    const stands = !changed && !sides.includes(null);
    const made: BracketMatch = { ...(stands ? match : withoutResult(match)), sides };
    filled.set(match.id, made);
    return made;
  }
  return settled.map(fill);
}

function withoutResult(match: BracketMatch): BracketMatch {
  const open = { ...match };
  delete open.games;
  delete open.winner;
  delete open.forfeit;
  delete open.live;
  return open;
}

/** `picks` with `side` winning `match`, without the later picks that can't happen any more. */
export function pickWinner(
  matches: readonly BracketMatch[],
  picks: Picks,
  match: Id,
  side: Id,
): Map<Id, Id> {
  const next = new Map(picks).set(match, side);
  // Each pass can take away a pick the next match relied on.
  for (let gone = true; gone;) {
    gone = false;
    for (const { id, sides, winner } of fillBracket(matches, next)) {
      const pick = next.get(id);
      // A decided match keeps its pick, right or wrong.
      if (pick === undefined || winner !== undefined || sides.includes(pick)) continue;
      next.delete(id);
      gone = true;
    }
  }
  return next;
}

/** What each side has: games won in a series, points in a single game, "FF" for a forfeit, "W" and "L" without a score. */
export function scoreOf(match: BracketMatch): [string, string] {
  const games = match.games ?? [];
  if (match.forfeit && match.winner !== undefined)
    return match.winner === 0 ? ["W", "FF"] : ["FF", "W"];
  const [only] = games;
  if (!only && match.winner !== undefined) return match.winner === 0 ? ["W", "L"] : ["L", "W"];
  if (!only) return ["", ""];
  if (games.length === 1 && (match.bestOf ?? 1) === 1) return [String(only[0]), String(only[1])];
  const won = (side: 0 | 1) =>
    games.filter((game) => game[side] > game[(1 - side) as 0 | 1]).length;
  return [String(won(0)), String(won(1))];
}

/** The winner of a series from its games, once one side has enough of them. */
export function seriesWinner(
  games: readonly (readonly [number, number])[],
  bestOf: number,
): 0 | 1 | undefined {
  const need = Math.floor(bestOf / 2) + 1;
  const won = [0, 0];
  for (const [a, b] of games) {
    if (a > b) won[0] = (won[0] ?? 0) + 1;
    if (b > a) won[1] = (won[1] ?? 0) + 1;
  }
  if ((won[0] ?? 0) >= need) return 0;
  return (won[1] ?? 0) >= need ? 1 : undefined;
}
