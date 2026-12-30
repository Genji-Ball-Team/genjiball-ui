import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type BracketMatch, planBracket } from "../src/bracket-plan.js";
import { GbScoreEntry, type ScoreDetail } from "../src/score-entry.js";

const [plain] = planBracket(2, { format: "single" }) as [BracketMatch];
const sides = [
  { id: 1, name: "Kyoryu" },
  { id: 2, name: "Ronin" },
];
let element: GbScoreEntry;
const saved = vi.fn();

beforeEach(() => {
  saved.mockClear();
  element = new GbScoreEntry();
  Object.assign(element, { sides, match: { ...plain, bestOf: 3 } });
  element.addEventListener("save", (event) => {
    saved((event as CustomEvent<ScoreDetail>).detail);
  });
  document.body.append(element);
});
afterEach(() => document.body.replaceChildren());

const root = () => element.shadowRoot as ShadowRoot;
const boxes = () => [...root().querySelectorAll<HTMLInputElement>('input[type="number"]')];
const status = () => root().querySelector(".status")?.textContent;
const submit = () =>
  root()
    .querySelector("form")
    ?.dispatchEvent(new Event("submit", { cancelable: true }));
function type(at: number, value: number | ""): void {
  const box = boxes()[at];
  if (!box) throw new Error(`no box ${at}`);
  box.value = String(value);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}

test("it asks for the next game until the match is decided", () => {
  expect(boxes()).toHaveLength(2);
  expect(status()).toBe("First to 2");
  type(0, 15);
  type(1, 9);
  expect(boxes()).toHaveLength(4);
  type(2, 15);
  type(3, 12);
  expect(boxes()).toHaveLength(4);
  expect(status()).toBe("Kyoryu wins 2–0");
  submit();
  expect(saved).toHaveBeenCalledWith({
    match: 1,
    games: [
      [15, 9],
      [15, 12],
    ],
    winner: 0,
    forfeit: false,
  });
});

test("a match that isn't decided can't be saved", () => {
  type(0, 15);
  type(1, 9);
  submit();
  expect(saved).not.toHaveBeenCalled();
  expect(root().querySelector("gb-button")?.hasAttribute("disabled")).toBe(true);
});

test("a level game is called out", () => {
  type(0, 15);
  type(1, 15);
  expect(status()).toBe("⚠ Game 1 can't end level.");
  submit();
  expect(saved).not.toHaveBeenCalled();
});

test("correcting a score so the match ends earlier asks about the game after it", () => {
  for (const [at, points] of [15, 9, 9, 15, 15, 3].entries()) type(at, points);
  expect(status()).toBe("Kyoryu wins 2–1");
  type(2, 15);
  type(3, 9);
  expect(status()).toBe("⚠ There are games after the match was won.");
  type(4, "");
  type(5, "");
  expect(boxes()).toHaveLength(4);
  expect(status()).toBe("Kyoryu wins 2–0");
});

test("who gives up loses, whatever was played, and only one can", () => {
  const [kyoryu, ronin] = root().querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
  kyoryu?.click();
  expect(status()).toBe("Ronin wins by forfeit");
  expect(root().querySelector(".void")).not.toBeNull();
  ronin?.click();
  expect(kyoryu?.checked).toBe(false);
  submit();
  expect(saved).toHaveBeenCalledWith({ match: 1, games: [], winner: 0, forfeit: true });
});

test("a saved result comes back to be corrected", () => {
  element.match = {
    ...plain,
    bestOf: 3,
    winner: 1,
    games: [
      [3, 15],
      [4, 15],
    ],
  };
  expect(boxes().map((box) => box.value)).toEqual(["3", "15", "4", "15"]);
  expect(status()).toBe("Ronin wins 2–0");
});

test("nothing can be saved before both sides are known", () => {
  element.match = { ...plain, sides: [1, null] };
  type(0, 15);
  type(1, 8);
  submit();
  root().querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
  submit();
  expect(saved).not.toHaveBeenCalled();
  expect(status()).toBe("⚠ It isn't known yet who plays.");
});

test("giving up doesn't throw away games with a score missing", () => {
  for (const [at, points] of [15, 9, 9, 15, 15, 3].entries()) type(at, points);
  type(1, "");
  root().querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
  expect(status()).toBe("⚠ Game 1 misses a score.");
  submit();
  expect(saved).not.toHaveBeenCalled();
});

test("new names keep what's typed in; no match shows no form", () => {
  type(0, 15);
  element.sides = [{ id: 1, name: "Kyoryu II" }, ...sides.slice(1)];
  expect(boxes()[0]?.value).toBe("15");
  expect(boxes()[0]?.getAttribute("aria-label")).toBe("Game 1, Kyoryu II");
  element.match = undefined;
  expect(root().querySelector("form")?.hidden).toBe(true);
  expect(boxes()).toHaveLength(0);
});

test("a refresh of the same match keeps what's typed, a new result replaces it", () => {
  type(0, 15);
  element.match = structuredClone({ ...plain, bestOf: 3 });
  expect(boxes()[0]?.value).toBe("15");
  element.match = { ...plain, bestOf: 3, games: [[9, 15]] };
  expect(boxes()[0]?.value).toBe("9");
});
