import { type Layout, type Place, type Show, card, layOut } from "./bracket-layout.js";
import { type Filled, matchCard, sharedFacts } from "./bracket-match.js";
import {
  type BracketMatch,
  type Id,
  type Picks,
  type Side,
  fillBracket,
  pickWinner,
  winnerOf,
} from "./bracket-plan.js";
import { bracketStyles } from "./bracket-styles.js";
import { BracketView, type Drawing } from "./bracket-view.js";
import { draw } from "./chart-parts.js";
import { defineElement, upgradeProperties } from "./define.js";
import { motionAllowed, playClass, whenSeen } from "./motion.js";
import { byId, el } from "./tourney-parts.js";

export type { BracketMatch, Id, Member, Picks, Side } from "./bracket-plan.js";

export interface PickDetail {
  match: Id;
  side: Id;
  /** Every pick now: without the later ones this one made impossible. */
  picks: Picks;
}

/**
 * `<gb-bracket label="Winter Cup">`: a tournament's bracket (brand.md, Tournaments). Set `sides` to
 * who plays and `plan` to the matches, from `planBracket` or a server.
 *
 * - A match with an `href` opens its page. Pointing at a side shows its way through the bracket. The
 *   champion's way is gold.
 * - `show`: `winners` for only the winners bracket, `losers` for the losers bracket and the grand
 *   final. Everything by default.
 * - `predict`: every undecided match takes a pick of who wins, and its side goes on to the next one.
 *   Each pick fires `pick` (`detail`: {@link PickDetail}). Without it, `picks` shows them next to the
 *   matches: right, wrong or still open.
 * - `me`: the viewer's own side, by its id. Its rows stand out, and the bracket starts at its next match.
 * - It opens on what's live, else the first match still to play, or the final once all are played. One
 *   wider than its box scrolls sideways and zooms out to fit. On a phone it shows a round at a time, to
 *   swipe through, with the whole bracket a tap away (`bracket-view.ts`).
 * - `full`: as wide as the bracket and nothing to press, for a picture of it.
 * - In a bracket taller than the screen the round names stay at the top. Under a bar of the page's own
 *   that stays there too, set `--gb-bracket-top` to that bar's height.
 * - A result that comes in while it's on screen plays the blade slash over its match.
 */
