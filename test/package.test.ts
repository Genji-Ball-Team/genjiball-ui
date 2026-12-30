import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { icons } from "../src/icons.js";

type Target = string | { default: string };
const { exports } = JSON.parse(readFileSync("package.json", "utf8")) as {
  exports: Record<string, Target>;
};

/** Resolves `specifier` (`./icons/search.svg`) the way Node does for a `*` pattern. */
function resolve(specifier: string): string | undefined {
  for (const [key, value] of Object.entries(exports)) {
    const target = typeof value === "string" ? value : value.default;
    if (!key.includes("*")) {
      if (key === specifier) return target;
      continue;
    }
    const [start = "", end = ""] = key.split("*");
    if (
      specifier.startsWith(start) &&
      specifier.endsWith(end) &&
      specifier.length >= key.length - 1
    )
      return target.replace("*", specifier.slice(start.length, specifier.length - end.length));
  }
  return undefined;
}

test("the exports reach what the build ships", () => {
  expect(resolve("./button.js")).toBe("./dist/button.js");
  expect(resolve("./tokens.css")).toBe("./dist/tokens.css");
  expect(resolve("./package.json")).toBe("./package.json");
  for (const name of Object.keys(icons))
    expect(resolve(`./icons/${name}.svg`)).toBe(`./dist/icons/${name}.svg`);
  for (const font of ["saira-latin.woff2", "saira-latin-ext.woff2", "OFL.txt"])
    expect(resolve(`./fonts/${font}`)).toBe(`./dist/fonts/${font}`);
});
