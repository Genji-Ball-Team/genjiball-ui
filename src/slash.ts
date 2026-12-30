import { defineElement } from "./define.js";
import { durationMs, motionAllowed, playClass } from "./motion.js";
import { slashStyles } from "./slash-styles.js";
import { tokens } from "./tokens.js";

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
    this.style.setProperty("--gb-slash-angle", `${cutAngle(this)}deg`);
    playClass(this.#line, "play");
  }
}

/** The logo cut's angle, or corner to corner where the box is too wide and low for it to cross. */
function cutAngle({ offsetWidth, offsetHeight }: HTMLElement): number {
  const corners = (Math.atan2(offsetHeight, offsetWidth) * 180) / Math.PI;
  return corners > 0 ? Math.min(14, Math.round(corners * 10) / 10) : 14;
}

/**
 * The slash once across something that can't sit in a `<gb-slash>`, like a table row: it lies over
 * `target` while it plays, then it's gone. `gold` when what changed is earned: a new record.
 */
export function slashAcross(target: Element, { gold = false } = {}): void {
  const { left, top, width, height } = target.getBoundingClientRect();
  if (!motionAllowed() || !width) return;
  const cut = document.createElement("gb-slash") as GbSlash;
  Object.assign(cut.style, {
    position: "absolute",
    left: `${left + window.scrollX}px`,
    top: `${top + window.scrollY}px`,
    width: `${width}px`,
    height: `${height}px`,
    pointerEvents: "none",
  });
  if (gold) cut.style.setProperty("--gb-slash", "var(--gold)");
  document.body.append(cut);
  cut.play();
  setTimeout(() => cut.remove(), durationMs(tokens["slash-duration"]) + 50);
}

defineElement("gb-slash", GbSlash);
