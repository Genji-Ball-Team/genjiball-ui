import { afterEach, expect, test } from "vitest";
import { type BracketMatch, type Side, planBracket } from "../src/bracket-plan.js";
import { GbMatch } from "../src/match.js";
import { GbPodium } from "../src/podium.js";
import { GbTeam } from "../src/team.js";

afterEach(() => document.body.replaceChildren());

const [first] = planBracket(2, { format: "single" }) as [BracketMatch];
const solo: Side[] = [
  { id: 1, name: "Kyoryu", members: [{ name: "Kyoryu", tier: "sovereign" }] },
  { id: 2, name: "Ronin", members: [{ name: "Ronin", tier: "champion" }] },
];
const team: Side = {
  id: 3,
  name: "Night Shift",
  region: "EU",
  members: [{ name: "Mochi", tier: "master" }, { name: "Koi" }],
};

function put<T extends HTMLElement>(element: T, values: Partial<T>): T {
  Object.assign(element, values);
  document.body.append(element);
  return element;
}
const texts = (element: HTMLElement, selector: string) =>
  [...(element.shadowRoot?.querySelectorAll(selector) ?? [])].map((node) => node.textContent);

test("a match shows the games won and each game's points", () => {
  const games = [
    [15, 9],
    [10, 15],
    [15, 13],
  ] as const;
  const match = { ...first, bestOf: 3, games, winner: 0 as const };
  const element = put(new GbMatch(), { sides: solo, match });
  expect(texts(element, ".score")).toEqual(["21"]);
  expect(texts(element, ".game")).toEqual(["15–9", "10–15", "15–13"]);
  expect(texts(element, ".lost .name")).toEqual(["Ronin"]);
  expect(texts(element, ".cup")).toEqual([]);
  element.setAttribute("final", "");
  expect(texts(element, ".champion .name")).toEqual(["Kyoryu"]);
});

test("a player has a tier bar, a team lists its players instead", () => {
  const match = { ...first, sides: [1, 3] as const };
  const element = put(new GbMatch(), { sides: [...solo, team], match });
  const main = element.shadowRoot?.querySelector<HTMLElement>(".main");
  expect(main?.dataset.home).toBe("sovereign");
  expect(main?.dataset.away).toBeUndefined();
  expect(texts(element, "li")).toEqual(["MochiMaster", "Koi"]);
  expect(texts(element, ".score")).toEqual(["vs"]);
});

test("the predictions' shares add up to 100, with no picks at all too", () => {
  const element = put(new GbMatch(), { sides: solo, match: first, split: [1, 2] });
  expect(texts(element, ".picks > span")).toEqual(["Predictions", "33%", "67%"]);
  element.split = [0, 0];
  expect(texts(element, ".picks > span")).toEqual(["Predictions", "50%", "50%"]);
});

test("a podium lists the first three in order, a team with its players", () => {
  const element = put(new GbPodium(), { places: [team, ...solo, { id: 9, name: "Fourth" }] });
  expect(texts(element, ".name")).toEqual(["Night Shift", "Kyoryu", "Ronin"]);
  expect(texts(element, ".players")).toEqual(["Mochi, Koi"]);
  element.setAttribute("compact", "");
  expect(texts(element, ".players")).toEqual([]);
  element.places = [];
  expect(texts(element, ".empty")).toEqual(["No results yet."]);
});

test("a team shows the spots still free", () => {
  const element = document.createElement("gb-team") as GbTeam;
  element.setAttribute("size", "3");
  put(element, { team });
  expect(texts(element, "li")).toEqual(["MochiMaster", "Koi", "Open spot"]);
  element.setAttribute("size", "1");
  expect(texts(element, ".open")).toEqual([]);
});
