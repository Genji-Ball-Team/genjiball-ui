import type { Side } from "./bracket-plan.js";
import { defineElement, upgradeProperties } from "./define.js";
import { cup, el, nameOf } from "./tourney-parts.js";

const styles = `:host { display: block; container-type: inline-size; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
ol { display: grid; grid-template-columns: 1fr 1.15fr 1fr; align-items: end; gap: 6px; margin: 0; padding: 0; list-style: none; }
li { display: grid; gap: 12px; min-inline-size: 0; text-align: center; }
/* First is in the middle, second on its left, as on a real one; the list still reads 1, 2, 3. */
li:nth-child(1) { order: 2; }
li:nth-child(2) { order: 1; }
li:nth-child(3) { order: 3; }
.who { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 3px; min-inline-size: 0; padding-inline: 4px; }
.name {
  max-inline-size: 100%; color: var(--fg); font-size: var(--title-size); font-weight: var(--title-weight); font-stretch: var(--title-width);
  line-height: 1.15; overflow-wrap: anywhere; text-decoration: none;
}
a.name:hover { text-decoration: underline; text-underline-offset: 0.18em; }
a:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 2px; }
.players { max-inline-size: 100%; overflow-wrap: anywhere; color: var(--muted); font-size: var(--small-size); line-height: 1.35; }
.step {
  display: grid; justify-content: center; align-content: start; padding-block-start: 10px; block-size: 56px;
  border: 1px solid var(--line); border-block-end: 0; border-radius: var(--r) var(--r) 0 0; background: linear-gradient(var(--raised), var(--panel));
  color: var(--soft); font-size: var(--heading-size); font-weight: var(--display-weight); font-stretch: var(--display-width); line-height: 1;
}
li:nth-child(2) .step { block-size: 84px; }
li:nth-child(1) .step { block-size: 124px; padding-block-start: 14px; border-block-start: 2px solid var(--gold); color: var(--gold); font-size: var(--display-size); }
li:nth-child(1) .name { color: var(--gold); font-size: var(--heading-size); font-weight: var(--heading-weight); font-stretch: var(--heading-width); }
.cup { display: block; inline-size: 34px; block-size: 34px; margin-block-end: 5px; color: var(--gold); }
.cup svg { display: block; inline-size: 100%; block-size: 100%; }
.empty { margin: 0; color: var(--muted); }

/* One line: the winner, then second and third. */
:host([compact]) ol { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 18px; }
:host([compact]) li { display: flex; align-items: baseline; gap: 7px; order: 0; text-align: start; }
:host([compact]) .who { display: block; padding: 0; }
:host([compact]) .step { all: unset; color: var(--muted); font-size: var(--small-size); font-variant-numeric: tabular-nums; }
:host([compact]) .name { font-size: var(--compact-size); font-weight: 400; font-stretch: 100%; color: var(--soft); }
:host([compact]) li:nth-child(1) .name { color: var(--gold); font-size: var(--compact-size); font-weight: 700; font-stretch: 100%; }
:host([compact]) .cup { align-self: center; inline-size: 18px; block-size: 18px; margin: 0; }`;

/**
 * `<gb-podium>`: who came first, second and third (brand.md, Tournaments). Set `places` to the sides,
 * best first. The winner is gold with the cup.
 *
 * - A team shows its players under its name.
 * - `compact`: one line, for a list of past tournaments.
 */
export class GbPodium extends HTMLElement {
  static readonly observedAttributes = ["compact"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #body = el("div");
  #places: readonly Side[] = [];

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#root.append(style, this.#body);
    upgradeProperties(this, ["places"]);
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }

  get places(): readonly Side[] {
    return this.#places;
  }

  set places(value: readonly Side[]) {
    this.#places = value;
    this.#render();
  }

  #render(): void {
    if (!this.isConnected) return;
    const compact = this.hasAttribute("compact");
    if (!this.#places.length) {
      this.#body.replaceChildren(el("p", "empty", "No results yet."));
      return;
    }
    const list = el("ol");
    for (const [at, side] of this.#places.slice(0, 3).entries()) {
      const team = (side.members?.length ?? 0) > 1 && !compact;
      const players = team ? side.members?.map((member) => member.name).join(", ") : undefined;
      const who = el(
        "div",
        "who",
        nameOf(side, "name"),
        players ? el("span", "players", players) : null,
      );
      const step = el("span", "step", String(at + 1));
      if (compact) list.append(el("li", "", at === 0 ? cup() : step, who));
      else {
        if (at === 0) who.prepend(cup());
        list.append(el("li", "", who, step));
      }
    }
    this.#body.replaceChildren(list);
  }
}

defineElement("gb-podium", GbPodium);
