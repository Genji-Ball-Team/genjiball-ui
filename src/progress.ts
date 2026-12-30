import { defineElement, upgradeProperties } from "./define.js";
import { motionAllowed, whenSeen } from "./motion.js";
import { type Tier, tierRules, tiers } from "./tiers.js";

// Ten steps with the blade's angle between them, so the length reads as a number at a glance. The
// colour builds up to the tip, where it's brightest: that's the end that moves.
const styles = `:host {
  --gb-fill: var(--soft);
  display: block; position: relative; block-size: 10px; border-radius: 3px; background: var(--border); overflow: hidden;
  mask-image: repeating-linear-gradient(104deg, #000 0 calc(10% - 3px), transparent calc(10% - 3px) 10%);
}
:host([hidden]) { display: none; }
${tierRules((tier) => `:host([tier="${tier}"])`, "--gb-fill")}
.fill {
  block-size: 100%; inline-size: calc(var(--share, 0) * 100%);
  background: linear-gradient(90deg, color-mix(in oklab, var(--gb-fill) 45%, var(--border)), var(--gb-fill) 85%, color-mix(in oklab, var(--gb-fill) 60%, var(--fg)));
  transition: inline-size var(--draw-duration) var(--move-ease);
}
.fill.wait { inline-size: 0; }
@media (prefers-reduced-motion: reduce) { .fill { transition: none; } }`;

/**
 * `<gb-progress label="Rating to Champion" min="2100" max="2300" value="2249" tier="ascendant">`: how
 * far something is between two numbers (brand.md, Progress).
 *
 * - `value`, `min` (0 by default) and `max` (1 by default): the bar fills from `min` to `max`, and
 *   stops at its ends.
 * - `tier`: fills it in a rank tier's colour; `muted` without one.
 * - `label`: what it measures, for screen readers. Say the number in text next to the bar as well.
 *
 * It fills up when it first comes into view, and moves to a new value after that.
 */
export class GbProgress extends HTMLElement {
  static readonly observedAttributes = ["value", "min", "max", "label"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #fill = document.createElement("div");
  #labelled = false;
  #stopWaiting: (() => void) | undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#fill.className = "fill";
    this.#fill.setAttribute("part", "fill");
    this.#root.append(style, this.#fill);
    upgradeProperties(this, ["value", "min", "max"]);
  }

  connectedCallback(): void {
    // A meter, not a progress bar: it measures something, nothing is loading.
    this.setAttribute("role", "meter");
    this.#render();
    if (!motionAllowed()) return;
    this.#fill.classList.add("wait");
    this.#stopWaiting = whenSeen(this, () => this.#fill.classList.remove("wait"));
  }

  disconnectedCallback(): void {
    this.#stopWaiting?.();
    this.#fill.classList.remove("wait");
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#render();
  }

  get value(): number {
    return this.#number("value", this.min);
  }

  set value(value: number) {
    this.setAttribute("value", String(value));
  }

  get min(): number {
    return this.#number("min", 0);
  }

  set min(value: number) {
    this.setAttribute("min", String(value));
  }

  get max(): number {
    return this.#number("max", 1);
  }

  set max(value: number) {
    this.setAttribute("max", String(value));
  }

  get tier(): Tier | undefined {
    return tiers.find((tier) => tier === this.getAttribute("tier"));
  }

  #number(name: string, fallback: number): number {
    const text = this.getAttribute(name);
    const value = text === null || text.trim() === "" ? Number.NaN : Number(text);
    return Number.isFinite(value) ? value : fallback;
  }

  #render(): void {
    const { min, max } = this;
    const value = Math.min(Math.max(this.value, min), Math.max(min, max));
    const share = max > min ? (value - min) / (max - min) : 0;
    this.#fill.style.setProperty("--share", share.toFixed(4));
    this.setAttribute("aria-valuemin", String(min));
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    const label = this.getAttribute("label");
    if (label) {
      this.setAttribute("aria-label", label);
      this.#labelled = true;
    } else if (this.#labelled) {
      // Only the name it gave itself, never the page's own.
      this.removeAttribute("aria-label");
      this.#labelled = false;
    }
  }
}

defineElement("gb-progress", GbProgress);
