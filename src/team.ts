import type { Side } from "./bracket-plan.js";
import { defineElement, upgradeProperties } from "./define.js";
import { chip, el, nameOf, tierName } from "./tourney-parts.js";

const styles = `:host { display: block; border: 1px solid var(--line); border-radius: var(--r); background: var(--panel); overflow: hidden; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
header { display: flex; align-items: center; gap: 10px; min-block-size: 48px; padding: 8px 14px; border-block-end: 1px solid var(--line); }
h3 { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--title-size); font-weight: var(--title-weight); font-stretch: var(--title-width); line-height: 1.2; overflow-wrap: anywhere; }
.seed { color: var(--muted); font-size: var(--small-size); font-variant-numeric: tabular-nums; white-space: nowrap; }
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: 0.18em; }
a:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 2px; }
ul { margin: 0; padding: 0; list-style: none; font-size: var(--compact-size); }
li { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-block-size: 36px; padding-inline: 14px; color: var(--soft); }
li + li { border-block-start: 1px solid var(--line); }
.player { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.open { color: var(--muted); }
.open::before { content: ""; flex: none; inline-size: 7px; block-size: 7px; border: 1.5px dashed var(--control-border); border-radius: 50%; }
.open { justify-content: flex-start; }
::slotted(*) { margin: 10px 14px; }`;

/** More open spots than this is a mistake in the page, not a team. */
const largest = 20;

/**
 * `<gb-team size="3">`: a team with its players (brand.md, Tournaments). Set `team` to the side.
 *
 * - `size`: how many players a full team has. Spots still free show as "Open spot".
 * - Its content, a "Join" button say, goes under the players.
 */
export class GbTeam extends HTMLElement {
  static readonly observedAttributes = ["size"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #body = el("div");
  #team: Side | undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#root.append(style, this.#body, el("slot"));
    upgradeProperties(this, ["team"]);
  }

  connectedCallback(): void {
    this.#render();
  }

  attributeChangedCallback(): void {
    this.#render();
  }

  get team(): Side | undefined {
    return this.#team;
  }

  set team(value: Side | undefined) {
    this.#team = value;
    this.#render();
  }

  /** The players of a full team, at most {@link largest}: anything else that isn't a count is none. */
  get #size(): number {
    const size = Number(this.getAttribute("size"));
    return Number.isInteger(size) ? Math.min(size, largest) : 0;
  }

  #render(): void {
    const team = this.#team;
    if (!this.isConnected) return;
    if (!team) {
      this.#body.replaceChildren();
      return;
    }
    const members = team.members ?? [];
    const players = members.map((member) =>
      el(
        "li",
        "",
        nameOf(member, "player"),
        member.tier ? chip(tierName(member.tier), member.tier) : null,
      ),
    );
    const open = Math.max(0, this.#size - members.length);
    for (let i = 0; i < open; i++) players.push(el("li", "open", "Open spot"));
    const seed = team.seed === undefined ? null : el("span", "seed", `Seed ${team.seed}`);
    const region = team.region ? chip(team.region) : null;
    this.#body.replaceChildren(
      el("header", "", el("h3", "", nameOf(team, "")), region, seed),
      el("ul", "", ...players),
    );
  }
}

defineElement("gb-team", GbTeam);
