import { afterEach, expect, test, vi } from "vitest";
import {
  durationMs,
  enter,
  moveRow,
  motionAllowed,
  rearrange,
  rollOver,
  slideMarker,
  whenSeen,
} from "../src/motion.js";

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

type Rows = ReturnType<typeof rowsIn>[number];

/** Rows laid out one under the other, 40px each, in whatever order they're in. */
function rowsIn(box: Element, count: number) {
  return Array.from({ length: count }, () => {
    const { element, animate } = animated();
    element.getBoundingClientRect = () =>
      new DOMRect(0, [...box.children].indexOf(element) * 40, 300, 40);
    const controls = { pause: vi.fn<() => void>(), play: vi.fn<() => void>() };
    animate.mockReturnValue(controls as unknown as Animation);
    return { element, animate, controls };
  });
}

const movedBy = ({ animate }: { animate: { mock: { calls: unknown[][] } } }) =>
  (animate.mock.calls[0]?.[0] as Keyframe[] | undefined)?.[0]?.["translate"];

test("rearrange: a new row rises in, the ones below it slide down, the rest stay", () => {
  allowMotion(true);
  const box = document.createElement("div");
  const [a, b, added] = rowsIn(box, 3) as [Rows, Rows, Rows];
  box.append(a.element, b.element);
  rearrange(box, () => b.element.before(added.element));
  expect(movedBy(a)).toBeUndefined();
  expect(movedBy(b)).toBe("0 -40px");
  expect(movedBy(added)).toBe("0 12px");
});

test("moveRow: a row that climbed starts where it was, and the ones it passed one place up", () => {
  allowMotion(true);
  const box = document.createElement("div");
  const rows = rowsIn(box, 5);
  box.append(...rows.map((row) => row.element));
  const go = moveRow([...box.children], 3, 1);
  expect(rows.map(movedBy)).toEqual([undefined, "0 80px", "0 -40px", "0 -40px", undefined]);
  expect(rows[1]?.controls.pause).toHaveBeenCalled();
  expect(rows[1]?.controls.play).not.toHaveBeenCalled();
  go?.();
  expect(rows[1]?.controls.play).toHaveBeenCalled();
});

test("moveRow: a row that fell, one that didn't move, and reduced motion", () => {
  allowMotion(true);
  const box = document.createElement("div");
  const rows = rowsIn(box, 4);
  box.append(...rows.map((row) => row.element));
  moveRow([...box.children], 0, 2);
  expect(rows.map(movedBy)).toEqual(["0 40px", "0 40px", "0 -80px", undefined]);
  expect(moveRow([...box.children], 2, 2)).toBeUndefined();
  expect(moveRow([...box.children], 9, 2)).toBeUndefined();
  allowMotion(false);
  expect(moveRow([...box.children], 0, 2)).toBeUndefined();
});

test("a figure rolls over from below when it grew, from above when it shrank", () => {
  allowMotion(true);
  const [up, down] = [animated(), animated()];
  rollOver(up.element, true);
  rollOver(down.element, false);
  expect([movedBy(up), movedBy(down)]).toEqual(["0 0.5em", "0 -0.5em"]);
});
