import { expect, test } from "vitest";
import { optionValue } from "../src/option-value.js";

test("an option's value is its value attribute, else its trimmed text", () => {
  const button = document.createElement("button");
  button.textContent = "  No tier ";
  expect(optionValue(button)).toBe("No tier");
  button.setAttribute("value", "none");
  expect(optionValue(button)).toBe("none");
  button.setAttribute("value", "");
  expect(optionValue(button)).toBe("");
});
