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
import { cup } from "./tourney-parts.js";

// A bracket the size of the screen. Each side's rounds draw themselves in towards the middle, one
// round after another; the winner's path is the gold one. Where the two sides meet, the cup and the
// name land. Then the lines step back, so they never sit behind the text.
const styles = `${momentStyles}
dialog { --tone: var(--gold); grid-template-columns: minmax(0, 1fr); }
h2 { text-wrap: balance; }
.new { text-align: center; white-space: pre; }
/* Over two lines the cut is the gap between them. */
.new.lines { background-image: linear-gradient(var(--fg) 50%, var(--tone) 50%); }
.bracket { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; fill: none; mask-image: linear-gradient(90deg, #000 4%, transparent 34% 66%, #000 96%); }
.bracket path { stroke: var(--control-border); stroke-width: 1.5px; }
.bracket .won { stroke: var(--gold); stroke-width: 2.5px; }
.cup { display: block; position: relative; inline-size: clamp(72px, 9vmin, 104px); block-size: clamp(72px, 9vmin, 104px); margin-block-end: 10px; color: var(--gold); }
.cup svg { display: block; inline-size: 100%; block-size: 100%; }
.members { position: relative; margin: 6px 0 0; color: var(--soft); font-size: var(--title-size); }
gb-button { margin-block-start: 34px; }

.play .bracket { animation: aside 0.7s 1.25s ease-out both; }
.play .bracket path { stroke-dasharray: 1; animation: draw 0.34s calc(var(--round) * 0.27s + 0.1s) cubic-bezier(0.5, 0, 0.3, 1) both; }
.play .bracket .won { animation-delay: calc(var(--round) * 0.27s + 0.18s); }
.play .blade { animation: blade 0.7s 1.02s var(--in) both; }
.play .light { animation: open 1.3s 1.16s var(--in) both; }
.play .cup { animation: land 0.8s 1.24s var(--in) both; }
.play .new { animation: land 0.9s 1.3s var(--in) both; }
.play .streak { animation: fly var(--t) 1.16s var(--in) both; }
.play :is(h2, .members, gb-button) { animation: rise 0.5s 1.7s var(--in) both; }
.play .members { animation-delay: 1.8s; }
.play gb-button { animation-delay: 1.9s; }
@keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes aside { from { mask-image: linear-gradient(#000, #000); } }`;

export interface ChampionOptions {
  /** Who won: a player, or a team. */
  name: string;
  /** The tournament's name. */
  tournament: string;
  /** A team's players. */
  members?: string[];
}

/**
 * `<gb-champion>`: who won a tournament (brand.md, Motion), over the whole page. Made by
 * {@link champion}; a modal dialog that ends as `<gb-rank-up>` does. Under reduced motion it just
 * shows the winner.
 */
export class GbChampion extends Moment {
  constructor() {
    const style = document.createElement("style");
    style.textContent = styles;
    super(style);
  }

  show({ name, tournament, members = [] }: ChampionOptions): void {
    const prize = cup();
    const stage = element("div", "stage");
    const shown = onScreen(name);
    const winner = bigName(shown, shown.includes("\n") ? "new lines" : "new");
    winner.id = "reached";
    const sparks = [element("span", "blade"), streaks()];
    for (const part of sparks) part.setAttribute("aria-hidden", "true");
    stage.append(winner, ...sparks);
    const parts: Element[] = [element("div", "light"), bracketLines(), prize];
    parts.push(momentTitle(`Winner of ${tournament}`), stage);
    if (members.length) parts.push(element("p", "members", members.join(", ")));
    this.open(parts, motionAllowed());
  }
}

/**
 * Celebrates who won a tournament: `champion({ name: "Kyoryu", tournament: "October Cup" })`, once for
 * each visitor and only while it's news. Resolves when it's closed.
 */
export function champion(options: ChampionOptions): Promise<void> {
  const moment = document.createElement("gb-champion") as GbChampion;
  return playMoment(moment, () => moment.show(options));
}

/** A name of several words on an upright screen: over two lines, so its letters stay large. */
function onScreen(name: string): string {
  const words = name.split(" ");
  if (window.innerHeight <= window.innerWidth || words.length < 2) return name;
  const splits = words
    .slice(1)
    .map((_, at) => [words.slice(0, at + 1).join(" "), words.slice(at + 1).join(" ")]);
  const longest = (lines: string[]) => Math.max(...lines.map((line) => line.length));
  splits.sort((a, b) => longest(a) - longest(b));
  return splits[0]?.join("\n") ?? name;
}

const svgNamespace = "http://www.w3.org/2000/svg";

/** Rounds on each side before the final. */
const rounds = 3;

/**
 * The lines, in the screen's own pixels: a dash pattern on a stretched drawing comes out broken up. Each
 * match's two sides run in and join; its winner goes on from the middle.
 */
function bracketLines(): SVGSVGElement {
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("class", "bracket");
  const { innerWidth: width, innerHeight: height } = window;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const add = (d: string, round: number, won: boolean) => {
    const path = document.createElementNS(svgNamespace, "path");
    path.setAttribute("d", d);
    path.setAttribute("pathLength", "1");
    path.setAttribute("class", won ? "won" : "");
    path.style.setProperty("--round", String(round));
    return path;
  };
  const step = width / 2 / (rounds + 0.5);
  const lines: SVGPathElement[] = [];
  for (const left of [true, false]) {
    const x = (at: number) => (left ? at : width - at).toFixed(1);
    for (let round = 0; round < rounds; round++) {
      const sides = 2 ** (rounds - round);
      const y = (side: number) => ((side + 0.5) * height) / sides;
      for (let side = 0; side < sides; side++) {
        const joined = (y(side - (side % 2)) + y(side - (side % 2) + 1)) / 2;
        const d = `M${x(round * step)} ${y(side)}H${x((round + 1) * step)}V${joined}`;
        // The winner comes up on the left: the second side at first, then the one it went on as.
        lines.push(add(d, round, left && side === 2 ** (rounds - 1 - round) - 1));
      }
    }
    lines.push(add(`M${x(rounds * step)} ${height / 2}H${width / 2}`, rounds, left));
  }
  // The winner's path last, over the lines it joins.
  svg.append(...lines.sort((a, b) => a.classList.length - b.classList.length));
  return svg;
}

defineElement("gb-champion", GbChampion);
