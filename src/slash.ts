import { defineElement } from "./define.js";
import { playClass } from "./motion.js";
import { slashStyles } from "./slash-styles.js";

const styles = `:host { display: block; position: relative; border-radius: var(--r); }
:host([hidden]) { display: none; }
${slashStyles}`;

/**
 * `<gb-slash>…</gb-slash>`: the blade slash, brand.md's one signature move. A thin green line cuts
 * across its content once and fades, when something just changed in front of you: a rating update,
 * a rank-up, a match result.
 *
 * - It plays when a `<gb-count>` inside it starts counting, or on `play()`. Never on its own, never
 *   on page load, never on a loop.
 * - Off under reduced motion and on a page in the background.
 * - It's a block with the 6px radius, so wrap the panel or tile that changed; the line is cut to
 *   the box. Decorative only: screen readers notice nothing.
 */
export class GbSlash extends HTMLElement {
  readonly #root = this.attachShadow({ mode: "open" });
  readonly #line = document.createElement("div");

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    const cut = document.createElement("div");
    cut.className = "cut";
    cut.setAttribute("aria-hidden", "true");
    this.#line.className = "line";
    this.#line.setAttribute("part", "line");
    cut.append(this.#line);
    this.#root.append(style, document.createElement("slot"), cut);
    this.addEventListener("count", () => this.play());
  }

  /** Plays the slash once, restarting it if it's still playing. */
  play(): void {
    playClass(this.#line, "play");
  }
}

defineElement("gb-slash", GbSlash);
