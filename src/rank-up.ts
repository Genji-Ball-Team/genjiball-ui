import "./button.js";
import { type GbCount } from "./count.js";
import "./count.js";
import "./delta.js";
import { defineElement } from "./define.js";
import { motionAllowed } from "./motion.js";
import { type Tier, tierRules } from "./tiers.js";
import { tokens } from "./tokens.js";

const streakCount = 26;

// The moment is the logo's idea at the size of the screen: a blade cuts a name in two. The cut runs at
// 6 degrees, not the slash's 14, so it crosses a long word from its first letter to its last. Both
// halves of the old name slide off along it, and the new tier's light opens out of the gap.
const styles = `:host { display: contents; }
${tierRules((tier) => `[data-tier="${tier}"]`, "--tier")}
dialog {
  --in: cubic-bezier(0.16, 1, 0.3, 1);
  box-sizing: border-box; inline-size: 100vw; block-size: 100dvh; max-inline-size: none; max-block-size: none;
  margin: 0; padding: 24px; border: 0; background: none; color: var(--fg); overflow: hidden; text-align: center;
}
dialog[open] { display: grid; place-content: center; justify-items: center; }
dialog::backdrop { background: var(--bg, ${tokens.bg}); }

/* The light: a soft band in the tier's colour along the cut, brightest on it. */
.light {
  position: absolute; inset-inline: -20vw; inset-block-start: 50%; block-size: 110vmin; translate: 0 -58%; rotate: -6deg;
  background:
    linear-gradient(90deg, var(--bg), transparent 30% 70%, var(--bg)),
    linear-gradient(transparent, color-mix(in oklab, var(--tier) 9%, transparent) 30%, color-mix(in oklab, var(--tier) 34%, transparent) 50%, color-mix(in oklab, var(--tier) 9%, transparent) 70%, transparent);
}
h2 { position: relative; margin: 0; font-size: var(--heading-size); font-weight: 600; font-stretch: var(--title-width); line-height: 1.2; }
.stage { position: relative; display: grid; place-items: center; margin-block: 0.1em; }
.stage > * { grid-area: 1 / 1; }
/* As wide as the screen allows: a letter is about half as wide as the type is tall. */
.name {
  display: block; padding-inline: 0.06em; font-size: max(var(--type-floor), min(13rem, 84vw / var(--letters) / 0.53));
  font-weight: 850; font-stretch: 78%; letter-spacing: -0.005em; line-height: 0.98; text-transform: uppercase; white-space: nowrap;
}
/* The new name keeps the cut: white over the blade, the tier's colour under it, a gap between. */
.new {
  color: transparent; -webkit-background-clip: text; background-clip: text;
  background-image: linear-gradient(174deg, var(--fg) calc(50% - 0.018em), transparent calc(50% - 0.016em) calc(50% + 0.016em), var(--tier) calc(50% + 0.018em));
}
.half { color: var(--tier); visibility: hidden; }
.half.top { mask-image: linear-gradient(174deg, #000 50%, transparent 50%); }
.half.bottom { mask-image: linear-gradient(174deg, transparent 50%, #000 50%); }
.blade {
  inline-size: 130vw; block-size: 3px; rotate: -6deg; visibility: hidden; background: linear-gradient(90deg, transparent, var(--fg) 25% 75%, transparent);
  box-shadow: 0 0 24px 2px var(--tier);
}
.streaks { position: relative; inline-size: 0; block-size: 0; rotate: -6deg; }
.streak {
  position: absolute; inset-inline-start: var(--x); inset-block-start: var(--y); inline-size: var(--w); block-size: 2px;
  border-radius: 1px; background: linear-gradient(90deg, transparent, var(--tier) 40%, var(--fg)); visibility: hidden;
}
.streak.back { rotate: 180deg; }
.rating { position: relative; display: flex; align-items: baseline; justify-content: center; gap: 12px; margin-block: 14px 34px; }
.rating[hidden] { display: none; }
gb-count { font-size: 2.6rem; font-weight: var(--display-weight); font-stretch: var(--display-width); line-height: 1; }
gb-delta { font-size: 1.15rem; }
gb-button { position: relative; margin-block-start: 6px; }

/* The old name stands a moment, the blade crosses, the halves slide apart, the light opens. */
.play::backdrop { animation: show 0.35s ease-out; }
.play .half { visibility: visible; animation: 0.6s 0.62s cubic-bezier(0.5, 0, 0.6, 1) both; }
.play .half.top { animation-name: off-right; }
.play .half.bottom { animation-name: off-left; }
.play .blade { visibility: visible; animation: blade 0.7s 0.42s var(--in) both; }
.play .light { animation: open 1.3s 0.6s var(--in) both; }
.play .new { animation: land 0.9s 1.08s var(--in) both; }
.play .streak { visibility: visible; animation: fly var(--t) 0.6s var(--in) both; }
.play :is(h2, .rating, gb-button) { animation: rise 0.5s 1.45s var(--in) both; }
.play .rating { animation-delay: 1.55s; }
.play gb-button { animation-delay: 1.65s; }
@keyframes show { from { opacity: 0; } }
@keyframes off-right { 40% { opacity: 1; } to { opacity: 0; transform: rotate(-6deg) translateX(34vw) rotate(6deg); } }
@keyframes off-left { 40% { opacity: 1; } to { opacity: 0; transform: rotate(-6deg) translateX(-34vw) rotate(6deg); } }
@keyframes blade { 0% { clip-path: inset(-30px 100% -30px 0); } 40% { opacity: 1; clip-path: inset(-30px 0); } 100% { opacity: 0; clip-path: inset(-30px 0); } }
@keyframes open { from { opacity: 0; transform: scaleY(0.02); } 25% { opacity: 1; } }
@keyframes land { from { opacity: 0; transform: scale(1.12); } }
@keyframes fly { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: 0; transform: translateX(var(--far)); } }
@keyframes rise { from { opacity: 0; transform: translateY(12px); } }
/* Also when it's turned on halfway through: it goes straight to the end. */
@media (prefers-reduced-motion: reduce) {
  .play, .play::backdrop, .play :is(h2, .rating, gb-button, .new, .light) { animation: none; }
  .play :is(.half, .blade, .streak) { animation: none; visibility: hidden; }
}`;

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
export class GbRankUp extends HTMLElement {
  readonly #root = this.attachShadow({ mode: "open" });
  readonly #dialog = document.createElement("dialog");
  #counting: ReturnType<typeof setTimeout> | undefined;
  #shown = false;
  #settle = (): void => undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#root.append(style, this.#dialog);
    this.#dialog.setAttribute("aria-labelledby", "title reached");
    this.#dialog.addEventListener("click", () => this.#dialog.close());
    // A key held down from before, or a shortcut (a screenshot), doesn't end it.
    this.#dialog.addEventListener("keydown", (event) => {
      const shortcut = event.ctrlKey || event.metaKey || event.altKey || event.key === "Shift";
      if (!event.repeat && !shortcut) this.#dialog.close();
    });
    this.#dialog.addEventListener("close", () => {
      this.remove();
    });
  }

  /** Closed, or taken off the page by something else: either way it's over, once. */
  disconnectedCallback(): void {
    clearTimeout(this.#counting);
    calm?.removeEventListener("change", this.#settle);
    if (this.#shown) this.dispatchEvent(new Event("close"));
    this.#shown = false;
  }

  /** Shows it, playing the cut unless motion is off. */
  show({ from, to, rating }: RankUpOptions): void {
    this.#dialog.dataset.tier = to.tier;
    const title = element("h2");
    title.id = "title";
    title.textContent = "You reached";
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
    const done = document.createElement("gb-button");
    done.textContent = "Continue";
    done.setAttribute("variant", "primary");

    const play = motionAllowed();
    this.#dialog.classList.toggle("play", play);
    this.#dialog.replaceChildren(element("div", "light"), title, stage, number, done);
    this.#dialog.showModal();
    this.#shown = true;
    done.focus();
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
  document.body.append(moment);
  return new Promise((resolve) => {
    moment.addEventListener("close", () => resolve(), { once: true });
    moment.show(options);
  });
}

function element(tag: string, className = ""): HTMLElement {
  const made = document.createElement(tag);
  made.className = className;
  return made;
}

function name({ tier, label }: { tier: Tier; label: string }, className: string): HTMLElement {
  const made = element("span", `name ${className}`);
  made.dataset.tier = tier;
  made.textContent = label;
  made.style.setProperty("--letters", String(Math.max(label.length, 6)));
  return made;
}

/**
 * Sparks off the blade: thin streaks along the cut, thrown out both ways. Spread by the golden ratio,
 * so they look scattered but every rank-up is the same.
 */
function streaks(): HTMLElement {
  const box = element("span", "streaks");
  for (let index = 0; index < streakCount; index++) {
    const spread = (index * 0.618) % 1;
    const other = (index * 0.383) % 1;
    const back = index % 2 === 1;
    const streak = element("i", back ? "streak back" : "streak");
    const set = (property: string, value: string) => streak.style.setProperty(property, value);
    set("--x", `${((back ? -1 : 1) * spread * 34).toFixed(1)}vw`);
    set("--y", `${((other - 0.5) * 17).toFixed(1)}vmin`);
    set("--w", `${(30 + other * 110).toFixed(0)}px`);
    set("--far", `${(12 + spread * 30).toFixed(0)}vw`);
    set("--t", `${(0.7 + other * 0.8).toFixed(2)}s`);
    box.append(streak);
  }
  return box;
}

defineElement("gb-rank-up", GbRankUp);
