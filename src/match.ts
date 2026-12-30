import { type BracketMatch, type Side, scoreOf } from "./bracket-plan.js";
import { defineElement, upgradeProperties } from "./define.js";
import { type Tier, tierRules } from "./tiers.js";
import {
  byId,
  chip,
  cup,
  el,
  formatOf,
  liveStyles,
  liveTag,
  nameOf,
  tierName,
} from "./tourney-parts.js";

const styles = `:host {
  display: block; container-type: inline-size; border: 1px solid var(--line); border-radius: var(--r); background: var(--panel);
  overflow: hidden; font-variant-numeric: tabular-nums;
}
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
header {
  display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px 16px; border-block-end: 1px solid var(--line);
  color: var(--muted); font-size: var(--small-size);
}
h3 {
  margin: 0; color: var(--soft); font-size: var(--label-size); font-weight: var(--label-weight); font-stretch: var(--label-width);
  letter-spacing: var(--label-tracking); line-height: 1.3; text-transform: uppercase;
}
.facts { display: flex; gap: 10px; }
${liveStyles}
.versus { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: start; }
.side { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 10px; block-size: 100%; padding: 22px 16px 20px 20px; }
.side.away { justify-items: end; padding-inline: 16px 20px; text-align: end; }
/* One player's side has their tier's bar on its edge, as a leaderboard row does. */
.main { --home: transparent; --away: transparent; position: relative; }
.main::before, .main::after { content: ""; position: absolute; inset-block: 16px; inline-size: 3px; border-radius: 2px; }
.main::before { inset-inline-start: 6px; background: var(--home); }
.main::after { inset-inline-end: 6px; background: var(--away); }
${tierRules((tier) => `.main[data-home="${tier}"]`, "--home")}
${tierRules((tier) => `.main[data-away="${tier}"]`, "--away")}
.title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-inline-size: 0; max-inline-size: 100%; }
.away .title { flex-direction: row-reverse; }
.name {
  min-inline-size: 0; color: var(--fg); font-size: var(--heading-size); font-weight: var(--heading-weight); font-stretch: var(--heading-width);
  line-height: 1.1; overflow-wrap: anywhere; text-decoration: none;
}
a:hover { text-decoration: underline; text-underline-offset: 0.18em; }
a:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 2px; }
.lost .name { color: var(--muted); }
.champion .name, .cup { color: var(--gold); }
.cup { inline-size: 22px; block-size: 22px; }
.cup svg { display: block; inline-size: 100%; block-size: 100%; }
.nobody { color: var(--muted); font-size: var(--title-size); }
ul { display: grid; gap: 6px; max-inline-size: 100%; margin: 0; padding: 0; list-style: none; font-size: var(--compact-size); }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-inline-size: 0; }
.away li { flex-direction: row-reverse; }
li a, li span { min-inline-size: 0; overflow-wrap: anywhere; color: var(--soft); text-decoration: none; }
.score {
  display: flex; align-items: center; gap: 12px; padding-block: 16px 0; color: var(--fg);
  font-size: var(--display-size); font-weight: var(--display-weight); font-stretch: var(--display-width); line-height: 1;
}
.score .less { color: var(--muted); }
.dash { inline-size: 14px; block-size: 3px; background: var(--border); }
.score.open { padding-block-start: 24px; color: var(--muted); font-size: var(--title-size); font-weight: var(--title-weight); }
ol { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 0; padding: 0 16px 18px; list-style: none; }
.game { gap: 6px; min-inline-size: 74px; justify-content: center; padding: 6px 10px; border-radius: var(--r-chip); background: var(--raised); color: var(--muted); font-size: var(--compact-size); }
.game b { color: var(--fg); font-weight: 700; }
.game span { color: var(--muted); }
.picks { display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; padding: 12px 16px; border-block-start: 1px solid var(--line); color: var(--soft); font-size: var(--small-size); font-weight: 600; }
.picks .what { color: var(--muted); font-weight: 400; }
.picks .bar { display: flex; gap: 3px; block-size: 6px; }
.picks i { flex: var(--share) 1 0; min-inline-size: 3px; border-radius: 3px; background: var(--border); }
.picks i.most { background: var(--soft); }
@container (max-width: 520px) {
  .side { padding: 18px 8px 16px 16px; }
  .side.away { padding: 18px 16px 16px 8px; }
  .score { padding-block-start: 14px; gap: 8px; font-size: 2rem; }
  .dash { inline-size: 9px; }
  .name { font-size: var(--title-size); font-stretch: var(--title-width); }
  .score.open { padding-block-start: 19px; }
}`;

/** How many viewers picked each side. */
export type PickSplit = readonly [number, number];

/**
 * `<gb-match heading="Grand final">`: one match, large: the sides with their players, the score, and
 * each game under it (brand.md, Tournaments). Set `match` and `sides`, as for `<gb-bracket>`.
 *
 * - `split`: how many viewers picked each side, as a bar under the match once anyone has.
 * - `final`: the match decides the tournament, so its winner is gold with a cup.
 * - A side with one player has their tier's bar on its edge; a team lists its players.
 */
