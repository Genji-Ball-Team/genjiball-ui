import { BracketHeads } from "./bracket-heads.js";
import { type Heading, type Layout, card } from "./bracket-layout.js";
import type { Id } from "./bracket-plan.js";
import "./button.js";
import { durationMs, motionAllowed, slideMarker } from "./motion.js";
import "./segmented.js";
import type { GbSegmented } from "./segmented.js";
import { tokens } from "./tokens.js";
import { el } from "./tourney-parts.js";

/** What the view shows: the drawing, and each round's own part of it. */
export interface Drawing {
  layout: Layout;
  /** How tall a match is in it. */
  height: number;
  /** The same bracket with matches of another height. */
  layoutAt: (height: number) => Layout;
  /** The lines, in the order of `layout.links`. */
  lines: readonly SVGPathElement[];
  /** The bracket itself, `layout` pixels large. */
  stage: HTMLElement;
  /** In the order of `layout.headings`. */
  rounds: readonly { round: Heading; heading: HTMLElement; section: HTMLElement }[];
  cards: ReadonlyMap<Id, HTMLElement>;
  /** The matches it opens on: the first round of these. */
  start: readonly Id[];
}

/** Narrower than this, one round at a time is easier to read than the bracket. */
const narrowUnder = 640;
/** Zoomed out further than this it's a map: only names, and a tap goes there. */
const mapUnder = 0.5;
const maxZoom = 1.25;
/** However far out, a row keeps the height on the screen for a name that can be read. */
const minRow = 15;

/**
 * How a bracket larger than its box is looked at. On a wide page that's the bracket, scrolled sideways
 * or zoomed out to fit. On a phone it's one round at a time, as a list to swipe through, or the whole
 * bracket as a map that zooms with two fingers or a tap.
 */
