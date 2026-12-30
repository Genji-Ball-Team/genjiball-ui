import { draw, format, span } from "./chart-parts.js";
import type { CompareSeries } from "./compare-chart.js";
import type { Stop } from "./compare-stops.js";

function swatch(n: number): HTMLElement {
  const mark = document.createElement("i");
  mark.className = `sw s${n}`;
  return mark;
}

/** The key above the chart: every player's whole name with their line. */
export function keyItems(series: readonly CompareSeries[]): HTMLLIElement[] {
  return series.map((one, n) => {
    const item = document.createElement("li");
    item.append(swatch(n), one.name);
    return item;
  });
}

/** The cursor: a line from `top` to `bottom` and a dot for each player, hidden until it's on a stop. */
export function cursorMarks(players: number, top: number, bottom: number): SVGGElement {
  const cursor = draw("g", { class: "cursor", display: "none" });
  const dots = Array.from({ length: players }, (_, n) =>
    draw("circle", { class: `dot s${n}`, r: 4.5 }),
  );
  cursor.append(draw("line", { y1: top, y2: bottom }), ...dots);
  return cursor;
}

/** Every player's rating at a stop: a row of the tooltip, and what a screen reader hears. */
export function ratingRows(
  series: readonly CompareSeries[],
  stop: Stop,
): { row: HTMLElement; text: string }[] {
  return series.map(({ name, points }, n) => {
    const point = points[stop.index[n] ?? -1];
    const row = span("row", "");
    const rating = document.createElement("b");
    rating.textContent = point ? format.format(point.rating) : "–";
    row.append(swatch(n), name, rating);
    return { row, text: `${name} ${point ? format.format(point.rating) : "not yet"}` };
  });
}

/** What screen readers hear first: the chart's own label, or where every player went, and the keys. */
export function summary(
  series: readonly CompareSeries[],
  { label, byTime, links }: { label: string | null; byTime: boolean; links: boolean },
): string {
  const own = label?.trim();
  const where = series
    .filter(({ points }) => points.length)
    .map(
      ({ name, points }) =>
        `${name} from ${format.format(points[0]?.rating ?? 0)} to ${format.format(points.at(-1)?.rating ?? 0)}`,
    )
    .join("; ");
  const first =
    (own && (/[.!?]$/.test(own) ? own : `${own}.`)) ||
    `Ratings ${byTime ? "over time" : "by match"}: ${where}.`;
  const more = links ? ", up and down choose the player, Enter opens the match" : "";
  return `${first} Left and right arrow keys step through the points${more}.`;
}
