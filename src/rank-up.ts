import { type GbCount } from "./count.js";
import "./count.js";
import "./delta.js";
import { defineElement } from "./define.js";
import {
  bigName,
  element,
  Moment,
  momentStyles,
  momentTitle,
  playMoment,
  streaks,
} from "./moment.js";
import { motionAllowed } from "./motion.js";
import { type Tier, tierRules } from "./tiers.js";

// The moment is the logo's idea at the size of the screen: a blade cuts a name in two. The cut runs at
// 6 degrees, not the slash's 14, so it crosses a long word from its first letter to its last. Both
// halves of the old name slide off along it, and the new tier's light opens out of the gap.
const styles = `${momentStyles}
${tierRules((tier) => `[data-tier="${tier}"]`, "--tone")}
.half { color: var(--tone); visibility: hidden; }
.half.top { mask-image: linear-gradient(174deg, #000 50%, transparent 50%); }
.half.bottom { mask-image: linear-gradient(174deg, transparent 50%, #000 50%); }
.rating { position: relative; display: flex; align-items: baseline; justify-content: center; gap: 12px; margin-block: 14px 34px; }
.rating[hidden] { display: none; }
gb-count { font-size: 2.6rem; font-weight: var(--display-weight); font-stretch: var(--display-width); line-height: 1; }
gb-delta { font-size: 1.15rem; }

/* The old name stands a moment, the blade crosses, the halves slide apart, the light opens. */
.play .half { visibility: visible; animation: 0.6s 0.62s cubic-bezier(0.5, 0, 0.6, 1) both; }
.play .half.top { animation-name: off-right; }
.play .half.bottom { animation-name: off-left; }
.play .blade { animation: blade 0.7s 0.42s var(--in) both; }
.play .light { animation: open 1.3s 0.6s var(--in) both; }
.play .new { animation: land 0.9s 1.08s var(--in) both; }
.play .streak { animation: fly var(--t) 0.6s var(--in) both; }
.play :is(h2, .rating, gb-button) { animation: rise 0.5s 1.45s var(--in) both; }
.play .rating { animation-delay: 1.55s; }
.play gb-button { animation-delay: 1.65s; }
@keyframes off-right { 40% { opacity: 1; } to { opacity: 0; transform: rotate(-6deg) translateX(34vw) rotate(6deg); } }
@keyframes off-left { 40% { opacity: 1; } to { opacity: 0; transform: rotate(-6deg) translateX(-34vw) rotate(6deg); } }`;

/** What a rank-up says: the tier left behind and the one reached, and the rating it took. */
export interface RankUpOptions {
  /** The tier they were in; left off, there's no name to cut (their first tier). */
  from?: { tier: Tier; label: string };
  to: { tier: Tier; label: string };
  /** The rating before and now: the number counts from one to the other. */
  rating?: { from: number; to: number };
}

/**
 * `<gb-rank-up>`: the moment a player reaches a new tier (brand.md, Motion), over the whole page.
 * Made by {@link rankUp}. It's a modal dialog: any key, a click anywhere or its button ends it, at any
 * point, and focus goes back to where it was. Under reduced motion it just shows the new tier.
 */
export class GbRankUp extends Moment {
  #counting: ReturnType<typeof setTimeout> | undefined;
  #settle = (): void => undefined;

  constructor() {
    const style = document.createElement("style");
    style.textContent = styles;
    super(style);
  }

  override disconnectedCallback(): void {
    clearTimeout(this.#counting);
    calm?.removeEventListener("change", this.#settle);
    super.disconnectedCallback();
  }

  /** Shows it, playing the cut unless motion is off. */
  show({ from, to, rating }: RankUpOptions): void {
    this.dialog.dataset.tier = to.tier;
    const stage = element("div", "stage");
    const reached = name(to, "new");
    reached.id = "reached";
    stage.append(reached);
    // The old name and the effects are for the eyes only.
    const seen = [element("span", "blade"), streaks()];
    if (from) seen.unshift(name(from, "half top"), name(from, "half bottom"));
    for (const part of seen) part.setAttribute("aria-hidden", "true");
    stage.append(...seen);

    const number = element("div", "rating");
    number.hidden = !rating;
    const count = document.createElement("gb-count") as GbCount;
    count.toggleAttribute("plain", true);
    number.append(count);
    if (rating) {
      count.value = rating.from;
      const delta = document.createElement("gb-delta");
      delta.setAttribute("value", String(rating.to - rating.from));
      number.append(delta);
    }

    const play = motionAllowed();
    this.open([element("div", "light"), momentTitle("You reached"), stage, number], play);
    if (!rating) return;
    this.#settle = () => {
      clearTimeout(this.#counting);
      count.value = rating.to;
    };
    this.#counting = setTimeout(this.#settle, play ? countAfterMs : 0);
    // Motion turned off halfway through: the number is there at once too.
    calm?.addEventListener("change", this.#settle);
  }
}

const calm = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");

// Once the new name has landed and the number is there to see.
const countAfterMs = 1850;

/**
 * Celebrates a new tier: `rankUp({ from: { tier: "ascendant", label: "Ascendant" }, to: { tier:
 * "champion", label: "Champion" }, rating: { from: 2287, to: 2314 } })`. Only for the player
 * themselves, once, and only when they went up. Resolves when it's closed.
 */
export function rankUp(options: RankUpOptions): Promise<void> {
  const moment = document.createElement("gb-rank-up") as GbRankUp;
  return playMoment(moment, () => moment.show(options));
}

function name({ tier, label }: { tier: Tier; label: string }, className: string): HTMLElement {
  const made = bigName(label, className);
  made.dataset.tier = tier;
  return made;
}

defineElement("gb-rank-up", GbRankUp);
