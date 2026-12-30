import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GbCountdown, timeLeft } from "../src/countdown.js";

const now = Date.parse("2027-01-09T18:00:00Z");
beforeEach(() => {
  vi.useFakeTimers({ now });
});
afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

const shown = (element: GbCountdown) => element.shadowRoot?.lastChild?.textContent;
function make(seconds: number): GbCountdown {
  const element = new GbCountdown();
  element.to = new Date(now + seconds * 1000).toISOString();
  document.body.append(element);
  return element;
}

test.each([
  [187_200, "2 d 4 h"],
  [11_520, "3 h 12 min"],
  [3660, "1 h 1 min"],
  [3659.5, "1 h 1 min"],
  [3600, "1 h 0 min"],
  [3599, "59:59"],
  [65, "1:05"],
  [1, "0:01"],
])("%d seconds are %s", (seconds, text) => {
  expect(timeLeft(seconds * 1000)).toBe(text);
});

test("it counts down, then says so once", () => {
  const element = make(3);
  const done = vi.fn();
  element.addEventListener("done", done);
  expect(shown(element)).toBe("0:03");
  vi.advanceTimersByTime(1000);
  expect(shown(element)).toBe("0:02");
  vi.advanceTimersByTime(5000);
  expect(shown(element)).toBe("Now");
  expect(done).toHaveBeenCalledTimes(1);
});

test("a time already past or missing fires nothing", () => {
  const element = make(-60);
  element.setAttribute("done", "Started");
  expect(shown(element)).toBe("Started");
  element.to = "soon";
  expect(shown(element)).toBe("");
  expect(vi.getTimerCount()).toBe(0);
});
