import { afterEach, expect, test, vi } from "vitest";
import { rankUp } from "../src/rank-up.js";

const from = { tier: "ascendant", label: "Ascendant" } as const;
const to = { tier: "champion", label: "Champion" } as const;

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

const reduceMotion = (matches: boolean) =>
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches } as MediaQueryList);

const dialogOf = () =>
  document.querySelector("gb-rank-up")?.shadowRoot?.querySelector("dialog") as HTMLDialogElement;

test("says the tier reached, and counts the rating up to the new one", () => {
  vi.useFakeTimers();
  reduceMotion(false);
  void rankUp({ from, to, rating: { from: 2287, to: 2314 } });
  const dialog = dialogOf();
  expect(dialog.open).toBe(true);
  expect(dialog.getAttribute("aria-labelledby")).toBe("title reached");
  expect(dialog.querySelector("#title")?.textContent).toBe("You reached");
  expect(dialog.querySelector("#reached")?.textContent).toBe("Champion");
  expect(dialog.classList.contains("play")).toBe(true);
  expect(dialog.querySelectorAll(".half")).toHaveLength(2);
  const count = dialog.querySelector("gb-count");
  expect(count?.getAttribute("value")).toBe("2287");
  vi.advanceTimersByTime(2000);
  expect(count?.getAttribute("value")).toBe("2314");
});

test("a click ends it: it resolves and leaves the page", async () => {
  const done = rankUp({ from, to });
  dialogOf().click();
  await done;
  expect(document.querySelector("gb-rank-up")).toBeNull();
});

test("a first tier has no old name to cut, and no rating shows no number", () => {
  void rankUp({ to });
  expect(dialogOf().querySelector(".half")).toBeNull();
  expect(dialogOf().querySelector<HTMLElement>(".rating")?.hidden).toBe(true);
});

test("under reduced motion nothing plays", () => {
  reduceMotion(true);
  void rankUp({ from, to });
  expect(dialogOf().classList.contains("play")).toBe(false);
});

test("any key ends it, but not one held down from before, nor a shortcut", async () => {
  const press = (init: KeyboardEventInit) =>
    dialogOf().dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));
  const done = rankUp({ from, to });
  press({ key: "Enter", repeat: true });
  press({ key: "s", metaKey: true });
  press({ key: "Shift" });
  expect(dialogOf().open).toBe(true);
  press({ key: "x" });
  await done;
  expect(document.querySelector("gb-rank-up")).toBeNull();
});

test("taken off the page by something else, it still resolves", async () => {
  const done = rankUp({ from, to });
  document.querySelector("gb-rank-up")?.remove();
  await done;
  expect(document.querySelector("gb-rank-up")).toBeNull();
});
