/** The rank tiers and their colours as CSS, with no DOM code, so the build can use it too. */
export type Tier =
  "rookie" | "apprentice" | "master" | "grandmaster" | "ascendant" | "champion" | "sovereign";

/** The rank tiers, lowest first. Their colours are the `t-` tokens. */
export const tiers: readonly Tier[] = [
  "rookie",
  "apprentice",
  "master",
  "grandmaster",
  "ascendant",
  "champion",
  "sovereign",
];

/** A rule per tier that sets `property` to its colour, on what `selector` picks for it. */
export function tierRules(selector: (tier: Tier) => string, property: string): string {
  return tiers.map((tier) => `${selector(tier)} { ${property}: var(--t-${tier}); }`).join("\n");
}

/** Muted text on a wash: a little lighter, since the light takes away from its contrast. */
export const washedMuted = "color-mix(in oklab, var(--soft) 84%, var(--bg))";

/**
 * For any element with `data-tier="champion"`: `--tier` is that tier's colour, and `.gb-wash` lays a
 * faint light of it over the element's start (brand.md, Rank tiers).
 */
export const tierStyles = `${tierRules((tier) => `[data-tier="${tier}"]`, "--tier")}
.gb-wash[data-tier] {
  --muted: ${washedMuted};
  background-image: linear-gradient(100deg, color-mix(in oklab, var(--tier) var(--gb-wash, 9%), transparent), transparent 62%);
}`;
