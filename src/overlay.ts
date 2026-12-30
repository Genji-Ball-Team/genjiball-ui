import { lightStyles } from "./light-styles.js";

/** A box on screen, in viewport pixels: what `getBoundingClientRect()` gives. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The part of the window that shows, in the same pixels: less than all of it above an on-screen keyboard or on a page pinched larger. */
export interface View {
  width: number;
  height: number;
  left?: number;
  top?: number;
}

export interface Placement {
  x: number;
  y: number;
  /** Which side of the anchor the overlay ended up on. */
  side: "bottom" | "top";
}

export interface PlaceOptions {
  /** `start` lines the overlay up with the anchor's start edge, `center` centres it on the anchor. */
  align?: "start" | "center";
  /** Right to left: the start edge is the right one. */
  rtl?: boolean;
  /** Space between the anchor and the overlay. */
  gap?: number;
}

/** Overlays stay this far inside the window. */
export const margin = 8;

/**
 * Where an overlay of `size` goes next to `anchor` in a `view`-sized window (brand.md, Overlays):
 * below it, or above when only that fits, lined up with its start edge, or its end edge when only
 * that fits, and always `margin` inside the window.
 */
export function place(
  anchor: Box,
  size: { width: number; height: number },
  view: View,
  { align = "start", rtl = false, gap = 6 }: PlaceOptions = {},
): Placement {
  const { left: viewLeft = 0, top: viewTop = 0 } = view;
  const viewRight = viewLeft + view.width;
  const viewBottom = viewTop + view.height;
  const below = anchor.top + anchor.height + gap;
  const above = anchor.top - gap - size.height;
  const fitsBelow = below + size.height <= viewBottom - margin;
  const fitsAbove = above >= viewTop + margin;
  // When neither fits, the side with more room.
  const roomBelow = viewBottom - (anchor.top + anchor.height);
  const side = fitsBelow || (!fitsAbove && roomBelow >= anchor.top - viewTop) ? "bottom" : "top";
  let x: number;
  if (align === "center") x = anchor.left + (anchor.width - size.width) / 2;
  else {
    const left = anchor.left;
    const right = anchor.left + anchor.width - size.width;
    // The start edge, or the end edge when that's the only one that fits.
    const fits = (value: number) =>
      value >= viewLeft + margin && value + size.width <= viewRight - margin;
    const [first, second] = rtl ? [right, left] : [left, right];
    x = !fits(first) && fits(second) ? second : first;
  }
  return {
    x: clamp(x, viewLeft + margin, viewRight - margin - size.width),
    y: clamp(
      side === "bottom" ? below : above,
      viewTop + margin,
      viewBottom - margin - size.height,
    ),
    side,
  };
}

// Too big for the window: keep the start edge in view.
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** What of the window shows now. */
function currentView(): Required<View> {
  const seen = window.visualViewport;
  if (seen)
    return { left: seen.offsetLeft, top: seen.offsetTop, width: seen.width, height: seen.height };
  const width = document.documentElement.clientWidth || innerWidth;
  return { left: 0, top: 0, width, height: innerHeight };
}

/**
 * Keeps `overlay` (a `position: fixed` element) placed next to `anchor` while the page scrolls or
 * resizes, or the overlay changes size. Returns the function that stops it. For the overlay's own
 * size it sets `--gb-view-width` and `--gb-view-height` (what shows of the window) and `--gb-room` (the
 * height left beside the anchor, on the side with more).
 */
export function follow(
  overlay: HTMLElement,
  anchor: Element,
  options: PlaceOptions = {},
): () => void {
  const { gap = 6 } = options;
  const update = () => {
    const box = anchor.getBoundingClientRect();
    const view = currentView();
    const room = Math.max(box.top - view.top, view.top + view.height - box.bottom) - gap - margin;
    const sizes = { "view-width": view.width, "view-height": view.height, room };
    for (const [name, size] of Object.entries(sizes))
      overlay.style.setProperty(`--gb-${name}`, `${Math.floor(size)}px`);
    const spot = place(box, overlay.getBoundingClientRect(), view, {
      ...options,
      rtl: getComputedStyle(anchor).direction === "rtl",
    });
    overlay.style.left = `${Math.round(spot.x)}px`;
    overlay.style.top = `${Math.round(spot.y)}px`;
    overlay.dataset.side = spot.side;
    overlay.style.setProperty("--gb-from", spot.side === "top" ? "4px" : "-4px");
  };
  update();
  // Capture, so scrolling any box the anchor sits in moves the overlay too.
  addEventListener("scroll", update, { capture: true, passive: true });
  addEventListener("resize", update);
  // The keyboard and pinching change what shows of the page, not its size.
  window.visualViewport?.addEventListener("resize", update);
  window.visualViewport?.addEventListener("scroll", update);
  const resized = typeof ResizeObserver === "function" ? new ResizeObserver(update) : undefined;
  resized?.observe(overlay);
  return () => {
    removeEventListener("scroll", update, { capture: true });
    removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("resize", update);
    window.visualViewport?.removeEventListener("scroll", update);
    resized?.disconnect();
  };
}

