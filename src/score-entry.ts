import { type BracketMatch, type Side, seriesWinner } from "./bracket-plan.js";
import "./button.js";
import { defineElement, upgradeProperties } from "./define.js";
import { byId, el, styleOf } from "./tourney-parts.js";

const styles = `:host { display: block; max-inline-size: 420px; font-variant-numeric: tabular-nums; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
form { display: grid; gap: 14px; }
.grid { display: grid; grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr); align-items: center; gap: 8px 10px; }
.head { align-self: end; min-inline-size: 0; font-size: var(--compact-size); font-weight: 650; line-height: 1.2; text-align: center; overflow-wrap: anywhere; }
.head.won { color: var(--up); }
.game { color: var(--muted); font-size: var(--small-size); white-space: nowrap; }
input {
  inline-size: 100%; min-inline-size: 0; block-size: 40px; margin: 0; padding: 0 8px; border: 1px solid var(--control-border); border-radius: var(--r);
  background: var(--raised); color: var(--fg); font: inherit; font-size: var(--title-size); font-weight: 600; text-align: center; appearance: textfield;
}
input::-webkit-inner-spin-button, input::-webkit-outer-spin-button { appearance: none; margin: 0; }
input:hover { border-color: var(--muted); }
input:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
input.more { background: var(--key); }
[aria-invalid="true"] { border-color: var(--down); }
fieldset { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin: 0; padding: 12px 0 0; border: 0; border-block-start: 1px solid var(--line); font-size: var(--compact-size); }
legend { float: inline-start; padding: 0; color: var(--muted); font-size: var(--small-size); }
label { display: inline-flex; align-items: center; gap: 7px; min-block-size: 28px; cursor: pointer; }
input[type="checkbox"] { flex: none; appearance: none; inline-size: 18px; block-size: 18px; padding: 0; border-radius: var(--r-chip); cursor: pointer; }
input[type="checkbox"]:checked { border: 5px solid var(--green); background: var(--bg); }
footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.status { margin: 0; color: var(--soft); font-size: var(--compact-size); }
.status.wrong { color: var(--down); }
@media (pointer: coarse) { label { min-block-size: 40px; } }`;

export interface ScoreDetail {
  match: BracketMatch["id"];
  games: [number, number][];
  winner: 0 | 1;
  /** The loser gave the match up. */
  forfeit: boolean;
}

/**
 * `<gb-score-entry>`: where staff enter a match's result, game by game (brand.md, Tournaments). Set
 * `match` and `sides`, as for `<gb-bracket>`.
 *
 * - It asks for the next game until one side has won more than half of `match.bestOf`, so a 2–0
 *   never shows a third.
 * - Ticking a side under "Gave up" makes the other the winner, whatever was played.
 * - Saving fires `save` (`detail`: {@link ScoreDetail}); the app sends it and sets `busy` meanwhile.
 *   Nobody can save a match that isn't decided.
 */
export class GbScoreEntry extends HTMLElement {
  static readonly observedAttributes = ["busy"];

  readonly #root = this.attachShadow({ mode: "open", delegatesFocus: true });
  readonly #form = el("form");
  readonly #grid = el("div", "grid");
  readonly #heads = [el("span", "head"), el("span", "head")] as const;
  readonly #gaveUp = [checkbox(), checkbox()] as const;
  readonly #names = [el("span"), el("span")] as const;
  readonly #status = el("p", "status");
  readonly #save = document.createElement("gb-button");
  #rows: { label: HTMLElement; inputs: [HTMLInputElement, HTMLInputElement] }[] = [];
  #match: BracketMatch | undefined;
  #sides: readonly Side[] = [];

  constructor() {
    super();
    this.#save.textContent = "Save result";
    this.#save.setAttribute("variant", "primary");
    this.#save.setAttribute("type", "submit");
    this.#status.setAttribute("role", "status");
    const gaveUp = this.#gaveUp.map((box, at) => el("label", "", box, this.#names[at] ?? null));
    this.#form.append(
      this.#grid,
      el("fieldset", "", el("legend", "", "Gave up"), ...gaveUp),
      el("footer", "", this.#status, this.#save),
    );
    this.#form.addEventListener("input", (event) => this.#onInput(event));
    this.#form.addEventListener("submit", (event) => this.#onSubmit(event));
    this.#root.append(styleOf(styles), this.#form);
    upgradeProperties(this, ["match", "sides"]);
  }

  connectedCallback(): void {
    this.#reset();
  }

  attributeChangedCallback(): void {
    this.#save.toggleAttribute("busy", this.hasAttribute("busy"));
  }

  get match(): BracketMatch | undefined {
    return this.#match;
  }

  set match(value: BracketMatch | undefined) {
    this.#match = value;
    this.#reset();
  }

  get sides(): readonly Side[] {
    return this.#sides;
  }

  set sides(value: readonly Side[]) {
    this.#sides = value;
    this.#reset();
  }

