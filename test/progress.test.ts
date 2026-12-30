import { afterEach, expect, test } from "vitest";
import type { GbProgress } from "../src/progress.js";
import "../src/progress.js";

afterEach(() => document.body.replaceChildren());

function make(attributes: string): GbProgress {
  document.body.innerHTML = `<gb-progress ${attributes}></gb-progress>`;
  return document.querySelector("gb-progress") as GbProgress;
}

const share = (element: GbProgress) =>
  Number(
    element.shadowRoot?.querySelector<HTMLElement>(".fill")?.style.getPropertyValue("--share"),
  );

test.each([
  ['min="2100" max="2300" value="2250"', 0.75],
  ['value="0.4"', 0.4],
  ['max="20" value="25"', 1],
  ['min="10" max="20" value="3"', 0],
  ['min="5" max="5" value="5"', 0],
  ['max="20" value="soon"', 0],
])("%s fills %d of the bar", (attributes, expected) => {
  expect(share(make(attributes))).toBeCloseTo(expected);
});

test("screen readers get a named meter with its numbers, kept up to date", () => {
  const element = make('label="Rating to Champion" min="2100" max="2300" value="2249"');
  expect(element.getAttribute("role")).toBe("meter");
  expect(element.getAttribute("aria-label")).toBe("Rating to Champion");
  element.value = 2260;
  expect(element.getAttribute("aria-valuenow")).toBe("2260");
  expect(element.getAttribute("aria-valuemin")).toBe("2100");
  expect(element.getAttribute("aria-valuemax")).toBe("2300");
});

test("a label taken away takes its spoken name with it, never the page's own", () => {
  const element = document.createElement("gb-progress");
  document.body.append(element);
  element.setAttribute("label", "To Master");
  expect(element.getAttribute("aria-label")).toBe("To Master");
  element.removeAttribute("label");
  expect(element.hasAttribute("aria-label")).toBe(false);
  element.setAttribute("aria-label", "Upload");
  element.setAttribute("value", "3");
  expect(element.getAttribute("aria-label")).toBe("Upload");
});