export class GbBracket extends HTMLElement {
  static readonly observedAttributes = ["label", "show", "predict", "full", "me"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #view = new BracketView(this);
  readonly #scroll = this.#view.scroll;
  readonly #count = el("p", "count");
  #sides: readonly Side[] = [];
  #plan: readonly BracketMatch[] = [];
  #picks: Picks = new Map();
  #cards = new Map<Id, HTMLElement>();
  #paths: { element: SVGPathElement; side: Id | null }[] = [];
  #placed = false;
  #traced: string | undefined;
  #stopDraw: () => void = () => undefined;

  constructor() {
    super();
    this.#scroll.addEventListener("pointermove", (event) => this.#trace(sideAt(event)));
    this.#scroll.addEventListener("pointerleave", () => this.#trace(undefined));
    const style = document.createElement("style");
    style.textContent = bracketStyles;
    this.#count.setAttribute("role", "status");
    const top = el("div", "top", this.#count, this.#view.tools);
    this.#root.append(style, top, ...this.#view.elements);
    upgradeProperties(this, ["sides", "plan", "picks"]);
  }

  connectedCallback(): void {
    this.#view.connect();
    this.#render();
  }

  disconnectedCallback(): void {
    this.#view.disconnect();
    this.#stopDraw();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#render();
  }

  get sides(): readonly Side[] {
    return this.#sides;
  }

  set sides(value: readonly Side[]) {
    this.#sides = value;
    if (this.isConnected) this.#render();
  }

  get plan(): readonly BracketMatch[] {
    return this.#plan;
  }

  set plan(value: readonly BracketMatch[]) {
    const undecided = new Set(
      this.#plan.filter((match) => match.winner === undefined).map((match) => match.id),
    );
    this.#plan = value;
    if (!this.isConnected) return;
    this.#render();
    for (const match of value)
      if (match.winner !== undefined && undecided.has(match.id)) this.#slash(match.id);
  }

  get picks(): Picks {
    return this.#picks;
  }

  set picks(value: Picks) {
    this.#picks = value;
    if (this.isConnected) this.#render();
  }

  get #show(): Show {
    const show = this.getAttribute("show");
    return show === "winners" || show === "losers" ? show : "all";
  }

  #render(): void {
    this.#stopDraw();
    const predict = this.hasAttribute("predict");
    const filled = fillBracket(this.#plan, predict ? this.#picks : undefined);
    if (!filled.length) {
      this.#count.textContent = "";
      this.#view.clear(el("p", "empty", "No bracket yet."));
      return;
    }
    const height = predict ? pickHeight : card.height;
    const layoutAt = (tall: number) => layOut(filled, { show: this.#show, height: tall });
    const layout = layoutAt(height);
    const last = lastOf(filled);
    const champion = last ? winnerOf(last) : null;
    const stage = el("div", "stage");
    stage.style.inlineSize = `${layout.width}px`;
    stage.style.setProperty("--match-height", `${height}px`);
    stage.style.blockSize = `${layout.height}px`;
    const links = this.#links(layout, filled, champion);
    const rounds = this.#rounds(layout, filled, last);
    stage.append(links, ...rounds.map(({ section }) => section));

    // A pick or a result redraws the bracket under what has the focus: it goes back there.
    const focused = this.#root.activeElement?.getAttribute("data-key");
    this.#traced = undefined;
    const start = this.#start(filled, layout, last);
    const lines = this.#paths.map(({ element }) => element);
    this.#view.fill({
      layout,
      height,
      layoutAt,
      lines,
      stage,
      rounds,
      cards: this.#cards,
      start,
    });
    if (focused) this.#refocus(focused);
    this.#scroll.setAttribute("role", "group");
    this.#scroll.setAttribute("aria-label", this.getAttribute("label") ?? "Bracket");
    if (!this.#placed) this.#drawChampion(links);
    this.#placed = true;
    this.#tally(filled, 0);
  }

  /** A list of matches per round, under its name. */
  #rounds(
    layout: Layout,
    plan: readonly BracketMatch[],
    last: BracketMatch | undefined,
  ): Drawing["rounds"] {
    const matches = new Map(plan.map((match) => [match.id, match]));
    const sides = byId(this.#sides);
    const predict = this.hasAttribute("predict");
    const me = this.getAttribute("me");
    this.#cards = new Map();
    return layout.headings.map((round) => {
      const played = round.matches.flatMap((id) => matches.get(id) ?? []);
      const facts = sharedFacts(played);
      const heading = el(
        "h3",
        "round",
        el("span", "text", round.text),
        facts ? el("span", "facts", facts) : null,
      );
      place(heading, round);
      const list = el("ul");
      for (const match of played) {
        const pick = this.#picks.get(match.id);
        const filled: Filled = { match, sides, pick, last: match === last, shared: facts, me };
        const drawn = matchCard(filled, predict ? (side) => this.#pick(match.id, side) : undefined);
        place(drawn, layout.places.get(match.id));
        this.#cards.set(match.id, drawn);
        list.append(drawn);
      }
      return { round, heading, section: el("section", "", heading, list) };
    });
  }

  #links(layout: Layout, matches: readonly BracketMatch[], champion: Id | null): SVGSVGElement {
    const svg = draw("svg", { class: "links", width: layout.width, height: layout.height });
    svg.setAttribute("aria-hidden", "true");
    const from = new Map(matches.map((match) => [match.id, match]));
    this.#paths = layout.links.map((link) => {
      const match = from.get(link.from);
      const side = match ? winnerOf(match) : null;
      const element = draw("path", { d: link.path, pathLength: 1 });
      if (side !== null) element.classList.add("played");
      if (side !== null && side === champion) element.classList.add("champion");
      return { element, side };
    });
    // The brighter lines go last, over the others where they share a stretch.
    const order = ({ element }: { element: SVGPathElement }) => element.classList.length;
    svg.append(
      ...this.#paths.toSorted((a, b) => order(a) - order(b)).map(({ element }) => element),
    );
    return svg;
  }

