/** One match in a bracket: two rows with the sides, and a line over it with the match's facts. */
import { type BracketMatch, type Feed, type Id, type Side, scoreOf } from "./bracket-plan.js";
import { cup, el, formatOf, liveTag, safeHref } from "./tourney-parts.js";

/** A match with what its card needs to know. */
export interface Filled {
  match: BracketMatch;
  sides: ReadonlyMap<Id, Side>;
  /** Who the viewer thinks wins it. */
  pick: Id | undefined;
  /** The match that makes the champion. */
  last: boolean;
  /** The facts its round's heading already says. */
  shared: string;
  /** The viewer's own side, by its id as text. */
  me: string | null;
}

/** "Winner of 3", for a side that isn't known yet. */
const feedText = (feed: Feed | null): string =>
  feed ? `${feed.take === "winner" ? "Winner" : "Loser"} of ${feed.match}` : "To be decided";

/** The card. With `onPick`, the sides of an undecided match are buttons that pick who wins. */
export function matchCard(filled: Filled, onPick?: (side: Id) => void): HTMLLIElement {
  const { match } = filled;
  const [score1, score2] = scoreOf(match);
  const rows = [sideRow(filled, 0, score1, onPick), sideRow(filled, 1, score2, onPick)];
  const card = el(
    "li",
    "match",
    el("span", "number", String(match.id)),
    about(filled, onPick !== undefined),
    el("div", "box", ...rows),
  );
  card.classList.toggle("is-live", match.live === true);
  card.classList.toggle("waiting", match.sides.includes(null));
  const href = safeHref(match.href);
  if (href && !onPick) {
    const link = el("a", "open");
    link.href = href;
    link.dataset.key = `${match.id}:open`;
    link.setAttribute("aria-label", labelOf(filled));
    card.append(link);
  }
  return card;
}

function sideRow(
  { match, sides, pick, last, me }: Filled,
  at: 0 | 1,
  score: string,
  onPick?: (side: Id) => void,
): HTMLElement {
  const id = match.sides[at];
  const side = id === null ? undefined : sides.get(id);
  if (id === null || !side)
    return el(
      "div",
      "side",
      el("span", "seed"),
      el("span", "name nobody", feedText(match.from[at])),
    );
  const canPick = onPick && match.winner === undefined && !match.sides.includes(null);
  const row = el(
    canPick ? "button" : "div",
    "side",
    el("span", "seed", side.seed === undefined ? "" : String(side.seed)),
    el("span", "name", side.name),
  );
  row.dataset.side = String(id);
  row.classList.toggle("me", String(id) === me);
  if (row instanceof HTMLButtonElement && canPick) {
    row.type = "button";
    row.dataset.key = `${match.id}:${at}`;
    row.setAttribute("aria-pressed", String(pick === id));
    row.setAttribute("aria-label", `${side.name}, match ${match.id}`);
    if (pick !== undefined && pick !== id) row.classList.add("passed");
    row.append(el("span", "score", el("span", "mark")));
    row.addEventListener("click", () => onPick(id));
    return row;
  }
  if (match.winner !== undefined) row.classList.add(match.winner === at ? "won" : "lost");
  if (last && match.winner === at) {
    row.classList.add("champion");
    row.append(cup());
  }
  if (score) row.append(el("span", "score", score));
  return row;
}

/** The format and the time of an undecided match: "Bo3 · Sat 20:00". */
const factsOf = (match: BracketMatch): string =>
  [formatOf(match), match.winner === undefined && match.when].filter(Boolean).join(" · ");

/** What every match of a round has in common, for its heading: all facts, or else the format. */
export function sharedFacts(round: readonly BracketMatch[]): string {
  const open = round.filter((match) => match.winner === undefined);
  const same = (values: string[]) => (new Set(values).size === 1 ? (values[0] ?? "") : "");
  return same(open.map(factsOf)) || same(round.map(formatOf));
}

/** The line over a match: what its heading doesn't say, and how the viewer's pick did. */
function about({ match, sides, pick, shared }: Filled, predicting: boolean): HTMLElement {
  const line = el("div", "about", match.live ? liveTag() : null);
  const decided = match.winner !== undefined;
  const facts = decided ? formatOf(match) : factsOf(match);
  if (facts && !match.live && !shared.startsWith(facts)) line.append(el("span", "", facts));
  const picked = pick === undefined ? undefined : sides.get(pick);
  if (picked && (!predicting || decided)) {
    const right = decided && match.sides[match.winner ?? 0] === pick;
    const mark = right ? "✓ " : "✕ ";
    const kind = right ? "pick right" : "pick wrong";
    line.append(el("span", decided ? kind : "pick", `${decided ? mark : ""}Picked ${picked.name}`));
  }
  return line;
}

/** The match in words, for its link: "Match 5: Ronin 2, Mochi 1". */
function labelOf({ match, sides }: Filled): string {
  const scores = scoreOf(match);
  const names = match.sides.map((id, at) => {
    const name = id === null ? undefined : sides.get(id)?.name;
    return [name ?? feedText(match.from[at] ?? null), scores[at]].filter(Boolean).join(" ");
  });
  const state = match.live ? ", live" : "";
  return `Match ${match.id}: ${names.join(match.winner === undefined ? " against " : ", ")}${state}`;
}
