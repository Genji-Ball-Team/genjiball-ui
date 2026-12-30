// What's modal makes the rest of the page inert: it can't be clicked or tabbed to, and screen readers
// don't hear it. So while a dialog is open the page's toasts live in it, and the page doesn't scroll.

const regionTag = "gb-toast-region";
const dialogTag = "gb-dialog";

/** The page's toast region while a dialog has it, and where it goes back to. */
interface Lent {
  readonly region: Element;
  readonly parent: Node;
  readonly before: Node | null;
}

/** The open dialogs, the one on top last. They can close in any order. */
const open: HTMLElement[] = [];
let lent: Lent | undefined;
let unlock: (() => void) | undefined;

/** Call when `dialog` has opened: it takes in the page's toasts, and the page behind it stays put. */
export function enterModal(dialog: HTMLElement): void {
  if (open.includes(dialog)) return;
  open.push(dialog);
  unlock ??= lockScroll();
  placeRegion();
}

/** Call when `dialog` has closed, before anyone hears about it: its toasts go back where they were. */
export function leaveModal(dialog: HTMLElement): void {
  const at = open.indexOf(dialog);
  if (at < 0) return;
  open.splice(at, 1);
  placeRegion();
  if (open.length > 0) return;
  unlock?.();
  unlock = undefined;
}

/** The region new toasts go in: the open dialog's, else the page's. Made when there's none. */
export function toastRegion(): Element {
  const dialog = open.at(-1);
  const own = dialog && ownRegion(dialog);
  if (own) return own;
  const region = pageRegion() ?? document.body.appendChild(document.createElement(regionTag));
  placeRegion();
  return region;
}

/** The page's region: not one a dialog has for itself, which doesn't show while that's closed. */
function pageRegion(): Element | undefined {
  if (lent) return lent.region;
  return [...document.querySelectorAll(regionTag)].find((region) => !region.closest(dialogTag));
}

/** The region an app put in `dialog` itself. */
function ownRegion(dialog: HTMLElement): Element | undefined {
  return [...dialog.querySelectorAll(regionTag)].find(
    (region) => region !== lent?.region && region.closest(dialogTag) === dialog,
  );
}

/** Puts the page's region in the dialog on top, or back in its own place when that needs none. */
function placeRegion(): void {
  // Taken off the page by the app meanwhile: it stays off.
  if (lent && !lent.region.parentNode) lent = undefined;
  const dialog = open.at(-1);
  if (!dialog || ownRegion(dialog)) {
    giveBack();
    return;
  }
  const region = pageRegion();
  const parent = region?.parentNode;
  if (!region || !parent || parent === dialog) return;
  lent ??= { region, parent, before: region.nextSibling };
  dialog.append(region);
}

function giveBack(): void {
  if (!lent) return;
  const { region, parent, before } = lent;
  lent = undefined;
  if (!parent.isConnected) document.body.append(region);
  else parent.insertBefore(region, before?.parentNode === parent ? before : null);
}

/** Keeps the page from scrolling, and a scrollbar's room from closing up. Returns what undoes it. */
function lockScroll(): () => void {
  const root = document.documentElement;
  // Each way on its own: a page that only set `overflow-x` has no `overflow` to read back.
  const before = ["overflow-x", "overflow-y", "scrollbar-gutter"].map((name) => ({
    name,
    value: root.style.getPropertyValue(name),
    priority: root.style.getPropertyPriority(name),
  }));
  if (root.clientWidth > 0 && window.innerWidth > root.clientWidth)
    root.style.setProperty("scrollbar-gutter", "stable");
  root.style.setProperty("overflow-x", "hidden");
  root.style.setProperty("overflow-y", "hidden");
  return () => {
    for (const { name, value, priority } of before) {
      if (value) root.style.setProperty(name, value, priority);
      else root.style.removeProperty(name);
    }
  };
}
