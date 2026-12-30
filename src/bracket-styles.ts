import { headPad } from "./bracket-heads.js";
import { card } from "./bracket-layout.js";
import { slashStyles } from "./slash-styles.js";
import { liveStyles } from "./tourney-parts.js";

/** `<gb-bracket>`'s styles. */
export const bracketStyles = `:host { display: block; position: relative; isolation: isolate; min-inline-size: 0; font-variant-numeric: tabular-nums; }
:host([hidden]) { display: none; }
*, *::before, *::after { box-sizing: border-box; }
.count { margin: 0 0 14px; color: var(--soft); font-size: var(--compact-size); }
.count[hidden] { display: none; }
.scroll { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; scrollbar-color: var(--border) transparent; padding-block-end: 10px; }
.scroll:focus-visible { outline: 2px solid var(--green); outline-offset: 4px; border-radius: var(--r); }
/* What's cut off fades out, so it's clear there's more that way. */
.more-end { mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
.more-start { mask-image: linear-gradient(270deg, #000 calc(100% - 28px), transparent); }
.more-start.more-end { mask-image: linear-gradient(90deg, transparent, #000 28px calc(100% - 28px), transparent); }
:host([full]) { inline-size: max-content; }
:host([full]) .scroll { overflow: visible; padding: 0; }
/* The round names, once the real ones have scrolled off (bracket-heads.ts). It takes no room itself. */
.heads { position: sticky; inset-block-start: calc(var(--gb-bracket-top, 0px) + ${headPad}px); z-index: 1; block-size: 0; pointer-events: none; }
:host([full]) .heads { display: none; }
.heads > .bar { position: absolute; inset: -${headPad}px 0 auto; background: var(--bg); }
.view { padding-block-start: ${headPad}px; overflow: hidden; }
.names { display: grid; }
.names .round { position: relative; grid-area: 1 / 1; }
.heads [hidden] { display: none; }
.stage { position: relative; }
section { display: contents; }
ul { display: contents; list-style: none; }
.round {
  position: absolute; display: flex; justify-content: space-between; gap: 8px; margin: 0; inline-size: ${card.width}px; padding-block-end: 7px; border-block-end: 1px solid var(--line); color: var(--soft);
  font-size: var(--label-size); font-weight: var(--label-weight); font-stretch: var(--label-width);
  letter-spacing: var(--label-tracking); line-height: 1.3; text-transform: uppercase;
}

.facts { color: var(--muted); font-size: var(--title-chip-size); font-weight: 400; font-stretch: 100%; letter-spacing: 0; line-height: 1.4; text-transform: none; white-space: nowrap; }

/* The lines: faint until a match is played, then the winner's way on, and gold for the champion's. */
svg.links { position: absolute; inset: 0; overflow: visible; pointer-events: none; }
.links path { fill: none; stroke: var(--border); stroke-width: 1.5; transition: stroke var(--press-duration); }
.links path.played { stroke: var(--control-border); }
.links path.champion { stroke: var(--gold); stroke-width: 2; }
.links path.traced { stroke: var(--fg); stroke-width: 2; }
.links.draw path.champion { stroke-dasharray: 1; animation: draw var(--draw-duration) var(--move-ease) backwards; }
@keyframes draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }

.match { position: absolute; inline-size: ${card.width}px; block-size: ${card.height}px; display: block; }
.tall .match { block-size: 83px; }
.number {
  position: absolute; inset-inline-end: calc(100% + 6px); inset-block-start: 50%; translate: 0 -50%;
  color: var(--muted); font-size: var(--title-chip-size); line-height: 1;
}
.about {
  position: absolute; inset: auto 1px 100%; display: flex; gap: 8px; padding-block-end: 4px; overflow: hidden;
  color: var(--muted); font-size: var(--title-chip-size); line-height: 1.3; white-space: nowrap;
}
.about .pick { margin-inline-start: auto; overflow: hidden; text-overflow: ellipsis; }
.about .right { color: var(--up); }
.about .wrong { color: var(--down); }
${liveStyles}
.box {
  display: grid; grid-template-rows: 1fr 1fr; block-size: 100%; overflow: hidden;
  border: 1px solid var(--border); border-radius: var(--r); background: var(--panel); transition: border-color var(--press-duration);
}
.match:has(> a.open):hover .box { border-color: var(--control-border); }
.match.is-live .box { border-color: var(--soft); }
.match.waiting .box { border-color: var(--line); }
.side {
  display: flex; align-items: center; gap: 8px; inline-size: 100%; min-inline-size: 0; margin: 0; padding: 0 0 0 10px; border: 0; background: none;
  color: var(--soft); font: inherit; font-size: var(--compact-size); line-height: 1.2; text-align: start; transition: background-color var(--press-duration);
}
.side + .side { border-block-start: 1px solid var(--line); }
.seed { flex: none; inline-size: 15px; color: var(--muted); font-size: var(--title-chip-size); text-align: center; }
/* A long name takes a second line, so two teams that start the same can be told apart. */
.name { flex: 1; min-inline-size: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; line-height: 1.08; overflow-wrap: anywhere; }
.score { flex: none; display: grid; place-items: center; align-self: stretch; min-inline-size: 34px; padding-inline: 6px; color: var(--soft); font-weight: 600; }
.won { color: var(--fg); font-weight: 650; }
.won .score { background: var(--key); color: var(--fg); font-weight: 750; }
.lost, .lost .score { color: var(--muted); font-weight: 400; }
.nobody { color: var(--muted); font-size: var(--small-size); }
.champion .name, .champion .cup { color: var(--gold); }
.champion .cup { inline-size: 16px; block-size: 16px; margin-inline-end: 6px; }
.cup svg { display: block; inline-size: 100%; block-size: 100%; }
.side.me { box-shadow: inset 3px 0 var(--fg); }
.side.me:not(.champion) .name { color: var(--fg); }
.side.traced { background: var(--raised); }
.side.traced:not(.champion) .name { color: var(--fg); }
/* The whole match opens its page; it lies over the sides, whose names are in its label. */
a.open { position: absolute; inset: 0; border-radius: var(--r); }
a.open:focus-visible, button.side:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
button.side, a.open { scroll-margin: calc(var(--gb-bracket-top, 0px) + 48px) ${card.gapX}px 8px; }
button.side { cursor: pointer; -webkit-tap-highlight-color: transparent; }
button.side:hover { background: var(--raised); color: var(--fg); }
button.side:focus-visible { outline-offset: -2px; }
.mark { inline-size: 14px; block-size: 14px; border: 1.5px solid var(--control-border); border-radius: 50%; }
button.side:hover .mark { border-color: var(--fg); }
[aria-pressed="true"] { color: var(--fg); font-weight: 650; }
[aria-pressed="true"] .mark { border: 4px solid var(--green); }
.passed { color: var(--muted); }
.empty { margin: 0; color: var(--muted); }
${slashStyles}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }`;
