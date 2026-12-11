import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { earlyStyles } from "../src/nav-styles.js";

test("base.css gets the nav and segmented styles, so a header looks right before its scripts load", () => {
  expect(earlyStyles).toContain("gb-nav {");
  expect(earlyStyles).toContain("gb-nav > a {");
  expect(earlyStyles).toContain("gb-segmented {");
});

test("base.css sizes the components a page shows before their scripts load, and hides the popover's box", () => {
  const css = readFileSync("src/base.css", "utf8");
  for (const rule of [
    "gb-skeleton:where(:not(:defined, [hidden]))",
    "gb-button:where(:not(:defined, [hidden]))",
    "gb-search:where(:not(:defined, [hidden]))",
    "> :last-child:not(:first-child)",
  ])
    expect(css).toContain(rule);
});
