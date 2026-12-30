import {
  type Spot,
  keepApart,
  lineCrosses,
  spreadLabels,
  tickCount,
  timeTicks,
} from "./chart-scale.js";
import type { Tier } from "./chip.js";
import { motionAllowed, whenSeen } from "./motion.js";
import { srOnly } from "./visually-hidden.js";

/** A tier threshold: a dashed line in the tier's colour with its chip. */
export interface TierLine {
  readonly tier: Tier;
  /** The chip's text, as you'd say it ("Grandmaster"). */
  readonly label: string;
  readonly threshold: number;
}

/** The room a chart leaves around its plot, in pixels. */
export interface Pad {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const plotPad: Pad = { top: 10, right: 10, bottom: 10, left: 42 };

const svgNs = "http://www.w3.org/2000/svg";
const chip = { height: 14, padding: 5, gap: 3 };

export const format = new Intl.NumberFormat("en");

// The tooltip's look, for every chart (brand.md, Overlays): a green edge, floating on `raised`.
export const tipStyles = `.tip {
  position: absolute; inset: 0 auto auto 0; display: flex; flex-direction: column; gap: 1px; padding: 5px 9px;
  border: 1px solid var(--green); border-radius: var(--r); background: var(--raised); box-shadow: var(--shadow-float);
  color: var(--fg); font-size: var(--small-size); font-variant-numeric: tabular-nums; line-height: 1.35; white-space: nowrap;
  pointer-events: none; transition: opacity var(--fade-duration);
}
/* From one point to the next it glides; the first time it just shows where it is. */
.tip.glide { transition: opacity var(--fade-duration), translate var(--press-duration) var(--move-ease); }
.tip[hidden] { display: flex; opacity: 0; visibility: hidden; }
.meta { color: var(--muted); }
.up { color: var(--up); }
.down { color: var(--down); }
.none { color: var(--muted); }
.go { color: var(--green); font-size: var(--small-size); font-weight: 650; }
.gb-sr { ${srOnly} }
@media (prefers-reduced-motion: reduce) { .tip, .tip.glide { transition: none; } }`;

// What the line charts share: a recessive grid and axis, the tier lines and chips in their tier's
// colour and the green cursor (brand.md, Charts).
export const chartStyles = `svg { display: block; overflow: visible; border-radius: var(--r); font-family: var(--font); touch-action: pan-y; }
svg:focus-visible { outline: 2px solid var(--green); outline-offset: 4px; }
svg.links { cursor: pointer; }
.grid line { stroke: var(--line); }
.grid text { fill: var(--muted); font-size: var(--label-size); font-variant-numeric: tabular-nums; }
.tier line { stroke: var(--tier); stroke-dasharray: 4 4; }
.tier rect { fill: color-mix(in oklab, var(--tier) 18%, var(--gb-chart-bg)); }
.tier text { fill: var(--tier); font-size: var(--chip-size); font-weight: 800; letter-spacing: 0.1em; }
.cursor line { stroke: color-mix(in oklch, var(--green) 50%, transparent); }
/* The lines draw left to right (\`drawIn\`): what's in a \`trace\` is uncovered, then its end shows. */
svg.wait :is(.trace, .last, .name) { visibility: hidden; }
svg.draw .trace { animation: trace var(--draw-duration) var(--move-ease) backwards; }
svg.draw :is(.last, .name) { animation: land var(--move-duration) calc(var(--draw-duration) * 0.6) var(--move-ease) backwards; }
@keyframes trace { from { clip-path: inset(-10px 100% -10px -10px); } to { clip-path: inset(-10px); } }
@keyframes land { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { svg.draw :is(.trace, .last, .name) { animation: none; } }
${tipStyles}`;

export function draw<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(svgNs, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

/**
 * Goes to a point's `href` when it's a web page: http, https or the page's own scheme (a relative
 * link in the host tool). Anything else, `javascript:` say, is ignored.
 */
export function goTo(href: string): void {
  let url: URL;
  try {
    url = new URL(href, location.href);
  } catch {
    return;
  }
  if (["http:", "https:", location.protocol].includes(url.protocol)) location.assign(url.href);
}

/**
 * Draws a chart's lines in once it's on screen (brand.md, Motion): call it when the chart gets new
 * data, not on a resize. Until then the lines are hidden, the grid and axis already there. Returns
 * the function that shows them at once instead.
 */
export function drawIn(chart: Element): () => void {
  chart.classList.remove("wait", "draw");
  if (!motionAllowed()) return () => undefined;
  chart.classList.add("wait");
  let ended: ReturnType<typeof setTimeout> | undefined;
  const stop = whenSeen(chart, () => {
    chart.classList.replace("wait", "draw");
    // The class goes once the drawing is over, so a redraw on resize doesn't play it again.
    ended = setTimeout(() => chart.classList.remove("draw"), drawnMs);
  });
  return () => {
    stop();
    clearTimeout(ended);
    chart.classList.remove("wait", "draw");
  };
}

// The line and then its end, with some room for a late first frame.
const drawnMs = 1500;

/** A line through `spots`, as a path in the group that `drawIn` uncovers. */
export function trace(d: string, className: string): SVGGElement {
  const group = draw("g", { class: "trace" });
  group.append(draw("path", { class: className, d }));
  return group;
}

export function linePath(spots: readonly Spot[]): string {
  return spots
    .map((spot, index) => `${index ? "L" : "M"}${spot.x.toFixed(1)} ${spot.y.toFixed(1)}`)
    .join("");
}

/** Moves a chart's tooltip to `x`, `y`, gliding there when it was already showing. */
export function moveTip(tip: HTMLElement, x: number, y: number, wasShown: boolean): void {
  tip.classList.toggle("glide", wasShown);
  tip.style.translate = `${x}px ${y}px`;
}

export function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

/** The faint grid lines with their rating labels, on the left. */
export function gridLines(
  ticks: readonly number[],
  y: (value: number) => number,
  { width, pad }: { width: number; pad: Pad },
): SVGGElement {
  const grid = draw("g", { class: "grid" });
  for (const tick of ticks) {
    grid.append(draw("line", { x1: pad.left, x2: width - pad.right, y1: y(tick), y2: y(tick) }));
    const text = draw("text", { x: pad.left - 8, y: y(tick), dy: "0.32em", "text-anchor": "end" });
    text.textContent = format.format(tick);
    grid.append(text);
  }
  return grid;
}

/** A label under the plot (a date), at its x in pixels. */
export interface AxisTick {
  readonly x: number;
  readonly text: string;
}

/** The room under the plot for the axis labels, in pixels. */
export const axisRoom = 16;

/**
 * The labels under the plot, in the grid's colour and size, centred on their x but kept inside the
 * chart. Their widths come from the text, so `fit` (once the SVG is in the page) drops the ones that
 * would touch their neighbour, keeping both ends.
 */
export function axisLabels(
  ticks: readonly AxisTick[],
  { width, height }: { width: number; height: number },
): { group: SVGGElement; fit: () => void } {
  const group = draw("g", { class: "grid axis" });
  const texts = ticks.map((tick) => {
    const text = draw("text", { x: tick.x, y: height - 4, "text-anchor": "middle" });
    text.textContent = tick.text;
    return text;
  });
  group.append(...texts);
  const fit = () => {
    const spans = texts.map((text, index) => {
      const measured =
        typeof text.getComputedTextLength === "function" ? text.getComputedTextLength() : 0;
      const half = (measured || (text.textContent ?? "").length * 6.4) / 2;
      const x = Math.min(Math.max(ticks[index]?.x ?? 0, half + 1), width - half - 1);
      text.setAttribute("x", String(x));
      return [x - half, x + half] as const;
    });
    const kept = new Set(keepApart(spans, 12));
    texts.forEach((text, index) => {
      if (!kept.has(index)) text.remove();
    });
  };
  return { group, fit };
}

/** Round dates from `from` to `to` (milliseconds) for a time axis `inner` pixels wide, at `xOf`. */
export function timeAxis(
  from: number,
  to: number,
  { inner, xOf }: { inner: number; xOf: (at: number) => number },
): AxisTick[] {
  return timeTicks(from, to, tickCount(inner)).map(({ at, text }) => ({ x: xOf(at), text }));
}

/** Where a tier line goes: its box, and the lines of the chart its chip must stay clear of. */
export interface TierBox {
  readonly width: number;
  readonly height: number;
  readonly pad: Pad;
  /** Each line as the points it passes through, left to right. */
  readonly lines: () => readonly (readonly Spot[])[];
}

// The chip goes at the left end of its line, above it, or else wherever the rating lines don't run
// through it: below, then at the right end. Its width comes from the text, so it can only be placed
// once the SVG is in the page.
export function tierLine(
  tier: TierLine,
  at: number,
  { width, height, pad, lines }: TierBox,
): { group: SVGGElement; fit: () => void } {
  const group = draw("g", { class: "tier" });
  group.style.setProperty("--tier", `var(--t-${tier.tier})`);
  const rect = draw("rect", { height: chip.height, rx: 4 });
  const text = draw("text", { dy: "0.35em" });
  text.textContent = tier.label.toUpperCase();
  group.append(draw("line", { x1: pad.left, x2: width - pad.right, y1: at, y2: at }), rect, text);
  const fit = () => {
    const measured =
      typeof text.getComputedTextLength === "function" ? text.getComputedTextLength() : 0;
    const chipWidth = (measured || tier.label.length * 7) + chip.padding * 2;
    const lefts = [pad.left + 4, width - pad.right - 4 - chipWidth];
    const tops = [at - chip.gap - chip.height, at + chip.gap];
    const places = lefts
      .flatMap((x) => tops.map((y) => ({ x, y })))
      .filter((place) => place.y >= 0 && place.y + chip.height <= height);
    const clear = places.find((place) =>
      lines().every(
        (spots) => !lineCrosses(spots, place, { x: place.x + chipWidth, y: place.y + chip.height }),
      ),
    );
    const place = clear ?? places[0] ?? { x: lefts[0] ?? 0, y: at + chip.gap };
    rect.setAttribute("x", String(place.x));
    rect.setAttribute("y", String(place.y));
    rect.setAttribute("width", String(chipWidth));
    text.setAttribute("x", String(place.x + chip.padding));
    text.setAttribute("y", String(place.y + chip.height / 2));
  };
  return { group, fit };
}

/**
 * Names at the ends of close lines (texts placed at their x, their line's end in `data-end`) would
 * overprint: they're nudged apart, in their lines' order, a line of text apart (as tall as the text
 * really is, so a larger font still fits) and inside the chart. Names side by side, at ends far
 * apart over time, are left where they are. When the chart is too short to fit them all apart, the
 * names are hidden instead (the key still names every line).
 */
export function spreadEndNames(labels: readonly SVGTextElement[], height: number): void {
  const size = labels[0] ? getComputedStyle(labels[0]).fontSize : "";
  // A line of text apart, at least 14px. happy-dom leaves a rem size unresolved.
  const gap = /px$/.test(size) ? Math.max(14, Number.parseFloat(size) * 1.3) : 14;
  const spans = labels.map((label) => {
    const x = Number(label.getAttribute("x"));
    const width =
      typeof label.getComputedTextLength === "function" && label.getComputedTextLength() > 0
        ? label.getComputedTextLength()
        : (label.textContent ?? "").length * 6.4;
    return [x, x + width] as const;
  });
  const ys = spreadLabels(
    labels.map((label) => Number(label.dataset.end)),
    { gap, min: gap / 2, max: height - gap / 2, spans },
  );
  // Too short a chart for all of them a line apart: no names at the ends at all rather than names
  // printed over each other. The key above the chart still names every line.
  const clash = spans.some(([left, right], a) =>
    spans.some(
      ([otherLeft, otherRight], b) =>
        b > a &&
        left < otherRight &&
        otherLeft < right &&
        Math.abs((ys[a] ?? 0) - (ys[b] ?? 0)) < gap - 0.5,
    ),
  );
  labels.forEach((label, n) => {
    label.setAttribute("y", String(ys[n] ?? 0));
    if (clash) label.setAttribute("display", "none");
    else label.removeAttribute("display");
  });
}
