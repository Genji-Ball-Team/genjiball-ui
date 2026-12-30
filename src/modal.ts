// What's modal makes the rest of the page inert: it can't be clicked or tabbed to, and screen readers
// don't hear it. So while a dialog is open the page's toasts live in it, and the page doesn't scroll.

const regionTag = "gb-toast-region";

/** Where a toast region goes back to. */
interface Home {
  readonly region: Element;
  readonly parent: Node;
  readonly before: Node | null;
}

const open: HTMLElement[] = [];
const borrowed = new Map<HTMLElement, Home>();
let unlock: (() => void) | undefined;

/** Call when `dialog` has opened: it takes in the page's toasts, and the page behind it stays put. */
export function enterModal(dialog: HTMLElement): void {
  open.push(dialog);
  unlock ??= lockScroll();
  const region = document.querySelector(regionTag);
  if (region && !dialog.querySelector(regionTag)) lend(region, dialog);
}

/** Call when `dialog` has closed, before anyone hears about it: its toasts go back where they were. */
export function leaveModal(dialog: HTMLElement): void {
  const at = open.lastIndexOf(dialog);
  if (at >= 0) open.splice(at, 1);
  const home = borrowed.get(dialog);
  borrowed.delete(dialog);
  if (home?.parent.isConnected) {
    const before = home.before?.parentNode === home.parent ? home.before : null;
    home.parent.insertBefore(home.region, before);
  } else if (home) document.body.append(home.region);
  if (open.length === 0) {
    unlock?.();
    unlock = undefined;
  }
}

/** The region new toasts go in: the open dialog's, else the page's. Made when there's none. */
export function toastRegion(): Element {
  const dialog = open.at(-1);
  const found = (dialog ?? document).querySelector(regionTag);
  if (found) return found;
  const region = document.createElement(regionTag);
  document.body.append(region);
  if (dialog) lend(region, dialog);
  return region;
}

function lend(region: Element, dialog: HTMLElement): void {
  const parent = region.parentNode;
  if (!parent) return;
  borrowed.set(dialog, { region, parent, before: region.nextSibling });
  dialog.append(region);
}

/** Keeps the page from scrolling, and a scrollbar's room from closing up. Returns what undoes it. */
function lockScroll(): () => void {
  const root = document.documentElement;
  const { overflow, scrollbarGutter } = root.style;
  if (root.clientWidth > 0 && window.innerWidth > root.clientWidth)
    root.style.scrollbarGutter = "stable";
  root.style.overflow = "hidden";
  return () => {
    root.style.overflow = overflow;
    root.style.scrollbarGutter = scrollbarGutter;
  };
}