  #pick(match: Id, side: Id): void {
    const before = new Map(this.#picks).set(match, side).size;
    this.#picks = pickWinner(this.#plan, this.#picks, match, side);
    this.#render();
    this.#tally(fillBracket(this.#plan, this.#picks), before - this.#picks.size);
    this.dispatchEvent(
      new CustomEvent<PickDetail>("pick", {
        bubbles: true,
        composed: true,
        detail: { match, side, picks: this.#picks },
      }),
    );
  }

  /** While predicting: how many are picked, and how many later picks the last one took away. */
  #tally(plan: readonly BracketMatch[], cleared: number): void {
    const open = plan.filter(
      (match) => match.winner === undefined && (!match.decider || match.sides[0] !== null),
    );
    this.#count.hidden = !this.hasAttribute("predict") || !open.length;
    const picked = open.filter((match) => winnerOf(match, this.#picks) !== null).length;
    const gone = cleared ? `, ${cleared} later ${cleared === 1 ? "pick" : "picks"} cleared` : "";
    this.#count.textContent = `${picked} of ${open.length} picked${gone}`;
  }

  /** Focuses what `key` names, or else what's left of its match: a decided one has no buttons. */
  #refocus(key: string): void {
    const keyed = [...this.#scroll.querySelectorAll<HTMLElement>("[data-key]")];
    const match = key.slice(0, key.lastIndexOf(":") + 1);
    const target =
      keyed.find(({ dataset }) => dataset.key === key) ??
      keyed.find(({ dataset }) => dataset.key?.startsWith(match));
    (target ?? this.#scroll).focus({ preventScroll: true });
  }

  /** Lights up a side's matches and the lines between them, or none. */
  #trace(side: string | undefined): void {
    if (side === this.#traced) return;
    this.#traced = side;
    for (const row of this.#scroll.querySelectorAll<HTMLElement>(".side"))
      row.classList.toggle("traced", side !== undefined && row.dataset.side === side);
    for (const { element, side: winner } of this.#paths)
      element.classList.toggle("traced", side !== undefined && String(winner) === side);
  }

  #slash(match: Id): void {
    const card = this.#cards.get(match);
    if (!card) return;
    const line = el("div", "line");
    const cut = el("div", "cut", line);
    cut.setAttribute("aria-hidden", "true");
    card.append(cut);
    playClass(line, "play");
  }

  #drawChampion(links: SVGSVGElement): void {
    if (!motionAllowed() || !links.querySelector(".champion")) return;
    this.#stopDraw = whenSeen(this, () => links.classList.add("draw"));
  }

  /**
   * Where to start: the viewer's own next match, else what's live, else what can be played, or the
   * final once everything is decided.
   */
  #start(matches: readonly BracketMatch[], layout: Layout, last: BracketMatch | undefined): Id[] {
    const me = this.getAttribute("me");
    const shown = matches.filter((match) => layout.places.has(match.id));
    const open = shown.filter((match) => match.winner === undefined);
    const ready = open.filter((match) => !match.sides.includes(null));
    const best = [
      open.filter((match) => match.sides.some((side) => side !== null && String(side) === me)),
      ready.filter((match) => match.live),
      ready,
      open.length ? [] : shown.filter((match) => match === last),
    ].find((some) => some.length);
    return (best ?? []).map(({ id }) => id);
  }
}

/** A match whose sides are buttons is taller, so each is a tap target of 40px. */
const pickHeight = 83;

/** The match that makes the champion: the final, or the decider when there is one. */
function lastOf(plan: readonly BracketMatch[]): BracketMatch | undefined {
  const decider = plan.find((match) => match.decider && match.sides[0] !== null);
  const final = plan.find((match) => match.part === "final" && !match.decider);
  if (decider ?? final) return decider ?? final;
  const winners = plan.filter((match) => match.part === "winners");
  return winners.toSorted((a, b) => a.round - b.round).at(-1);
}

function place(element: HTMLElement, at: Place | undefined): void {
  if (!at) return;
  element.style.left = `${at.x}px`;
  element.style.top = `${at.y}px`;
}

const sideAt = (event: Event): string | undefined => {
  const target = event.target as HTMLElement;
  // The match's link lies over its rows, so the row is found by where the pointer is.
  const rows = [...(target.closest(".match")?.querySelectorAll<HTMLElement>(".side") ?? [])];
  const y = (event as PointerEvent).clientY;
  return rows.find((row) => {
    const box = row.getBoundingClientRect();
    return y >= box.top && y <= box.bottom;
  })?.dataset.side;
};

defineElement("gb-bracket", GbBracket);