export class BracketView {
  readonly scroll = el("div", "scroll");
  readonly #frame = el("div", "frame");
  readonly #heads = new BracketHeads();
  readonly #names = el("div", "picker");
  readonly #switch = viewSwitch();
  readonly #zoomer = document.createElement("gb-button");
  /** For the row over the bracket. */
  readonly tools = el("div", "tools", this.#switch, this.#zoomer);
  /** The round names (sticky), and the bracket under them. */
  readonly elements = [this.#names, this.#heads.element, this.scroll];
  #drawing: Drawing | undefined;
  #mode: "rounds" | "bracket" | undefined;
  #at = 0;
  #zoom = 1;
  #height = 0;
  #pinch: { apart: number; zoom: number } | undefined;
  #size: ResizeObserver | undefined;

  constructor(readonly host: HTMLElement) {
    this.scroll.append(this.#frame);
    this.#names.setAttribute("role", "group");
    this.#names.setAttribute("aria-label", "Rounds");
    this.#zoomer.addEventListener("click", () => this.#toggleZoom());
    this.#switch.addEventListener("change", (event) => {
      event.stopPropagation();
      this.#arrange();
    });
    this.scroll.addEventListener("scroll", () => this.#moved(), { passive: true });
    this.scroll.addEventListener("focusin", ({ target }) => this.#reveal(target as HTMLElement));
    this.scroll.addEventListener("click", (event) => this.#tapMap(event), { capture: true });
    this.scroll.addEventListener("touchstart", (event) => this.#pinched(event), { passive: true });
    this.scroll.addEventListener("touchmove", (event) => this.#pinched(event), { passive: false });
  }

  connect(): void {
    // Whatever scrolls it: the page, or a box it's in.
    document.addEventListener("scroll", this.#follow, { capture: true, passive: true });
    if (typeof ResizeObserver === "undefined") return;
    this.#size = new ResizeObserver(() => this.#arrange());
    this.#size.observe(this.host);
  }

  disconnect(): void {
    document.removeEventListener("scroll", this.#follow, { capture: true });
    this.#size?.disconnect();
  }

  /** Shows a new drawing, where the last one was looked at. */
  fill(drawing: Drawing): void {
    this.#drawing = drawing;
    this.#height = drawing.height;
    this.#frame.replaceChildren(drawing.stage);
    this.#heads.fill(drawing.rounds);
    const names = drawing.rounds.map(({ round }, i) => {
      const button = el("button", "", round.text);
      button.type = "button";
      button.addEventListener("click", () => this.#toRound(i));
      return button;
    });
    this.#names.replaceChildren(...names);
    this.#at = Math.min(this.#at, names.length - 1);
    this.#arrange();
    this.#mark();
  }

  /** Nothing to look at but `message`. */
  clear(message: HTMLElement): void {
    this.#drawing = undefined;
    this.#mode = undefined;
    this.#heads.fill([]);
    this.#frame.removeAttribute("style");
    this.#frame.replaceChildren(message);
    this.scroll.style.blockSize = "";
    this.scroll.className = "scroll";
    this.#names.hidden = this.tools.hidden = true;
  }

  get #width(): number {
    return this.scroll.clientWidth;
  }

  /** The zoom at which all of it fits across. */
  get #fit(): number {
    return Math.min(1, this.#width / (this.#drawing?.layout.width || this.#width || 1));
  }

  /** All of it is in view, or as good as. */
  get #whole(): boolean {
    return this.#zoom < Math.min(1, this.#fit * 1.1);
  }

  /** Picks the view that suits the room there is, and lays the drawing out for it. */
  #arrange(): void {
    if (!this.#drawing) return;
    const cut = !this.host.hasAttribute("full") && this.#width > 0 && this.#fit < 1;
    const narrow = cut && this.#width < narrowUnder;
    const mode = narrow && this.#switch.value === "rounds" ? "rounds" : "bracket";
    const changed = mode !== this.#mode;
    const first = this.#mode === undefined;
    this.#mode = mode;
    this.tools.hidden = !cut;
    this.#switch.hidden = !narrow;
    this.#zoomer.hidden = mode === "rounds";
    this.#names.hidden = mode !== "rounds";
    this.scroll.classList.toggle("rounds", mode === "rounds");
    if (first) this.#at = this.#startRound();
    if (mode === "rounds") {
      this.#unzoom();
      this.scroll.scrollLeft = this.#at * this.#width;
    } else {
      this.scroll.style.blockSize = "";
      // On a phone the bracket opens as a whole: up close it's what the rounds are for.
      if (changed) this.#setZoom(narrow ? this.#fit : 1);
      else this.#setZoom(cut ? Math.max(this.#zoom, this.#fit) : 1);
      if (changed) this.#toStart();
    }
    this.#moved();
  }

  /** In rounds the drawing's own size and zoom don't count. */
  #unzoom(): void {
    this.#zoom = 1;
    if (this.#drawing) this.#setZoom(1);
    this.#frame.removeAttribute("style");
  }

  #startRound(): number {
    const { rounds, start } = this.#drawing as Drawing;
    return Math.max(
      0,
      rounds.findIndex(({ round }) => round.matches.some((id) => start.includes(id))),
    );
  }

  #toStart(): void {
    const { layout, start } = this.#drawing as Drawing;
    const from = start.map((id) => layout.places.get(id)?.x ?? 0);
    if (from.length) this.scroll.scrollLeft = (Math.min(...from) - card.gapX) * this.#zoom;
  }

  /** Scrolled, swiped, resized or redrawn. */
  #moved(): void {
    const { scrollLeft, clientWidth, scrollWidth } = this.scroll;
    const cut = scrollWidth > clientWidth + 1 && !this.host.hasAttribute("full");
    const fades = cut && this.#mode === "bracket";
    this.scroll.classList.toggle("more-start", fades && scrollLeft > 4);
    this.scroll.classList.toggle("more-end", fades && scrollLeft + clientWidth < scrollWidth - 4);
    // Only something to scroll is in the tab order, for the arrow keys. It can always be given the
    // focus, for when what had it is gone.
    this.scroll.tabIndex = cut ? 0 : -1;
    if (this.#mode === "rounds") this.#swiped();
    this.#follow();
  }

  readonly #follow = (): void => {
    const shown = this.#mode === "bracket" && this.#zoom >= mapUnder;
    this.#heads.follow(this.scroll, shown ? this.#zoom : 0);
  };

  // ---- One round at a time

  #toRound(index: number): void {
    const near = Math.abs(index - this.#at) === 1 && motionAllowed();
    this.scroll.scrollTo({ left: index * this.#width, behavior: near ? "smooth" : "instant" });
  }

  /** The list is as tall as the rounds in view, so a short round has no empty page under it. */
  #swiped(): void {
    const sections = this.#drawing?.rounds.map(({ section }) => section) ?? [];
    const at = this.scroll.scrollLeft / this.#width;
    const seen = sections.filter((_, i) => Math.abs(i - at) < 0.98);
    const height = Math.max(0, ...seen.map((section) => section.offsetHeight));
    this.scroll.style.blockSize = `${height}px`;
    const index = Math.min(sections.length - 1, Math.max(0, Math.round(at)));
    if (index === this.#at) return;
    const before = this.#names.children[this.#at];
    this.#at = index;
    this.#mark();
    slideMarker(before, this.#names.children[index]);
    // The next round starts at its first match, not halfway down where the last one was left.
    const covered = this.#names.getBoundingClientRect().bottom;
    if (this.scroll.getBoundingClientRect().top < covered - 1)
      this.scroll.scrollIntoView({ block: "start", behavior: "instant" });
  }

  /** Marks the round in view, and brings its name to the middle of the row. */
  #mark(): void {
    [...this.#names.children].forEach((name, i) => {
      if (i === this.#at) name.setAttribute("aria-current", "true");
      else name.removeAttribute("aria-current");
    });
    const name = this.#names.children[this.#at] as HTMLElement | undefined;
    if (name)
      this.#names.scrollLeft = name.offsetLeft - (this.#names.clientWidth - name.offsetWidth) / 2;
  }

  // ---- The whole bracket

  #setZoom(zoom: number): void {
    const { stage, height } = this.#drawing as Drawing;
    this.#zoom = zoom;
    const layout = this.#heighten(Math.max(height, (2 * minRow) / zoom));
    this.#frame.style.inlineSize = `${layout.width * zoom}px`;
    this.#frame.style.blockSize = `${layout.height * zoom}px`;
    stage.style.transform = zoom === 1 ? "" : `scale(${zoom})`;
    stage.style.setProperty("--zoom", String(zoom));
    stage.classList.toggle("out", zoom < 0.8);
    stage.classList.toggle("map", zoom < mapUnder);
    this.#zoomer.textContent = this.#whole ? "Zoom in" : "Zoom out";
  }

  /** Moves everything to where it goes with matches `height` tall. In place, under the fingers. */
  #heighten(height: number): Layout {
    const { layout, layoutAt, stage, cards, rounds, lines } = this.#drawing as Drawing;
    const next = height === (this.#drawing as Drawing).height ? layout : layoutAt(height);
    if (height === this.#height) return next;
    this.#height = height;
    stage.style.setProperty("--match-height", `${height}px`);
    stage.style.blockSize = `${next.height}px`;
    for (const [id, card] of cards) card.style.top = `${next.places.get(id)?.y ?? 0}px`;
    next.headings.forEach(({ y }, i) => {
      const heading = rounds[i]?.heading;
      if (heading) heading.style.top = `${y}px`;
    });
    next.links.forEach(({ path }, i) => lines[i]?.setAttribute("d", path));
    return next;
  }

  /** Zooms, then `settle` scrolls to what should be in view, and the bracket grows or shrinks to there. */
  #zoomTo(zoom: number, settle: () => void): void {
    const { stage } = this.#drawing as Drawing;
    const old = this.#zoom;
    const before = stage.getBoundingClientRect();
    this.#setZoom(zoom);
    this.#moved();
    settle();
    if (!motionAllowed() || typeof stage.animate !== "function") return;
    const after = stage.getBoundingClientRect();
    const from = `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${old})`;
    stage.animate([{ transform: from }, { transform: `scale(${zoom})` }], {
      duration: durationMs(tokens["move-duration"]),
      easing: tokens["move-ease"],
    });
  }

  #toggleZoom(): void {
    if (this.#whole) return this.#zoomTo(1, () => this.#toStart());
    this.#zoomTo(this.#fit, () => {
      if (this.scroll.getBoundingClientRect().top < 0) this.host.scrollIntoView({ block: "start" });
    });
  }

  /** On the map a tap goes to the match, up close, instead of opening or picking it. */
  #tapMap(event: MouseEvent): void {
    if (this.#mode !== "bracket" || this.#zoom >= mapUnder) return;
    event.preventDefault();
    event.stopPropagation();
    const match = nearest(this.#drawing?.cards.values() ?? [], event);
    if (!match) return;
    this.#zoomTo(1, () => match.scrollIntoView({ block: "center", inline: "center" }));
  }

  /** Two fingers zoom the bracket, around the point between them. */
  #pinched(event: TouchEvent): void {
    const [one, two] = event.touches;
    if (this.#mode !== "bracket" || this.tools.hidden || !one || !two) return;
    const apart = Math.hypot(one.clientX - two.clientX, one.clientY - two.clientY);
    if (event.type === "touchstart") {
      this.#pinch = { apart, zoom: this.#zoom };
      return;
    }
    if (!this.#pinch) return;
    event.preventDefault();
    const zoom = this.#pinch.zoom * (apart / this.#pinch.apart);
    const x = (one.clientX + two.clientX) / 2;
    const y = (one.clientY + two.clientY) / 2;
    const { stage } = this.#drawing as Drawing;
    const before = stage.getBoundingClientRect();
    this.#setZoom(Math.min(maxZoom, Math.max(this.#fit, zoom)));
    const after = stage.getBoundingClientRect();
    this.scroll.scrollLeft += after.left + (x - before.left) * (after.width / before.width) - x;
    window.scrollBy(0, after.top + (y - before.top) * (after.height / before.height) - y);
    this.#moved();
  }

  /**
   * Brings a row reached with the keyboard clear of the fades and the round names (its
   * `scroll-margin`): the browser leaves one alone that's already partly there. Not for the pointer,
   * or the row would move away under the click.
   */
  #reveal(row: HTMLElement): void {
    if (row === this.scroll || !row.matches(":focus-visible")) return;
    row.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function viewSwitch(): GbSegmented {
  const element = document.createElement("gb-segmented") as GbSegmented;
  element.setAttribute("label", "View");
  for (const [value, text] of [
    ["rounds", "Rounds"],
    ["bracket", "Bracket"],
  ] as const) {
    const button = el("button", "", text);
    button.value = value;
    element.append(button);
  }
  return element;
}

/** The match closest to a tap: on the map they're smaller than a finger. */
function nearest(cards: Iterable<HTMLElement>, { clientX, clientY }: MouseEvent) {
  const far = (element: HTMLElement): number => {
    const box = element.getBoundingClientRect();
    return Math.hypot((box.left + box.right) / 2 - clientX, (box.top + box.bottom) / 2 - clientY);
  };
  return [...cards].toSorted((a, b) => far(a) - far(b))[0];
}
