import "./chip.js";
import type { Tier } from "./chip.js";
import { iconSvg } from "./icons.js";

/** The most suggestions the list shows (brand.md, Inputs). */
export const maxResults = 8;

/** One suggestion: a player, or whatever the app searches for. */
export interface SearchItem {
  /** What the query is matched against and what's shown, with the matching part in bold. */
  name: string;
  /** A tier chip after the name. */
  tier?: Tier;
  /** Small text after the name, like "was Kyoryu" for a match on an old name. */
  note?: string;
  /** Text at the end of the row, like a rating or a rank. */
  detail?: string;
  /** Where choosing the item goes. Without it, only the `pick` event tells the app. */
  href?: string;
}

/** What the `query` event carries. */
export interface SearchQuery {
  /** What was typed, trimmed. */
  query: string;
  /** Aborted when a newer query replaces this one or the box is cleared: pass it to `fetch`. */
  signal: AbortSignal;
  /** Shows the answer. Does nothing once the query is out of date, so a slow answer can't win. */
  answer: (items: readonly SearchItem[]) => void;
  /** Shows the error line instead (the default text when none is given). Same stale check. */
  fail: (message?: string) => void;
}

/** A row of the list: `item` with the first match of `query` (lower case) in its name in bold. */
export function optionRow(item: SearchItem, query: string): HTMLElement {
  const row = document.createElement(item.href ? "a" : "div");
  row.setAttribute("role", "option");
  if (item.href) row.setAttribute("href", item.href);
  // Focus stays in the box, also on Tab: the arrow keys move through the list.
  row.tabIndex = -1;
  const name = document.createElement("span");
  name.className = "gb-search-name";
  name.append(...highlight(item.name, query));
  if (item.note) {
    const note = document.createElement("small");
    note.textContent = item.note;
    name.append(note);
  }
  row.append(name);
  if (item.tier) {
    const chip = document.createElement("gb-chip");
    chip.setAttribute("tier", item.tier);
    chip.textContent = item.tier.charAt(0).toUpperCase() + item.tier.slice(1);
    row.append(chip);
  }
  if (item.detail) {
    const detail = document.createElement("span");
    detail.className = "gb-search-detail";
    detail.textContent = item.detail;
    row.append(detail);
  }
  return row;
}

/** `name` as text nodes with the first match of `query` in a `<b>`. Nothing is marked when none. */
function highlight(name: string, query: string): Node[] {
  const lower = name.toLowerCase();
  const at = query ? lower.indexOf(query) : -1;
  // Lower case can change a name's length (rare letters): then nothing is marked.
  if (at < 0 || lower.length !== name.length) return [document.createTextNode(name)];
  const end = at + query.length;
  const match = document.createElement("b");
  match.textContent = name.slice(at, end);
  return [
    document.createTextNode(name.slice(0, at)),
    match,
    document.createTextNode(name.slice(end)),
  ];
}

/** The elements of a search box, named with `id`, before the attributes fill them. */
export function searchParts(id: string) {
  const label = document.createElement("label");
  label.className = "gb-search-label";
  label.htmlFor = `${id}-input`;
  const input = document.createElement("input");
  input.id = `${id}-input`;
  input.type = "search";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.enterKeyHint = "search";
  input.setAttribute("autocapitalize", "off");
  const hint = document.createElement("kbd");
  hint.setAttribute("aria-hidden", "true");
  const box = document.createElement("div");
  box.className = "gb-search-box";
  box.insertAdjacentHTML("afterbegin", iconSvg("search"));
  box.append(input, hint);
  const list = document.createElement("ul");
  list.className = "gb-search-list";
  list.id = `${id}-list`;
  list.setAttribute("role", "listbox");
  const note = document.createElement("p");
  note.className = "gb-search-note";
  const popup = document.createElement("div");
  popup.className = "gb-search-popup";
  popup.hidden = true;
  popup.append(list, note);
  const live = document.createElement("span");
  live.className = "gb-search-live";
  live.setAttribute("role", "status");
  return { label, box, input, hint, popup, list, note, live };
}

/** The line shown when there's nothing to list, and whether it's an error. */
export function noteText(state: {
  error: string;
  count: number;
  loading: boolean;
  answered: string | undefined;
  empty: string;
}): { text: string; error: boolean } {
  const { error, count, loading, answered, empty } = state;
  if (error) return { text: `⚠ ${error}`, error: true };
  if (count > 0) return { text: "", error: false };
  if (loading) return { text: "Searching…", error: false };
  return { text: answered ? `${empty} “${answered}”.` : "", error: false };
}

/** Whether `query` is `answered` typed on or partly deleted, so the old suggestions still make sense. */
export function refines(query: string, answered: string): boolean {
  const [a, b] = [query.toLowerCase(), answered.toLowerCase()];
  return a.startsWith(b) || b.startsWith(a);
}

/** Whether a key was pressed in a text field, where it's a letter and not a shortcut. */
export function isTyping(event: KeyboardEvent): boolean {
  const origin = event.composedPath()[0];
  return (
    origin instanceof Element &&
    origin.closest("input, textarea, select, [contenteditable]") !== null
  );
}

/** What a screen reader hears when suggestions show; empty when there are none. */
export function countText(count: number): string {
  if (count === 0) return "";
  return `${count} ${count === 1 ? "result" : "results"}`;
}

/** Makes the input a combobox over the list with id `list`, or a plain search box without one. */
export function setCombobox(input: HTMLInputElement, list: string | undefined): void {
  if (list === undefined) {
    for (const name of ["role", "aria-autocomplete", "aria-expanded", "aria-controls"])
      input.removeAttribute(name);
    return;
  }
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", list);
}
