import { afterEach, describe, expect, test, vi } from "vitest";
import { type BracketMatch, type Side, fillBracket, planBracket } from "../src/bracket-plan.js";
import { GbBracket, type PickDetail } from "../src/bracket.js";

afterEach(() => document.body.replaceChildren());

const sides: Side[] = ["Kyoryu", "Shimada", "Ronin", "Sparrow"].map((name, i) => ({
  id: i + 1,
  name,
  seed: i + 1,
}));
const plan = planBracket(4);

function make(attributes: string[] = [], values: Partial<GbBracket> = {}): GbBracket {
  const element = document.createElement("gb-bracket") as GbBracket;
  for (const name of attributes) element.toggleAttribute(name, true);
  Object.assign(element, { sides, plan, ...values });
  document.body.append(element);
  return element;
}

const all = (element: GbBracket, selector: string) => [
  ...(element.shadowRoot?.querySelectorAll<HTMLElement>(selector) ?? []),
];
const texts = (element: GbBracket, selector: string) =>
  all(element, selector).map((node) => node.textContent);
const win = (matches: readonly BracketMatch[], id: number, winner: 0 | 1) =>
  fillBracket(matches.map((match) => (match.id === id ? { ...match, winner } : match)));

describe("gb-bracket", () => {
  test("a heading a round and a box a match, with where unknown sides come from", () => {
    const element = make();
    expect(texts(element, "h3")).toEqual([
      "Winners semifinals",
      "Winners final",
      "Losers round 1",
      "Losers final",
      "Grand final",
    ]);
    expect(all(element, ".match")).toHaveLength(6);
    expect(texts(element, ".name").slice(0, 6)).toEqual([
      "Kyoryu",
      "Sparrow",
      "Shimada",
      "Ronin",
      "Winner of 1",
      "Winner of 2",
    ]);
  });

  test("show draws one part, still naming matches of the other", () => {
    const element = make();
    element.setAttribute("show", "losers");
    expect(texts(element, "h3")).toEqual(["Losers round 1", "Losers final", "Grand final"]);
    expect(texts(element, ".name")[0]).toBe("Loser of 1");
  });

  test("the round's heading says what its matches share, a match what's its own", () => {
    const timed = plan.map((match) => ({ ...match, bestOf: 3, when: "Sat 20:00" }));
    const element = make([], { plan: timed });
    expect(texts(element, ".facts")[0]).toBe("Bo3 · Sat 20:00");
    expect(texts(element, ".about").join("")).toBe("");
    element.plan = timed.map((match) => (match.id === 1 ? { ...match, when: "Sat 21:00" } : match));
    expect(texts(element, ".facts")[0]).toBe("Bo3");
    expect(texts(element, ".about")[0]).toContain("Sat 21:00");
  });

  test("the winner of the last match is the champion, and only there gets the cup", () => {
    let done = plan;
    for (const { id } of plan) done = win(done, id as number, 0);
    const element = make([], { plan: done });
    expect(texts(element, ".side.champion .name")).toEqual(["Kyoryu"]);
    expect(all(element, "path.champion").length).toBe(2);
  });

  test("a match with a page is a link that says who plays; a script is no link", () => {
    const linked = plan.map((match) => ({
      ...match,
      href: match.id === 1 ? "/match/1" : "javascript:alert(1)",
    }));
    const links = all(make([], { plan: linked }), "a.open");
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute("aria-label")).toBe("Match 1: Kyoryu against Sparrow");
  });

  test("predicting: a pick goes on to the next match and is told to the app", () => {
    const element = make(["predict"]);
    const picked = vi.fn();
    element.addEventListener("pick", (event) => {
      picked((event as CustomEvent<PickDetail>).detail);
    });
    all(element, "button.side")[1]?.click();
    expect(texts(element, ".name")).toContain("Winner of 2");
    expect(texts(element, ".name").filter((name) => name === "Sparrow")).toHaveLength(2);
    expect(picked).toHaveBeenCalledWith({ match: 1, side: 4, picks: new Map([[1, 4]]) });
    expect(all(element, 'button[aria-pressed="true"]')).toHaveLength(1);
  });

  test("a decided match can't be picked", () => {
    expect(all(make(["predict"], { plan: win(plan, 1, 0) }), "button.side")).toHaveLength(2);
  });

  test("picks show as right, wrong or open, never by colour alone", () => {
    const picks = new Map([
      [1, 1],
      [2, 2],
    ]);
    const element = make([], { picks, plan: win(plan, 1, 1) });
    expect(texts(element, ".pick")).toEqual(["✕ Picked Kyoryu", "Picked Shimada"]);
    element.plan = win(plan, 1, 0);
    expect(texts(element, ".pick.right")).toEqual(["✓ Picked Kyoryu"]);
  });

  test("a result that comes in slashes over its match, not the ones already there", () => {
    const element = make([], { plan: win(plan, 1, 0) });
    expect(all(element, ".cut")).toHaveLength(0);
    element.plan = win(win(plan, 1, 0), 2, 0);
    expect(all(element, ".cut")).toHaveLength(1);
  });

  test("a refresh keeps the focus on the match", () => {
    const linked = plan.map((match) => ({ ...match, href: `/match/${match.id}` }));
    const element = make([], { plan: linked });
    const focused = () => element.shadowRoot?.activeElement?.getAttribute("data-key");
    all(element, "a.open")[1]?.focus();
    element.plan = [...linked];
    expect(focused()).toBe("2:open");
  });

  test("a pick that had the focus leaves it in the bracket once it's decided", () => {
    const mine = make(["predict"]);
    all(mine, "button.side")[0]?.focus();
    mine.plan = win(plan, 1, 0);
    expect(mine.shadowRoot?.activeElement).toBe(all(mine, ".scroll")[0]);
  });

  test("with no matches it says so", () => {
    expect(texts(make([], { plan: [] }), ".empty")).toEqual(["No bracket yet."]);
  });

  test("predicting says how many are picked, and how many later picks went", () => {
    const element = make(["predict"], { plan: planBracket(4, { format: "single" }) });
    const count = () => element.shadowRoot?.querySelector(".count")?.textContent;
    const pick = (id: string) => all(element, `[data-key="${id}"]`)[0]?.click();
    expect(count()).toBe("0 of 3 picked");
    pick("1:0");
    pick("2:0");
    pick("3:0");
    expect(count()).toBe("3 of 3 picked");
    pick("1:1");
    expect(count()).toBe("2 of 3 picked, 1 later pick cleared");
  });

  test("a pick says its match, and `me` marks the viewer's own rows", () => {
    const element = make(["predict"]);
    expect(all(element, "button.side")[0]?.getAttribute("aria-label")).toBe("Kyoryu, match 1");
    element.setAttribute("me", "1");
    expect(texts(element, ".me .name")).toEqual(["Kyoryu"]);
  });

  test("the champion is the final's winner, whatever order the matches come in", () => {
    let played = planBracket(4, { format: "single" });
    for (const id of [1, 2, 3]) played = win(played, id, 0);
    const element = make([], { plan: played.toReversed() });
    expect(texts(element, ".champion .name").at(-1)).toBe("Kyoryu");
    expect(all(element, ".side.champion").length).toBe(
      all(make([], { plan: played }), ".side.champion").length,
    );
  });

  test("the names of the rounds at the top of the screen stay there, hidden from screen readers", () => {
    const element = make();
    const shown = () =>
      all(element, ".heads .round").flatMap((name) => (name.hidden ? [] : [name.textContent]));
    const scroll = all(element, ".scroll")[0] as HTMLElement;
    const scrolledBy = (y: number) => {
      scroll.getBoundingClientRect = () => new DOMRect(0, -y, 300, 600);
      document.dispatchEvent(new Event("scroll"));
    };
    expect(shown()).toEqual([]);
    expect(all(element, ".heads")[0]?.getAttribute("aria-hidden")).toBe("true");
    scrolledBy(100);
    expect(shown()).toEqual(["Winners semifinals", "Winners final", "Grand final"]);
    scrolledBy(300);
    expect(shown()).toEqual(["Losers round 1", "Losers final"]);
    scrolledBy(900);
    expect(shown()).toEqual([]);
  });
});
