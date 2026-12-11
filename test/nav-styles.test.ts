import { expect, test } from "vitest";
import { earlyStyles } from "../src/nav-styles.js";

test("base.css gets the nav and segmented styles, so a header looks right before its scripts load", () => {
  expect(earlyStyles).toContain("gb-nav {");
  expect(earlyStyles).toContain("gb-nav > a {");
  expect(earlyStyles).toContain("gb-segmented {");
});
