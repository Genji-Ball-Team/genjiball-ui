import { markerInset } from "./nav-styles.js";
import { tokens } from "./tokens.js";

/**
 * Whether a change should play its motion now (brand.md, Genji touch): not under
 * `prefers-reduced-motion`, and not while the page is in the background, where nobody sees it.
 */
export function motionAllowed(): boolean {
  if (document.visibilityState === "hidden") return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** A duration token like `"0.6s"` or `"150ms"` in milliseconds. */
export function durationMs(token: string): number {
  const value = Number.parseFloat(token);
  return token.trim().endsWith("ms") ? value : value * 1000;
}

/** Rows that rise in one after another; the rest come with the last of these. */
const enterRows = 12;

/**
 * Content that just arrived rises in, one row after another (brand.md, Motion): call it with the box
 * once its rows are in it, the first time only. Where placeholders were showing, pass `replacing`: the
 * rows then fade in on their spot all at once, so the box doesn't look empty for a moment. It changes
 * no styles or classes, so the rows can be replaced at any moment.
 */
export function enter(box: Element, { replacing = false } = {}): void {
  if (!motionAllowed()) return;
  [...box.children].forEach((row, index) => {
    if (!canAnimate(row)) return;
    if (replacing) {
      row.animate([{ opacity: 0.4 }, {}], { duration: durationMs(tokens["press-duration"]) });
      return;
    }
    row.animate([{ opacity: 0, translate: "0 6px" }, {}], {
      duration: durationMs(tokens["enter-duration"]),
      delay: Math.min(index, enterRows - 1) * durationMs(tokens["enter-step"]),
      easing: tokens["move-ease"],
      fill: "backwards",
    });
  });
}

/**
 * Slides the active marker of a nav-styled item (`itemStyles`: its fill and its green bar) from where
 * `from` had it to `to`, which is already the active one.
 */
export function slideMarker(from: Element | undefined, to: Element | undefined): void {
  if (!from || !to || from === to || !canAnimate(to) || !motionAllowed()) return;
  const before = from.getBoundingClientRect();
  const after = to.getBoundingClientRect();
  if (!before.width || !after.width) return;
  const left = `${before.left - after.left}px`;
  const right = `${after.right - before.right}px`;
  const timing = {
    duration: durationMs(tokens["move-duration"]),
    easing: tokens["move-ease"],
  };
  to.animate([{ left, right }, {}], { ...timing, pseudoElement: "::before" });
  const inset = (side: string) => `calc(${side} + ${markerInset})`;
  to.animate([{ left: inset(left), right: inset(right) }, {}], {
    ...timing,
    pseudoElement: "::after",
  });
}

/** Fades out something that's done, then calls `gone`; straight away where nothing moves. */
export function fadeAway(element: Element, gone: () => void): void {
  if (!canAnimate(element) || !motionAllowed()) {
    gone();
    return;
  }
  const fade = element.animate([{}, { opacity: 0 }], {
    duration: durationMs(tokens["press-duration"]),
    fill: "forwards",
  });
  // Also when it's called off, as by its box leaving the page.
  fade.finished.then(gone, gone);
}

/** Slides something that has moved up by `by` pixels (down when negative) to its place from where it was. */
export function slideUp(element: Element, by: number): void {
  if (!by || !canAnimate(element) || !motionAllowed()) return;
  element.animate([{ translate: `0 ${by}px` }, {}], {
    duration: durationMs(tokens["move-duration"]),
    easing: tokens["move-ease"],
  });
}

/**
 * Changes a list that's on screen (brand.md, Motion, Live rows): `change` adds, removes and moves
 * `box`'s children, then the ones that stayed slide to their new place and the new ones rise in.
 */
export function rearrange(box: Element, change: () => void): void {
  const tops = () => new Map([...box.children].map((row) => [row, placeIn(box, row)]));
  const before = tops();
  change();
  if (!motionAllowed()) return;
  for (const [row, top] of tops()) {
    const was = before.get(row);
    if (was !== undefined) slideUp(row, was - top);
    else if (canAnimate(row)) row.animate([{ opacity: 0, translate: "0 12px" }, {}], entering());
  }
}

/** A figure that just changed rolls over: from below when it grew, from above when it shrank. */
export function rollOver(figure: Element, grew: boolean): void {
  if (!canAnimate(figure) || !motionAllowed()) return;
  figure.animate([{ opacity: 0, translate: `0 ${grew ? "" : "-"}0.5em` }, {}], entering());
}

/**
 * A row's move since they last looked (brand.md, Motion, Your news). `rows` are in their order now;
 * the one at `to` came from `from`. It holds every row where it was, and returns the function that
 * lets them slide home, or undefined where nothing moves.
 */
export function moveRow(rows: Element[], from: number, to: number): (() => void) | undefined {
  const moved = rows[to];
  if (from === to || !moved || !rows[from] || !canAnimate(moved) || !motionAllowed()) return;
  const tops = rows.map((row) => row.getBoundingClientRect().top);
  const step = from > to ? 1 : -1;
  const slides: Animation[] = [];
  const slide = (at: number, was: number) => {
    const by = Number(tops[was]) - Number(tops[at]);
    // The one that moved passes over the others, and over headings that stick between them (z-index 2).
    const zIndex = at === to ? 3 : 1;
    const row = rows[at];
    if (!row) return;
    slides.push(
      row.animate(
        [
          { translate: `0 ${by}px`, zIndex },
          { translate: "0 0", zIndex },
        ],
        { duration: durationMs(tokens["draw-duration"]), easing: moveCurve, fill: "backwards" },
      ),
    );
  };
  slide(to, from);
  // The ones it passed were each one place nearer to where it's now.
  for (let at = to + step; at !== from + step; at += step) slide(at, at - step);
  for (const each of slides) each.pause();
  return () => {
    for (const each of slides) each.play();
  };
}

// Off gently and landing softly: a long way at `move-ease` is over before the eye has found the row.
const moveCurve = "cubic-bezier(0.6, 0, 0.15, 1)";

const entering = (): KeyframeAnimationOptions => ({
  duration: durationMs(tokens["enter-duration"]),
  easing: tokens["move-ease"],
});

/** Where `row` is within `box`: scrolling in between doesn't count as moving. */
const placeIn = (box: Element, row: Element): number =>
  row.getBoundingClientRect().top - box.getBoundingClientRect().top;

/** A fifth of it is on screen, or, for something far taller than the screen, half a screen of it. */
const seenEnough = (entry: IntersectionObserverEntry): boolean =>
  entry.isIntersecting &&
  (entry.intersectionRatio >= 0.2 || entry.intersectionRect.height >= window.innerHeight / 2);

/**
 * Runs `play` once, when `element` is on screen (a fifth of it), so a chart isn't drawn below the
 * fold where nobody sees it. Straight away in a browser without IntersectionObserver. Returns the
 * function that calls it off.
 */
export function whenSeen(element: Element, play: () => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    play();
    return () => undefined;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some(seenEnough)) return;
      observer.disconnect();
      play();
    },
    { threshold: [0, 0.05, 0.1, 0.2] },
  );
  observer.observe(element);
  return () => observer.disconnect();
}

/** Restarts a CSS animation that a class on `element` plays, and takes the class off when it ends. */
export function playClass(element: HTMLElement, name: string): void {
  if (!motionAllowed()) return;
  element.classList.remove(name);
  // Reading the size restarts the animation when the class comes straight back.
  void element.offsetWidth;
  element.classList.add(name);
  element.addEventListener("animationend", () => element.classList.remove(name), { once: true });
}

// A test DOM and very old browsers have no Web Animations: things then just show.
const canAnimate = (element: Element): boolean => typeof element.animate === "function";
