import { afterEach, expect, test, vi } from "vitest";
import { durationMs, enter, motionAllowed, slideMarker } from "../src/motion.js";

afterEach(() => {
  vi.restoreAllMocks();
});

test("duration tokens in seconds or milliseconds", () => {
  expect(durationMs("0.6s")).toBe(600);
  expect(durationMs("150ms")).toBe(150);
});

test("motion is off under reduced motion and on a page in the background", () => {
  const media = vi
    .spyOn(window, "matchMedia")
    .mockReturnValue({ matches: false } as MediaQueryList);
  expect(motionAllowed()).toBe(true);
  media.mockReturnValue({ matches: true } as MediaQueryList);
  expect(motionAllowed()).toBe(false);
  media.mockReturnValue({ matches: false } as MediaQueryList);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  expect(motionAllowed()).toBe(false);
});

/** An element whose `animate` is recorded, laid out at `left`, `width` wide. */
function animated(left = 0, width = 0) {
  const element = document.createElement("div");
  const animate = vi.fn<Element["animate"]>();
  element.animate = animate;
  element.getBoundingClientRect = () => new DOMRect(left, 0, width, 32);
  return { element, animate };
}

const allowMotion = (allowed: boolean) =>
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: !allowed } as MediaQueryList);

test("the first twelve rows enter one after another, the rest just show", () => {
  allowMotion(true);
  const rows = Array.from({ length: 20 }, () => animated());
  const box = document.createElement("div");
  box.append(...rows.map((row) => row.element));
  enter(box);
  const delays = rows.map(
    (row) => (row.animate.mock.calls[0]?.[1] as KeyframeAnimationOptions | undefined)?.delay,
  );
  expect(delays.slice(0, 3)).toEqual([0, 25, 50]);
  expect(delays[11]).toBe(275);
  for (const row of rows.slice(12)) expect(row.animate).not.toHaveBeenCalled();
});

test("the marker slides from the old choice's place to the new one", () => {
  allowMotion(true);
  const from = animated(10, 60);
  const to = animated(100, 80);
  slideMarker(from.element, to.element);
  expect(to.animate).toHaveBeenCalledWith(
    [{ left: "-90px", right: "110px" }, {}],
    expect.objectContaining({ pseudoElement: "::before" }),
  );
  expect(from.animate).not.toHaveBeenCalled();
});

test("under reduced motion rows and markers are just there", () => {
  allowMotion(false);
  const row = animated(0, 10);
  const box = document.createElement("div");
  box.append(row.element);
  enter(box);
  slideMarker(animated(50, 10).element, row.element);
  expect(row.animate).not.toHaveBeenCalled();
});