export class GbMatch extends HTMLElement {
  static readonly observedAttributes = ["heading", "final"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #body = el("div");
  #match: BracketMatch | undefined;
  #sides: readonly Side[] = [];
  #split: PickSplit | undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#root.append(style, this.#body);
    upgradeProperties(this, ["match", "sides", "split"]);
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }

  get match(): BracketMatch | undefined {
    return this.#match;
  }

  set match(value: BracketMatch | undefined) {
    this.#match = value;
    this.#render();
  }

  get sides(): readonly Side[] {
    return this.#sides;
  }

  set sides(value: readonly Side[]) {
    this.#sides = value;
    this.#render();
  }

  get split(): PickSplit | undefined {
    return this.#split;
  }

  set split(value: PickSplit | undefined) {
    this.#split = value;
    this.#render();
  }

  #render(): void {
    const match = this.#match;
    if (!this.isConnected) return;
    if (!match) {
      this.#body.replaceChildren();
      return;
    }
    const sides = byId(this.#sides);
    const [home, away] = match.sides.map((id) => (id === null ? undefined : sides.get(id)));
    const facts = [formatOf(match), match.winner === undefined && !match.live && match.when];
    const heading = this.getAttribute("heading") ?? `Match ${match.id}`;
    const about = el("span", "facts", match.live ? liveTag() : null);
    for (const fact of facts) if (fact) about.append(el("span", "", fact));
    const main = el(
      "div",
      "main",
      el("div", "versus", this.#side(match, 0, home), score(match), this.#side(match, 1, away)),
      ...games(match),
    );
    const homeTier = soloTier(home);
    const awayTier = soloTier(away);
    if (homeTier) main.dataset.home = homeTier;
    if (awayTier) main.dataset.away = awayTier;
    this.#body.replaceChildren(
      el("header", "", el("h3", "", heading), about),
      main,
      ...(this.#split && this.#split[0] + this.#split[1] > 0 ? [picks(this.#split)] : []),
    );
  }

  #side(match: BracketMatch, at: 0 | 1, side: Side | undefined): HTMLElement {
    const box = el("div", at === 0 ? "side home" : "side away");
    if (!side) {
      box.append(el("span", "nobody", "To be decided"));
      return box;
    }
    const won = match.winner === at;
    const champion = won && this.hasAttribute("final");
    box.classList.toggle("lost", match.winner !== undefined && !won);
    box.classList.toggle("champion", champion);
    const region = side.region ? chip(side.region) : null;
    box.append(el("div", "title", nameOf(side, "name"), champion ? cup() : null));
    if (region) box.append(el("div", "", region));
    const solo = soloTier(side);
    if (solo) box.append(el("div", "", chip(tierName(solo), solo)));
    else if (side.members?.length) {
      const players = side.members.map((member) =>
        el(
          "li",
          "",
          nameOf(member, ""),
          member.tier ? chip(tierName(member.tier), member.tier) : null,
        ),
      );
      box.append(el("ul", "", ...players));
    }
    return box;
  }
}

/** The tier of a side that is one player: a team has no tier of its own. */
const soloTier = (side: Side | undefined): Tier | undefined =>
  side?.members?.length === 1 ? side.members[0]?.tier : undefined;

function score(match: BracketMatch): HTMLElement {
  const [home, away] = scoreOf(match);
  if (!home) return el("div", "score open", "vs");
  const less = (at: 0 | 1) => (match.winner !== undefined && match.winner !== at ? "less" : "");
  const box = el(
    "div",
    "score",
    el("span", less(0), home),
    el("span", "dash"),
    el("span", less(1), away),
  );
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", `${home} to ${away}`);
  return box;
}

/** Each game of a series, the winner's points standing out. */
function games(match: BracketMatch): HTMLElement[] {
  const played: BracketMatch["games"] = match.games ?? [];
  if (played.length < 2 && (match.bestOf ?? 1) === 1) return [];
  const list = el("ol");
  list.setAttribute("aria-label", "Games");
  for (const [home, away] of played)
    list.append(
      el(
        "li",
        "game",
        el(home > away ? "b" : "span", "", String(home)),
        "–",
        el(away > home ? "b" : "span", "", String(away)),
      ),
    );
  return played.length ? [list] : [];
}

function picks([home, away]: PickSplit): HTMLElement {
  const all = home + away;
  const share = Math.round((home / all) * 100);
  const bar = el("div", "bar");
  bar.setAttribute("role", "img");
  bar.setAttribute("aria-label", `${share}% to ${100 - share}%`);
  for (const [part, most] of [
    [share, share >= 50],
    [100 - share, share <= 50],
  ] as const) {
    const piece = el("i", most ? "most" : "");
    piece.style.setProperty("--share", String(part));
    bar.append(piece);
  }
  return el(
    "div",
    "picks",
    el("span", "what", "Predictions"),
    el("span", "", `${share}%`),
    bar,
    el("span", "", `${100 - share}%`),
  );
}

defineElement("gb-match", GbMatch);
