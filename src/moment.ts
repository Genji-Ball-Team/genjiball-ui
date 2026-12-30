import "./button.js";

// What the full-screen moments share (brand.md, Motion: Rank-up, Tournament win): a dialog over the
// whole page that any key or click ends, a name cut like the logo, the blade, its sparks and its light.
// `--tone` is the moment's colour.
export const momentStyles = `:host { display: contents; }
dialog {
  --in: cubic-bezier(0.16, 1, 0.3, 1);
  box-sizing: border-box; inline-size: 100vw; block-size: 100dvh; max-inline-size: none; max-block-size: none;
  margin: 0; padding: 24px; border: 0; background: none; color: var(--fg); overflow: hidden; text-align: center;
}
dialog[open] { display: grid; place-content: center; justify-items: center; }
dialog::backdrop { background: var(--bg, black); }

/* The light: a soft band in the moment's colour along the cut, brightest on it. */
.light {
  position: absolute; inset-inline: -20vw; inset-block-start: 50%; block-size: 110vmin; translate: 0 -58%; rotate: -6deg;
  background:
    linear-gradient(90deg, var(--bg), transparent 30% 70%, var(--bg)),
    linear-gradient(transparent, color-mix(in oklab, var(--tone) 9%, transparent) 30%, color-mix(in oklab, var(--tone) 34%, transparent) 50%, color-mix(in oklab, var(--tone) 9%, transparent) 70%, transparent);
}
h2 { position: relative; margin: 0; font-size: var(--heading-size); font-weight: 600; font-stretch: var(--title-width); line-height: 1.2; }
.stage { position: relative; display: grid; place-items: center; margin-block: 0.1em; }
.stage > * { grid-area: 1 / 1; }
/* As wide as the screen allows: a letter is about half as wide as the type is tall. */
.name {
  display: block; padding-inline: 0.06em; font-size: max(var(--type-floor), min(13rem, 84vw / var(--letters) / 0.53));
  font-weight: 850; font-stretch: 78%; letter-spacing: -0.005em; line-height: 0.98; text-transform: uppercase; white-space: nowrap;
}
/* The new name keeps the cut: white over the blade, the moment's colour under it, a gap between. */
.new {
  color: transparent; -webkit-background-clip: text; background-clip: text;
  background-image: linear-gradient(174deg, var(--fg) calc(50% - 0.018em), transparent calc(50% - 0.016em) calc(50% + 0.016em), var(--tone) calc(50% + 0.018em));
}
.blade {
  inline-size: 130vw; block-size: 3px; rotate: -6deg; visibility: hidden; background: linear-gradient(90deg, transparent, var(--fg) 25% 75%, transparent);
  box-shadow: 0 0 24px 2px var(--tone);
}
.streaks { position: relative; inline-size: 0; block-size: 0; rotate: -6deg; }
.streak {
  position: absolute; inset-inline-start: var(--x); inset-block-start: var(--y); inline-size: var(--w); block-size: 2px;
  border-radius: 1px; background: linear-gradient(90deg, transparent, var(--tone) 40%, var(--fg)); visibility: hidden;
}
.streak.back { rotate: 180deg; }
gb-button { position: relative; margin-block-start: 6px; }

.play::backdrop { animation: show 0.35s ease-out; }
.play :is(.blade, .streak) { visibility: visible; }
@keyframes show { from { opacity: 0; } }
@keyframes blade { 0% { clip-path: inset(-30px 100% -30px 0); } 40% { opacity: 1; clip-path: inset(-30px 0); } 100% { opacity: 0; clip-path: inset(-30px 0); } }
@keyframes open { from { opacity: 0; transform: scaleY(0.02); } 25% { opacity: 1; } }
@keyframes land { from { opacity: 0; transform: scale(1.12); } }
@keyframes fly { 0% { opacity: 0; } 15% { opacity: 1; } 100% { opacity: 0; transform: translateX(var(--far)); } }
@keyframes rise { from { opacity: 0; transform: translateY(12px); } }
/* Also when it's turned on halfway through: it goes straight to the end. */
@media (prefers-reduced-motion: reduce) {
  .play, .play::backdrop, .play * { animation: none !important; }
  .play :is(.half, .blade, .streak) { visibility: hidden; }
}`;

const streakCount = 26;

/**
 * A full-screen moment: a modal dialog that any key, a click anywhere or its button ends, at any
 * point; focus goes back to where it was. Then it leaves the page and fires `close`, once.
 */
export class Moment extends HTMLElement {
  protected readonly dialog = document.createElement("dialog");
  #shown = false;

  constructor(style: HTMLStyleElement) {
    super();
    this.attachShadow({ mode: "open" }).append(style, this.dialog);
    this.dialog.setAttribute("aria-labelledby", "title reached");
    this.dialog.addEventListener("click", () => this.dialog.close());
    // A key held down from before, or a shortcut (a screenshot), doesn't end it.
    this.dialog.addEventListener("keydown", (event) => {
      const shortcut = event.ctrlKey || event.metaKey || event.altKey || event.key === "Shift";
      if (!event.repeat && !shortcut) this.dialog.close();
    });
    this.dialog.addEventListener("close", () => this.remove());
  }

  /** Closed, or taken off the page by something else: either way it's over, once. */
  disconnectedCallback(): void {
    if (this.#shown) this.dispatchEvent(new Event("close"));
    this.#shown = false;
  }

  /** Opens it with `parts` and the button that ends it, playing its motion when `play`. */
  protected open(parts: Element[], play: boolean): void {
    const done = document.createElement("gb-button");
    done.textContent = "Continue";
    done.setAttribute("variant", "primary");
    this.dialog.classList.toggle("play", play);
    this.dialog.replaceChildren(...parts, done);
    this.dialog.showModal();
    this.#shown = true;
    done.focus();
  }
}

/** Puts `moment` on the page and shows it; resolves when it's closed. */
export function playMoment<T extends Moment>(moment: T, show: (moment: T) => void): Promise<void> {
  document.body.append(moment);
  return new Promise((resolve) => {
    moment.addEventListener("close", () => resolve(), { once: true });
    show(moment);
  });
}

export function element(tag: string, className = "", text = ""): HTMLElement {
  const made = document.createElement(tag);
  made.className = className;
  made.textContent = text;
  return made;
}

/** The heading, which with the name (`bigName`, id "reached") is what the dialog is called. */
export function momentTitle(text: string): HTMLElement {
  const title = element("h2", "", text);
  title.id = "title";
  return title;
}

/** A name as wide as the screen allows, on one line or more. */
export function bigName(label: string, className: string): HTMLElement {
  const made = element("span", `name ${className}`, label);
  made.style.setProperty(
    "--letters",
    String(Math.max(6, ...label.split("\n").map((line) => line.length))),
  );
  return made;
}

/**
 * Sparks off the blade: thin streaks along the cut, thrown out both ways. Spread by the golden ratio,
 * so they look scattered but every moment is the same.
 */
export function streaks(): HTMLElement {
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
