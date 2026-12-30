import { expect, test } from "vitest";
import { defineElement, upgradeProperties } from "../src/define.js";

test("defineElement registers a name once and skips repeats", () => {
  class First extends HTMLElement {}
  class Second extends HTMLElement {}
  defineElement("gb-define-test", First);
  defineElement("gb-define-test", Second);
  expect(customElements.get("gb-define-test")).toBe(First);
});

test("upgradeProperties takes a property set before the class was defined through its setter", () => {
  const element = document.createElement("gb-upgrade-test") as HTMLElement & { value?: number };
  element.value = 2;
  document.body.append(element);
  class Late extends HTMLElement {
    #value = 0;
    constructor() {
      super();
      upgradeProperties(this, ["value"]);
    }
    get value(): number {
      return this.#value;
    }
    set value(value: number) {
      this.#value = value * 10;
    }
  }
  defineElement("gb-upgrade-test", Late);
  expect(Object.hasOwn(element, "value")).toBe(false);
  expect(element.value).toBe(20);
  element.remove();
});

test("a component keeps data the app gave it before its script loaded", async () => {
  const row = document.createElement("gb-form-row") as HTMLElement & { results?: unknown };
  row.results = [{ place: 1, players: 6, href: "/match?id=1" }];
  const search = document.createElement("gb-search") as HTMLElement & { results?: unknown };
  search.results = [{ name: "Kyoryu" }];
  document.body.append(row, search);
  await import("../src/form-row.js");
  await import("../src/search.js");
  expect(row.querySelectorAll("a")).toHaveLength(1);
  expect(search.results).toEqual([{ name: "Kyoryu" }]);
  expect(Object.hasOwn(search, "results")).toBe(false);
  row.remove();
  search.remove();
});
