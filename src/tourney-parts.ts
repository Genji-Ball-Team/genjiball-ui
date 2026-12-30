/** What the tournament components share: small elements, a side's name, a match's facts in words. */
import type { BracketMatch, Id, Side } from "./bracket-plan.js";
import "./chip.js";
import { iconSvg } from "./icons.js";
import type { Tier } from "./tiers.js";

type Child = Node | string | null | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children.filter((child) => child !== null && child !== undefined));
  return element;
}

/** The styles, then what a component's shadow root starts with. */
export function styleOf(css: string): HTMLStyleElement {
  const style = document.createElement("style");
  style.textContent = css;
  return style;
}

/** `href` when it's a web page; anything else, `javascript:` say, is no link. */
export function safeHref(href: string | undefined): string | undefined {
  if (!href) return undefined;
  try {
    const { protocol } = new URL(href, location.href);
    return ["http:", "https:", location.protocol].includes(protocol) ? href : undefined;
  } catch {
    return undefined;
  }
}

/** A name, as a link when it has a page. */
export function nameOf(who: { name: string; href?: string }, className: string): HTMLElement {
  const href = safeHref(who.href);
  if (!href) return el("span", className, who.name);
  const link = el("a", className, who.name);
  link.href = href;
  return link;
}

/** A small grey or tier-coloured chip. */
export function chip(text: string, tier?: Tier): HTMLElement {
  const element = document.createElement("gb-chip");
  element.textContent = text;
  if (tier) element.setAttribute("tier", tier);
  return element;
}

/** A tier's name on its chip: "Grandmaster". */
export const tierName = (tier: Tier): string => tier.charAt(0).toUpperCase() + tier.slice(1);

/** The tourney cup, decorative. */
export function cup(): HTMLElement {
  const icon = el("span", "cup");
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = iconSvg("tourney");
  return icon;
}

export const liveTag = (): HTMLElement => el("span", "live", "Live");

// The dot is a plain mark next to the word. It doesn't blink: nothing at rest moves (brand.md, Motion).
export const liveStyles = `.live { display: inline-flex; align-items: center; gap: 5px; color: var(--fg); font-weight: 700; }
.live::before { content: ""; inline-size: 6px; block-size: 6px; border-radius: 50%; background: var(--fg); }`;

/** The sides by their id. */
export const byId = (sides: readonly Side[]): Map<Id, Side> =>
  new Map(sides.map((side) => [side.id, side]));

/** "Bo3", or nothing for a single game. */
export const formatOf = ({ bestOf }: Pick<BracketMatch, "bestOf">): string =>
  bestOf && bestOf > 1 ? `Bo${bestOf}` : "";