/**
 * Shows an overlay on top of everything: in the top layer where the browser has the popover API
 * (so no `overflow` or `z-index` of a parent can cut it off, and it shows above an open dialog),
 * otherwise as a fixed element over the page.
 */
export function raise(overlay: HTMLElement): void {
  overlay.hidden = false;
  if (!("showPopover" in overlay)) return;
  overlay.popover = "manual";
  if (!overlay.matches(":popover-open")) overlay.showPopover();
}

/** Takes an overlay shown by {@link raise} away again. */
export function lower(overlay: HTMLElement): void {
  if ("hidePopover" in overlay && overlay.popover && overlay.matches(":popover-open"))
    overlay.hidePopover();
  overlay.hidden = true;
}

/**
 * Lets something in the top layer fade as it closes: it stays up there, still showing, until the fade is
 * over. A browser that can't do that yet takes it away at once.
 */
export const fadeOut =
  "opacity var(--press-duration), display var(--press-duration) allow-discrete, overlay var(--press-duration) allow-discrete";

/**
 * The look every overlay shares (brand.md, Overlays): `raised`, a 1px border, the floating shadow
 * and a quick fade in, moving a little away from what opened it, and out again. The popover attribute's own browser styles (centred, a margin, a canvas
 * background) are reset so `follow` can place it.
 */
export const surfaceStyles = `position: fixed; inset: auto; margin: 0; box-sizing: border-box;
  border: 1px solid var(--border); border-radius: var(--r); background: var(--raised);
  box-shadow: var(--shadow-float); color: var(--fg); animation: gb-overlay-in var(--press-duration) var(--move-ease);
  transition: ${fadeOut};`;

/** On an overlay that `lower` took away: it's gone for everyone but the eye, which sees it fade. */
export const hiddenStyles = "display: none; opacity: 0; pointer-events: none;";

/** Below its anchor an overlay comes down 4px, above it up (`--gb-from`, set by `follow`). */
export const fadeKeyframes = `@keyframes gb-overlay-in { from { opacity: 0; translate: 0 var(--gb-from, -4px); } }`;

const panelStyles = `.gb-overlay-panel { ${surfaceStyles} z-index: 1000; max-inline-size: calc(var(--gb-view-width, 100vw) - ${2 * margin}px); max-block-size: calc(var(--gb-view-height, 100vh) - ${2 * margin}px); overflow: auto; overscroll-behavior: contain; }
.gb-overlay-panel[hidden] { ${hiddenStyles} }
${fadeKeyframes}
@media (prefers-reduced-motion: reduce) { .gb-overlay-panel { animation: none; transition: none; } }`;

const adoptPanelStyles = lightStyles(panelStyles);

let nextId = 0;

/**
 * What `<gb-popover>` and `<gb-menu>` share. The element holds two children: the button that opens
 * it, then the panel. The panel opens below the button, and closes on Escape (focus goes back to the
 * button), a click outside, or focus moving away.
 */
export class AnchoredOverlay extends HTMLElement {
  protected readonly overlayId = `gb-overlay-${nextId++}`;
  /** What the button's `aria-haspopup` says the panel is. */
  protected readonly popupRole: "dialog" | "menu" = "dialog";
  #open = false;
  #stop: (() => void) | undefined;
  #observer: MutationObserver | undefined;

