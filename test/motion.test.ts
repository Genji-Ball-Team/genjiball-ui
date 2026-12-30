import { afterEach, expect, test, vi } from "vitest";
import { durationMs, enter, motionAllowed, slideMarker, whenSeen } from "../src/motion.js";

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

test("the first twelve rows enter one after another, the rest with the twelfth", () => {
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
  expect(delays.slice(12)).toEqual(Array(8).fill(275));
});

test("rows in place of placeholders fade in on their spot, all at once", () => {
  allowMotion(true);
  const rows = [animated(), animated()];
  const box = document.createElement("div");
  box.append(...rows.map((row) => row.element));
  enter(box, { replacing: true });
  for (const row of rows)
    expect(row.animate).toHaveBeenCalledExactlyOnceWith([{ opacity: 0.4 }, {}], { duration: 120 });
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

test("seen is a fifth of it, or half a screen of something taller", () => {
  let see: (entries: Partial<IntersectionObserverEntry>[]) => void = () => undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof see) {
        see = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  const entry = (intersectionRatio: number, height: number) => [
    { isIntersecting: true, intersectionRatio, intersectionRect: new DOMRect(0, 0, 10, height) },
  ];
  const small = vi.fn();
  whenSeen(document.createElement("div"), small);
  see(entry(0.05, 10));
  expect(small).not.toHaveBeenCalled();
  see(entry(0.2, 40));
  expect(small).toHaveBeenCalledOnce();
  const tall = vi.fn();
  whenSeen(document.createElement("div"), tall);
  see(entry(0.1, window.innerHeight / 2));
  expect(tall).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
});
