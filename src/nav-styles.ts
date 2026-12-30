/**
 * The styles of the nav, the segmented switch and the tabs, as plain strings with no DOM code, so
 * the build can also write them into base.css (scripts/build-assets.js). A page's header is then
 * drawn right from its first paint, before the component scripts load.
 */

/** The green bar's distance from the item's sides: its padding. */
export const markerInset = "0.65rem";

/**
 * The brand sheet's nav item, shared with the tabs: muted text, and the active one on `raised` in
 * full text colour with its icon in green. An item without an icon gets a short green bar instead,
 * so green always marks the active item. `active` is the selector for the active state. The fill and
 * the bar are pseudo-elements, so `slideMarker` (motion.ts) can move them without moving the text; the
 * box around the items is `isolation: isolate`, which keeps the fill behind every item's text.
 */
export function itemStyles(item: string, active: string): string {
  return `${item} {
  position: relative; display: inline-flex; flex: none; align-items: center; gap: 6px; block-size: 32px; margin: 0;
  padding: 0 ${markerInset}; border: 0; border-radius: var(--r); background: none; color: var(--muted);
  font: inherit; font-size: var(--compact-size); font-weight: 550; line-height: 1; text-decoration: none; white-space: nowrap;
  cursor: pointer; -webkit-tap-highlight-color: transparent; transition: color var(--press-duration);
}
${item}:hover { color: var(--soft); }
${item}:active { color: var(--fg); }
${item}:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
${item} > gb-icon { inline-size: 18px; block-size: 18px; }
${item}${active} { color: var(--fg); }
${item}${active}::before {
  content: ""; position: absolute; inset: 0; z-index: -1; border-radius: inherit; background: var(--raised);
}
${item}${active} > gb-icon { color: var(--green); }
${item}${active}:not(:has(> gb-icon))::after {
  content: ""; position: absolute; inset-inline: ${markerInset}; inset-block-end: 4px; block-size: 2px;
  border-radius: 1px; background: var(--green); view-transition-name: var(--gb-marker-name, none);
}
@media (pointer: coarse) { ${item} { block-size: 40px; } }
/* With the system's own colours a fill doesn't show: an outline marks the active one. */
@media (forced-colors: active) { ${item}${active}::before { border: 2px solid Highlight; } }
@media (prefers-reduced-motion: reduce) { ${item} { transition: none; } }`;
}

/**
 * One row that scrolls sideways on a narrow screen rather than wrapping, so the items stay in
 * reading order and the page below doesn't move. A scrolling box clips what's outside it, so 4px of
 * padding (taken back with a negative margin) keeps the focus ring whole.
 */
export const rowStyles =
  "display: flex; isolation: isolate; gap: 4px; margin: -4px; padding: 4px; overflow-x: auto; scrollbar-width: none;";

export const navStyles = `gb-nav { ${rowStyles} }
gb-nav[hidden] { display: none; }
gb-nav::-webkit-scrollbar { display: none; }
${itemStyles("gb-nav > a", '[aria-current]:not([aria-current="false"])')}`;

export const segmentedStyles = `gb-segmented {
  display: inline-flex; isolation: isolate; gap: 2px; padding: 3px; vertical-align: middle;
  border: 1px solid var(--border); border-radius: calc(var(--r) + 2px); background: var(--panel);
}
gb-segmented[hidden] { display: none; }
${itemStyles(
  "gb-segmented > :is(button, a)",
  ':is([aria-checked="true"], [aria-current]:not([aria-current="false"]))',
)}
/* The track already has the 6px corners; the options inside it step down to the small radius. */
gb-segmented > :is(button, a) { border-radius: var(--r-chip); }
/* The choice is a lit key in the track: its fill says it, so it needs no green bar. */
gb-segmented > :is(button, a)::before { box-shadow: inset 0 1px color-mix(in oklab, var(--fg) 14%, transparent); }
gb-segmented > :is(button, a):is([aria-checked="true"], [aria-current]:not([aria-current="false"]))::before { background: var(--key); }
gb-segmented > :is(button, a)::after { display: none; }
gb-segmented > button:disabled { cursor: not-allowed; opacity: 0.5; }`;

/** What the build adds to base.css: the styles of the components a page shows before its scripts run. */
export const earlyStyles = [navStyles, segmentedStyles].join("\n");