  constructor() {
    super();
    this.addEventListener("click", this.#onClick);
    this.addEventListener("keydown", this.#onKeydown);
    this.addEventListener("focusout", this.#onFocusOut);
  }

  connectedCallback(): void {
    adoptPanelStyles(this.getRootNode());
    this.adoptStyles(this.getRootNode());
    this.sync();
    // The children can arrive after the element is defined, while the page is parsed.
    this.#observer ??= new MutationObserver(() => {
      this.sync();
    });
    this.#observer.observe(this, { childList: true });
  }

  disconnectedCallback(): void {
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.hide(false);
  }

  /** The button that opens it: the first child. */
  get trigger(): HTMLElement | null {
    const first = this.firstElementChild;
    return first instanceof HTMLElement && first !== this.lastElementChild ? first : null;
  }

  /** What opens: the last child. */
  get panel(): HTMLElement | null {
    const last = this.lastElementChild;
    return last instanceof HTMLElement && last !== this.firstElementChild ? last : null;
  }

  get open(): boolean {
    return this.#open;
  }

  /** Opens the panel and fires `open`. */
  show(): void {
    const { trigger, panel } = this;
    if (this.#open || !trigger || !panel || !this.isConnected) return;
    this.#open = true;
    this.sync();
    raise(panel);
    this.#stop = follow(panel, trigger);
    document.addEventListener("pointerdown", this.#onOutside, true);
    this.dispatchEvent(new Event("open"));
    this.focusPanel(panel);
  }

  /** Closes the panel and fires `close`. With `returnFocus`, the button gets focus back. */
  hide(returnFocus = true): void {
    if (!this.#open) return;
    this.#open = false;
    this.#stop?.();
    this.#stop = undefined;
    document.removeEventListener("pointerdown", this.#onOutside, true);
    const { panel, trigger } = this;
    if (panel) lower(panel);
    this.sync();
    if (returnFocus) trigger?.focus();
    this.dispatchEvent(new Event("close"));
  }

  toggle(): void {
    if (this.#open) this.hide();
    else this.show();
  }

  /** Adds the subclass's own styles to the page; called once per root. */
  protected adoptStyles(root: Node): void {
    void root;
  }

  /** Puts focus in the panel once it's open. */
  protected focusPanel(panel: HTMLElement): void {
    const controls = panel.querySelectorAll<HTMLElement>(
      'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"]), gb-button:not([disabled])',
    );
    const root = this.getRootNode() as Document | ShadowRoot;
    // One that's hidden doesn't take it: on to the next, and to the panel itself when none does.
    for (const control of [...controls, panel]) {
      control.focus();
      if (panel.contains(root.activeElement)) return;
    }
  }

  /** Sets the roles, names and state on the button and panel. */
  protected sync(): void {
    this.#observer?.takeRecords();
    const { trigger, panel } = this;
    if (!trigger || !panel) return;
    panel.id ||= `${this.overlayId}-panel`;
    panel.classList.add("gb-overlay-panel");
    if (panel.tabIndex < 0 && !panel.hasAttribute("tabindex")) panel.tabIndex = -1;
    if (!this.#open) panel.hidden = true;
    trigger.setAttribute("aria-haspopup", this.popupRole);
    trigger.setAttribute("aria-expanded", String(this.#open));
    // An id only reaches an element in the same root, so a <gb-button> goes without.
    if (trigger.shadowRoot) trigger.removeAttribute("aria-controls");
    else trigger.setAttribute("aria-controls", panel.id);
  }

  /** Clicks inside the panel, for a subclass to act on. */
  protected panelClick(event: MouseEvent): void {
    void event;
  }

  /** Keys pressed inside the panel; returns true when it used the key. */
  protected panelKeydown(event: KeyboardEvent): boolean {
    void event;
    return false;
  }

  readonly #onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Node ? event.target : null;
    if (target && this.trigger?.contains(target)) this.toggle();
    else if (target && this.panel?.contains(target)) this.panelClick(event);
  };

  readonly #onKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || !this.#open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      // Escape stops here, so a dialog the overlay is in stays open.
      event.stopPropagation();
      this.hide();
    } else if (this.panelKeydown(event)) event.preventDefault();
  };

  readonly #onFocusOut = (event: FocusEvent): void => {
    const to = event.relatedTarget;
    if (to instanceof Node && !this.contains(to)) this.hide(false);
  };

  readonly #onOutside = (event: PointerEvent): void => {
    if (!event.composedPath().includes(this)) this.hide(false);
  };
}
