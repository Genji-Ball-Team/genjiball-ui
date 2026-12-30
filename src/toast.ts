import "./button.js";
import { defineElement, upgradeProperties } from "./define.js";
import { toastRegion } from "./modal.js";
import { fadeAway, slideUp } from "./motion.js";
import { lower, raise } from "./overlay.js";
import { srOnly } from "./visually-hidden.js";

export type ToastKind = "success" | "error";

export interface ToastOptions {
  /** `success` (the default) goes away after ~4s; `error` stays until closed. */
  kind?: ToastKind;
  /** A button that fixes it ("Retry"). Pressing it runs `run` and closes the toast. */
  action?: { label: string; run: () => void };
}

const kinds: readonly ToastKind[] = ["success", "error"];

/** How long a success toast stays, counted again after the pointer or focus leaves it. */
export const successMs = 4000;

// A live region only speaks about changes made after it's in the page, so a region the first toast
// just created waits this long before saying it.
const announceDelayMs = 100;

const tick = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.4 6.4 11.6 13 4.6"/></svg>`;
const warning = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.9 14.6 13.6H1.4zM8 6.4v3.2M8 11.7v.1"/></svg>`;
const cross = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;

// The brand sheet's toast: raised, 1px border, the floating shadow (toasts are on top and
// temporary), an icon in `up` or `down` before the text, the fix button and the close button after.
const toastStyles = `:host {
  display: flex; align-items: center; gap: 10px; box-sizing: border-box; inline-size: min(360px, 100%);
  padding: 7px 7px 7px 12px; border: 1px solid var(--border); border-radius: var(--r);
  background: var(--raised); box-shadow: var(--shadow-float); color: var(--fg);
  font-size: var(--compact-size); line-height: 1.35; animation: enter var(--move-duration) var(--move-ease);
}
:host([hidden]) { display: none; }
.icon { flex: none; inline-size: 16px; block-size: 16px; color: var(--up); }
:host([kind="error"]) .icon { color: var(--down); }
.icon svg, .close svg { display: block; inline-size: 100%; block-size: 100%; }
.text { flex: 1; min-inline-size: 0; padding-block: 5px; overflow-wrap: anywhere; }
::slotted([slot="action"]) { flex: none; }
.close {
  flex: none; display: grid; place-items: center; inline-size: 28px; block-size: 28px; margin: 0; padding: 7px;
  border: 0; border-radius: var(--r); background: none; color: var(--muted); cursor: pointer;
  -webkit-tap-highlight-color: transparent; transition: color var(--press-duration), scale var(--press-duration) var(--move-ease);
}
.close:hover { color: var(--fg); }
.close:active { scale: 0.97; }
.close:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
@keyframes enter { from { opacity: 0; translate: 0 8px; } }
/* Tap targets on phones and tablets: at least 40px tall. */
@media (pointer: coarse) { .close { inline-size: 40px; block-size: 40px; padding: 12px; } }
@media (prefers-reduced-motion: reduce) { :host { animation: none; } .close { transition: none; } .close:active { scale: none; } }`;

// Bottom right on desktop, bottom centre on phones. The region lets clicks through between toasts.
// It's a popover in the top layer (see raise), so the popover's own browser styles are reset; the
// z-index is for browsers without popovers.
const regionStyles = `:host {
  position: fixed; inset: auto 0 0 auto; margin: 0; border: 0; background: none; box-sizing: border-box;
  inline-size: auto; block-size: auto; max-inline-size: 100vw; z-index: 1000;
  /* More toasts than fit scroll. The padding keeps them off the edge, with room for their shadow. */
  max-block-size: 100vh; max-block-size: 100dvh; overflow: hidden auto; scrollbar-width: thin;
  padding: 32px 16px max(16px, env(safe-area-inset-bottom)) 32px;
  display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none;
}
::slotted(*) { flex: none; pointer-events: auto; }
.announce { ${srOnly} }
@media (max-width: 600px) { :host { inset-inline: 0; padding-inline: 12px; align-items: center; } }`;

