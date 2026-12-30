import type { Heading } from "./bracket-layout.js";
import { el } from "./tourney-parts.js";

/** The room over the names once they stay at the top. */
export const headPad = 10;

/**
 * The round names that stay at the top of the screen while the matches under them scroll by. A plain
 * sticky heading can't: it would stick to the box that scrolls sideways, not to the page. So these are
 * copies in a sticky bar over that box, which follow its sideways scroll and take over from the real
 * ones as those leave the screen.
 */
export class BracketHeads {
  readonly #names = el("div", "names");
  readonly #view = el("div", "view", this.#names);
  readonly #bar = el("div", "bar", this.#view);
  readonly element = el("div", "heads", this.#bar);
  #rounds: { round: Heading; copy: HTMLElement }[] = [];

  constructor() {
    this.element.setAttribute("aria-hidden", "true");
    this.#bar.hidden = true;
  }

  /** The rounds, each with its real heading. */
  fill(rounds: readonly { round: Heading; heading: HTMLElement }[]): void {
    this.#rounds = rounds.map(({ round, heading }) => {
      const copy = el("div", "round");
      copy.append(...heading.cloneNode(true).childNodes);
      copy.style.left = `${round.x}px`;
      return { round, copy };
    });
    this.#names.replaceChildren(...this.#rounds.map(({ copy }) => copy));
  }

  /** Shows the names of the rounds that `scroll`, zoomed by `zoom`, has at the top of the screen now; none at 0. */
  follow(scroll: HTMLElement, zoom: number): void {
    const top = this.element.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
    const line = zoom ? top / zoom : 0;
    let any = false;
    for (const { round, copy } of this.#rounds) {
      copy.hidden = line <= round.y || line >= round.until;
      any ||= !copy.hidden;
    }
    this.#bar.hidden = !any;
    if (!any) return;
    this.#names.style.transform = `translateX(${-scroll.scrollLeft}px) scale(${zoom})`;
    for (const name of ["more-start", "more-end"])
      this.#view.classList.toggle(name, scroll.classList.contains(name));
  }
}