  get #bestOf(): number {
    return this.#match?.bestOf ?? 1;
  }

  /** Starts over from what the match has. */
  #reset(): void {
    const match = this.#match;
    if (!this.isConnected || !match) return;
    const sides = byId(this.#sides);
    for (const at of [0, 1] as const) {
      const id = match.sides[at];
      const name = (id === null ? undefined : sides.get(id)?.name) ?? "To be decided";
      this.#heads[at].textContent = name;
      this.#names[at].textContent = name;
      this.#gaveUp[at].checked = match.forfeit === true && match.winner === 1 - at;
    }
    this.#rows = [];
    this.#grid.replaceChildren(el("span"), ...this.#heads);
    for (const [home, away] of match.games ?? []) this.#addRow(String(home), String(away));
    this.#update();
  }

  #addRow(home = "", away = ""): void {
    const number = this.#rows.length + 1;
    const input = (at: 0 | 1, value: string) => {
      const box = el("input");
      box.type = "number";
      box.min = "0";
      box.inputMode = "numeric";
      box.autocomplete = "off";
      box.value = value;
      box.setAttribute("aria-label", `Game ${number}, ${this.#heads[at].textContent}`);
      return box;
    };
    const label = el("span", "game", this.#bestOf > 1 ? `Game ${number}` : "Score");
    const row = {
      label,
      inputs: [input(0, home), input(1, away)] as [HTMLInputElement, HTMLInputElement],
    };
    this.#rows.push(row);
    this.#grid.append(label, ...row.inputs);
  }

  #onInput(event: Event): void {
    // Only one of them can give up.
    this.#gaveUp.forEach((box, at) => {
      const other = this.#gaveUp[at === 0 ? 1 : 0];
      if (event.target === box && box.checked) other.checked = false;
    });
    this.#update();
  }

  /** The games with both scores in, up to the first that isn't finished. */
  #games(): [number, number][] {
    const games: [number, number][] = [];
    for (const { inputs } of this.#rows) {
      const [home, away] = inputs.map(({ value }) => (value.trim() ? Number(value) : Number.NaN));
      if (!isPoints(home) || !isPoints(away)) break;
      games.push([home, away]);
    }
    return games;
  }

  #winner(games: readonly [number, number][]): 0 | 1 | undefined {
    if (this.#gaveUp[0].checked) return 1;
    if (this.#gaveUp[1].checked) return 0;
    return seriesWinner(games, this.#bestOf);
  }

  /** Shows a row per game there can be, who's ahead in each, and what's still missing. */
  #update(): void {
    let games = this.#games();
    const decided = seriesWinner(games, this.#bestOf) !== undefined;
    // A corrected score can end the match earlier: the empty rows after it go, never a filled one.
    const wanted = decided ? games.length : Math.min(games.length + 1, this.#bestOf);
    while (this.#rows.length > wanted && isEmpty(this.#rows.at(-1))) {
      const row = this.#rows.pop();
      for (const part of row ? [row.label, ...row.inputs] : []) part.remove();
    }
    while (this.#rows.length < wanted) this.#addRow();
    games = this.#games();
    this.#rows.forEach(({ inputs }, at) => {
      const [home, away] = games[at] ?? [0, 0];
      const draw = games[at] !== undefined && home === away;
      inputs[0].classList.toggle("more", home > away);
      inputs[1].classList.toggle("more", away > home);
      for (const input of inputs) input.setAttribute("aria-invalid", String(draw));
    });
    const winner = this.#winner(games);
    this.#heads.forEach((head, at) => head.classList.toggle("won", winner === at));
    this.#say(games, winner);
    this.#save.toggleAttribute("disabled", winner === undefined || this.#problem(games) !== "");
  }

  #problem(games: readonly [number, number][]): string {
    const draw = games.findIndex(([home, away]) => home === away);
    if (draw >= 0) return `Game ${draw + 1} can't end level.`;
    const last = this.#rows.length > games.length ? this.#rows.at(-1) : undefined;
    const ended = seriesWinner(games.slice(0, -1), this.#bestOf) !== undefined;
    if (ended || (last && !isEmpty(last) && seriesWinner(games, this.#bestOf) !== undefined))
      return "There are games after the match was won.";
    return "";
  }

  #say(games: readonly [number, number][], winner: 0 | 1 | undefined): void {
    const problem = this.#problem(games);
    this.#status.classList.toggle("wrong", problem !== "");
    if (problem) {
      this.#status.textContent = `⚠ ${problem}`;
      return;
    }
    if (winner === undefined) {
      this.#status.textContent =
        this.#bestOf > 1 ? `First to ${Math.floor(this.#bestOf / 2) + 1}` : "";
      return;
    }
    const won = (at: 0 | 1) => games.filter((game) => game[at] > game[at === 0 ? 1 : 0]).length;
    const forfeit = this.#gaveUp.some((box) => box.checked);
    const other = winner === 0 ? 1 : 0;
    const score = this.#bestOf > 1 ? ` ${won(winner)}–${won(other)}` : "";
    this.#status.textContent = `${this.#heads[winner].textContent} wins${forfeit ? "" : score}`;
  }

  #onSubmit(event: Event): void {
    event.preventDefault();
    const games = this.#games();
    const winner = this.#winner(games);
    if (!this.#match || winner === undefined || this.#problem(games) || this.hasAttribute("busy"))
      return;
    const forfeit = this.#gaveUp.some((box) => box.checked);
    this.dispatchEvent(
      new CustomEvent<ScoreDetail>("save", {
        bubbles: true,
        composed: true,
        detail: { match: this.#match.id, games, winner, forfeit },
      }),
    );
  }
}

function checkbox(): HTMLInputElement {
  const box = el("input");
  box.type = "checkbox";
  return box;
}

const isPoints = (value: number | undefined): value is number =>
  value !== undefined && Number.isInteger(value) && value >= 0;

const isEmpty = (row: { inputs: [HTMLInputElement, HTMLInputElement] } | undefined): boolean =>
  row !== undefined && row.inputs.every((input) => input.value.trim() === "");

defineElement("gb-score-entry", GbScoreEntry);
