import { afterEach, expect, test, vi } from "vitest";
import { champion } from "../src/champion.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const reduceMotion = (matches: boolean) =>
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches } as MediaQueryList);

const screenOf = (width: number, height: number) => {
  vi.stubGlobal("innerWidth", width);
  vi.stubGlobal("innerHeight", height);
};

const dialogOf = () =>
  document.querySelector("gb-champion")?.shadowRoot?.querySelector("dialog") as HTMLDialogElement;

test("says who won what, and a team's players", () => {
  reduceMotion(false);
  void champion({ name: "Night Shift", tournament: "October Cup", members: ["Kyoryu", "Koi"] });
  const dialog = dialogOf();
  expect(dialog.open).toBe(true);
  expect(dialog.classList.contains("play")).toBe(true);
  expect(dialog.querySelector("#title")?.textContent).toBe("Winner of October Cup");
  expect(dialog.querySelector("#reached")?.textContent).toBe("Night Shift");
  expect(dialog.querySelector(".members")?.textContent).toBe("Kyoryu, Koi");
});

test("the winner's path runs from the edge of the screen to its middle, unbroken", () => {
  screenOf(1400, 800);
  void champion({ name: "Kyoryu", tournament: "October Cup" });
  const path = [...dialogOf().querySelectorAll(".bracket .won")].map((line) =>
    (line.getAttribute("d") ?? "").replace(/[MHV]/g, " ").trim().split(/\s+/).map(Number),
  );
  expect(path).toHaveLength(4);
  expect(path[0]?.[0]).toBe(0);
  // Each line starts where the one before it ended: "x y H x V y".
  path.slice(1).forEach((line, at) => {
    const before = path[at];
    expect([line[0], line[1]]).toEqual([before?.[2], before?.[3]]);
  });
  expect([path[3]?.[1], path[3]?.[2]]).toEqual([400, 700]);
});

test("a name of several words goes over two lines on a phone, one on a wide screen", () => {
  screenOf(390, 844);
  void champion({ name: "Hanzo's Little Brother", tournament: "October Cup" });
  expect(dialogOf().querySelector("#reached")?.textContent).toBe("Hanzo's\nLittle Brother");
  dialogOf().click();
  screenOf(1280, 800);
  void champion({ name: "Hanzo's Little Brother", tournament: "October Cup" });
  expect(dialogOf().querySelector("#reached")?.textContent).toBe("Hanzo's Little Brother");
});

test("under reduced motion nothing plays, and a key ends it", async () => {
  reduceMotion(true);
  const done = champion({ name: "Kyoryu", tournament: "October Cup" });
  expect(dialogOf().classList.contains("play")).toBe(false);
  dialogOf().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await done;
  expect(document.querySelector("gb-champion")).toBeNull();
});