/**
 * `<gb-toast kind="error">Upload failed. Your log is kept.</gb-toast>`: one toast, for something
 * that happened in the background (brand.md, Feedback). Usually made by {@link toast}, which puts it
 * in the page's `<gb-toast-region>`; screen readers hear it from there.
 *
 * - `kind`: `success` (the default, a ✓ in `up`) closes itself after ~4s, waiting while the pointer
 *   or focus is on it. `error` (a ⚠ in `down`) stays until closed.
 * - A child with `slot="action"`, usually a `<gb-button>`, is the fix ("Retry").
 *
 * The close button and Escape close it, as does `close()`. It fires `close` and leaves the page;
 * focus that was in it goes back to where it came from.
 */
export class GbToast extends HTMLElement {
  static readonly observedAttributes = ["kind"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #icon = document.createElement("span");
  #timer: ReturnType<typeof setTimeout> | undefined;
  #hovered = false;
  #focused = false;
  #closing = false;
  #returnFocus: HTMLElement | undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = toastStyles;
    this.#icon.className = "icon";
    this.#icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("div");
    text.className = "text";
    text.append(document.createElement("slot"));
    const action = document.createElement("slot");
    action.name = "action";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "close";
    close.setAttribute("aria-label", "Close");
    close.innerHTML = cross;
    close.addEventListener("click", () => this.close());
    this.#root.append(style, this.#icon, text, action, close);
    this.addEventListener("pointerenter", () => this.#pause("hovered", true));
    this.addEventListener("pointerleave", () => this.#pause("hovered", false));
    this.addEventListener("focusin", this.#onFocusIn);
    this.addEventListener("focusout", this.#onFocusOut);
    this.addEventListener("keydown", this.#onKeydown);
    upgradeProperties(this, ["kind"]);
  }

  connectedCallback(): void {
    // Closed before, and put back by the app.
    if (this.#closing) this.inert = false;
    this.#closing = false;
    this.#render();
  }

  disconnectedCallback(): void {
    clearTimeout(this.#timer);
    // Nobody is on it any more, and there's no telling when it's put back.
    this.#hovered = false;
    this.#focused = false;
  }

  attributeChangedCallback(): void {
    this.#render();
  }

  get kind(): ToastKind {
    const value = this.getAttribute("kind");
    return kinds.find((kind) => kind === value) ?? "success";
  }

  set kind(value: ToastKind) {
    this.setAttribute("kind", value);
  }

  /** The toast's text, without its action. */
  get message(): string {
    return [...this.childNodes]
      .filter((node) => !(node instanceof Element && node.slot))
      .map((node) => node.textContent)
      .join("")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Fires `close`, and takes the toast off the page once it has faded. */
  close(): void {
    if (!this.isConnected || this.#closing) return;
    this.#closing = true;
    clearTimeout(this.#timer);
    const hadFocus = this.contains(document.activeElement) || this.#root.activeElement !== null;
    const returnFocus = this.#returnFocus;
    this.dispatchEvent(new Event("close"));
    this.inert = true;
    fadeAway(this, () => this.remove());
    if (hadFocus && returnFocus?.isConnected) returnFocus.focus();
  }

  #render(): void {
    this.#icon.innerHTML = this.kind === "error" ? warning : tick;
    this.#schedule();
  }

  #pause(reason: "hovered" | "focused", on: boolean): void {
    if (reason === "hovered") this.#hovered = on;
    else this.#focused = on;
    this.#schedule();
  }

  // A success toast's time only runs while nobody is reading or using it, and starts over after.
  #schedule(): void {
    clearTimeout(this.#timer);
    if (!this.isConnected || this.#closing || this.kind !== "success") return;
    if (this.#hovered || this.#focused) return;
    this.#timer = setTimeout(() => this.close(), successMs);
  }

  readonly #onFocusIn = (event: FocusEvent): void => {
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !this.contains(from)) this.#returnFocus = from;
    this.#pause("focused", true);
  };

  readonly #onFocusOut = (event: FocusEvent): void => {
    const to = event.relatedTarget;
    if (to instanceof Node && this.contains(to)) return;
    this.#pause("focused", false);
  };

  readonly #onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    this.close();
  };
}

/**
 * `<gb-toast-region>`: where toasts show, fixed to the bottom right of the page (bottom centre on
 * phones), newest at the bottom, on top of everything, an open `<gb-dialog>` too. It says each toast to screen readers, errors straight away and
 * successes politely. {@link toast} adds one to the page when there's none; put one in the page's
 * markup to have it there from the start.
 */
export class GbToastRegion extends HTMLElement {
  readonly #root = this.attachShadow({ mode: "open" });
  readonly #polite = document.createElement("div");
  readonly #alert = document.createElement("div");
  readonly #slot = document.createElement("slot");
  readonly #said = new Map<GbToast, HTMLElement>();
  /** Where each toast was, so it slides to its new place when another comes or goes. */
  #places = new Map<GbToast, number>();
  #height = 0;
  #connectedAt = 0;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = regionStyles;
    this.#slot.addEventListener("slotchange", () => this.#announce());
    // Read out by the region, not by the toasts: a toast's own close and action buttons would be
    // read with it, and a live region added together with its text is often not read at all.
    this.#polite.className = "announce";
    this.#polite.setAttribute("role", "status");
    this.#alert.className = "announce";
    this.#alert.setAttribute("role", "alert");
    this.#root.append(style, this.#slot, this.#polite, this.#alert);
  }

  connectedCallback(): void {
    this.#connectedAt = Date.now();
    this.#lift();
    this.#announce();
  }

  // In the top layer, where the newest is on top: shown again for each new toast, so it goes above
  // a dialog opened since the last one.
  #lift(): void {
    lower(this);
    raise(this);
  }

  #announce(): void {
    // Taken off the page before it could: it does once it's back.
    if (!this.isConnected) return;
    const toasts = this.#slot.assignedElements().filter((element) => element instanceof GbToast);
    for (const [toast, line] of this.#said) {
      if (toasts.includes(toast)) continue;
      line.remove();
      this.#said.delete(toast);
    }
    if (toasts.some((toast) => !this.#said.has(toast))) {
      this.#lift();
      this.scrollTop = this.scrollHeight;
    }
    const places = new Map(toasts.map((toast) => [toast, toast.offsetTop]));
    const [height, before] = [this.offsetHeight, this.#height];
    this.#height = height;
    for (const [toast, top] of places) {
      const was = this.#places.get(toast);
      // From the region's end, which is the edge that stays put.
      if (was !== undefined) slideUp(toast, height - top - (before - was));
    }
    this.#places = places;
    for (const toast of toasts) {
      if (this.#said.has(toast)) continue;
      const line = document.createElement("p");
      this.#said.set(toast, line);
      const say = () => {
        if (this.#said.get(toast) !== line) return;
        line.textContent = toast.message;
        (toast.kind === "error" ? this.#alert : this.#polite).append(line);
      };
      const wait = this.#connectedAt + announceDelayMs - Date.now();
      if (wait > 0) setTimeout(say, wait);
      else say();
    }
  }
}

/**
 * Shows a toast and returns it: `toast("Match uploaded")`, or
 * `toast("Upload failed. Your log is kept.", { kind: "error", action: { label: "Retry", run: retry } })`.
 * Errors say what happened and what to do.
 */
export function toast(message: string, options: ToastOptions = {}): GbToast {
  const element = document.createElement("gb-toast") as GbToast;
  if (options.kind) element.kind = options.kind;
  element.append(message);
  const action = options.action;
  if (action) {
    const button = document.createElement("gb-button");
    button.slot = "action";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      action.run();
      element.close();
    });
    element.append(button);
  }
  toastRegion().append(element);
  return element;
}

defineElement("gb-toast", GbToast);
defineElement("gb-toast-region", GbToastRegion);
