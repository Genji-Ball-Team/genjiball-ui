/** Where everything in a bracket goes, in pixels. Pure, so the drawing (`bracket.ts`) stays simple. */
import type { BracketMatch, Id, Part } from "./bracket-plan.js";

/** The size of a match and the room around it. `gutter` holds the first column's match numbers. */
export const card = {
  width: 236,
  height: 65,
  gapX: 44,
  gapY: 25,
  heading: 54,
  part: 28,
  gutter: 24,
};

/** The parts to draw: everything, only the winners bracket, or the losers bracket and the final. */
export type Show = "all" | "winners" | "losers";

/** A match's place: its top left corner. */
export interface Place {
  x: number;
  y: number;
}

export interface Heading extends Place {
  text: string;
  /** How far down its part goes: the bottom of the last match. */
  until: number;
  /** The round's matches. */
  matches: Id[];
}

/** The line from a match to the one its winner goes to. */
export interface Link {
  from: Id;
  to: Id;
  path: string;
}

export interface Layout {
  width: number;
  height: number;
  places: Map<Id, Place>;
  headings: Heading[];
  links: Link[];
}

const column = card.width + card.gapX;

/** "Winners round 1" up to "Winners final"; with no losers bracket, "Quarterfinals" up to "Final". */
export function roundName(part: Part, round: number, rounds: number, double: boolean): string {
  if (part === "third") return "Third place";
  if (part === "final") return round === 1 ? "Grand final" : "Decider";
  const left = rounds - round;
  if (!double) return ["Final", "Semifinals", "Quarterfinals"][left] ?? `Round ${round}`;
  const name = part === "winners" ? "Winners" : "Losers";
  if (left === 0) return `${name} final`;
  return part === "winners" && left === 1 ? `${name} semifinals` : `${name} round ${round}`;
}

const hidden: Record<Show, readonly Part[]> = {
  all: [],
  winners: ["losers", "final"],
  losers: ["winners", "third"],
};

/** The matches to draw, by round. Sorted, since a server can send them in any order. */
const drawn = (matches: readonly BracketMatch[], show: Show): BracketMatch[] =>
  matches
    .filter(({ part, decider, sides }) => !hidden[show].includes(part) && !(decider && !sides[0]))
    .sort((a, b) => a.round - b.round || a.order - b.order);

/** Lays the parts out: winners on top, losers under them, the grand final after both. */
export function layOut(
  matches: readonly BracketMatch[],
  { show = "all", height = card.height }: { show?: Show; height?: number } = {},
): Layout {
  const step = height + card.gapY;
  const shown = drawn(matches, show);
  if (!shown.length) return { width: 0, height: 0, places: new Map(), headings: [], links: [] };
  const double = matches.some((match) => match.part === "final");
  const places = new Map<Id, Place>();
  const headings: Heading[] = [];
  let top = 0;
  let columns = 0;
  for (const part of ["winners", "losers"] as const) {
    const own = shown.filter((match) => match.part === part);
    if (!own.length) continue;
    const rounds = [...new Set(own.map((match) => match.round))].sort((a, b) => a - b);
    if (top) top += card.part;
    const { slots, slotOf } = tree(own);
    const until = top + card.heading + slots * step - card.gapY;
    rounds.forEach((round, i) => {
      const x = card.gutter + i * column;
      const inRound = own.filter((match) => match.round === round);
      const text = roundName(part, i + 1, rounds.length, double);
      headings.push({ x, y: top, until, text, matches: inRound.map(({ id }) => id) });
      for (const { id } of inRound)
        places.set(id, { x, y: top + card.heading + (slotOf.get(id) ?? 0) * step });
    });
    top += card.heading + slots * step;
    columns = Math.max(columns, rounds.length);
  }
  const last = shown.findLast(({ part }) => part === (show === "losers" ? "losers" : "winners"));
  const level = (last && places.get(last.id)?.y) ?? card.heading;
  for (const { id, round } of shown.filter(({ part }) => part === "final")) {
    const x = card.gutter + columns++ * column;
    places.set(id, { x, y: level });
    const text = roundName("final", round, 2, double);
    headings.push({ x, y: 0, until: level + height, text, matches: [id] });
    top = Math.max(top, level + step);
  }
  for (const { id } of shown.filter(({ part }) => part === "third")) {
    const x = card.gutter + (columns - 1) * column;
    const y = level + step + card.heading;
    places.set(id, { x, y });
    headings.push({
      x,
      y: y - card.heading,
      until: y + height,
      text: "Third place",
      matches: [id],
    });
    top = Math.max(top, y + step);
  }
  return {
    width: card.gutter + columns * column - card.gapX,
    height: top - card.gapY,
    places,
    headings,
    links: links(shown, places, height),
  };
}

/**
 * Each match's place in its part, counted in matches from the top: level with the one its side comes
 * from, or halfway between the two. Byes take no room this way.
 */
function tree(part: readonly BracketMatch[]): { slots: number; slotOf: Map<Id, number> } {
  const own = new Map(part.map((match) => [match.id, match]));
  const slotOf = new Map<Id, number>();
  let slots = 0;
  const visit = (match: BracketMatch): number => {
    const known = slotOf.get(match.id);
    if (known !== undefined) return known;
    slotOf.set(match.id, 0);
    const before = match.from.flatMap((feed) => {
      const source = feed?.take === "winner" ? own.get(feed.match) : undefined;
      return source ? [visit(source)] : [];
    });
    const slot = before.length ? before.reduce((sum, at) => sum + at, 0) / before.length : slots++;
    slotOf.set(match.id, slot);
    return slot;
  };
  // From the last round back, so the matches are met from the top down.
  for (const match of part.toSorted((a, b) => b.round - a.round || a.order - b.order)) visit(match);
  return { slots, slotOf };
}

/** A line per winner that goes on, from the middle of its match to its row in the next one. */
function links(
  matches: readonly BracketMatch[],
  places: ReadonlyMap<Id, Place>,
  height: number,
): Link[] {
  return matches.flatMap((match) =>
    match.from.flatMap((feed, side) => {
      const start = feed?.take === "winner" ? places.get(feed.match) : undefined;
      const end = places.get(match.id);
      if (!feed || !start || !end) return [];
      const y1 = start.y + height / 2;
      const y2 = end.y + (height * (side === 0 ? 1 : 3)) / 4;
      return [{ from: feed.match, to: match.id, path: elbow(start.x + card.width, y1, end.x, y2) }];
    }),
  );
}

/** Across, up or down just before the next match, and across again, with rounded corners. */
function elbow(x1: number, y1: number, x2: number, y2: number): string {
  const turn = x2 - card.gapX / 2;
  const radius = Math.min(6, Math.abs(y2 - y1) / 2);
  if (radius < 1) return `M${x1} ${y1}H${x2}`;
  const down = y2 > y1 ? 1 : -1;
  return (
    `M${x1} ${y1}H${turn - radius}Q${turn} ${y1} ${turn} ${y1 + down * radius}` +
    `V${y2 - down * radius}Q${turn} ${y2} ${turn + radius} ${y2}H${x2}`
  );
}
