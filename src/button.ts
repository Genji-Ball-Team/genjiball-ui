import { defineElement, upgradeProperties } from "./define.js";
import { playClass } from "./motion.js";
import { slashStyles } from "./slash-styles.js";
import { srOnly } from "./visually-hidden.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

// Inputs where Enter submits the form, as it does natively.
const submitsOnEnter = new Set([
  "text",
  "search",
  "url",
  "tel",
  "email",
  "password",
  "number",
  "date",
  "datetime-local",
  "month",
  "week",
  "time",
]);

const variants: readonly ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];

// ARIA set on <gb-button> that belongs on the real button inside: a name for an icon-only button,
// and what a menu, popover or tooltip says about the button it's on.
const forwarded = ["aria-label", "aria-description", "aria-expanded", "aria-haspopup"] as const;

// The label, the spinner and the feedback text share one grid cell, so the button doesn't change width
// when it gets busy or says "Copied ✓" (see `flash`). The label is hidden
// with opacity, not visibility, so it stays the button's name for screen readers. The host is
// positioned so the visually hidden status line sits inside it: without that it is placed against
// the page and, in a scrolling panel, can make the whole page scroll.
const styles = `:host { display: inline-block; position: relative; vertical-align: middle; }
:host([hidden]) { display: none; }
button {
  position: relative; display: inline-grid; place-items: center; inline-size: 100%; block-size: 36px; padding: 0 14px;
  border: 1px solid transparent; border-radius: var(--r); color: var(--fg);
  font: inherit; font-size: var(--compact-size); font-weight: 650; line-height: 1; white-space: nowrap;
  cursor: pointer; -webkit-tap-highlight-color: transparent;
  transition: background-color var(--press-duration), border-color var(--press-duration), color var(--press-duration), scale var(--press-duration) var(--move-ease);
}
:host(:not([disabled], :disabled, [busy])) button:active { scale: 0.97; }
button:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
.label, .spinner, .feedback { grid-area: 1 / 1; }
.label { display: inline-flex; align-items: center; gap: 7px; }
.spinner, .feedback { visibility: hidden; }
.spinner {
  inline-size: 1em; block-size: 1em; border: 2px solid currentColor; border-inline-end-color: transparent;
  border-radius: 50%; animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(1turn); } }
:host([busy]) .label, .flashing .label { opacity: 0; }
:host([busy]) .spinner, .flashing .feedback { visibility: visible; }
:host([busy]) .flashing .feedback { visibility: hidden; }
.status { ${srOnly} }
:host([busy]) button { cursor: progress; }
:host(:is([disabled], :disabled)) button { cursor: not-allowed; opacity: 0.5; }

/* Secondary is the default; the other variants override it. */
button { background: var(--raised); border-color: var(--border); }
:host(:not([disabled], :disabled)) button:hover { background: var(--line); }
:host([variant="primary"]) button { background: var(--green); color: var(--bg); }
:host([variant="primary"]:not([disabled], :disabled)) button:hover { background: color-mix(in oklch, var(--green) 80%, var(--fg)); }
:host([variant="ghost"]) button { background: none; border-color: transparent; color: var(--soft); padding: 0 8px; }
:host([variant="ghost"]:not([disabled], :disabled)) button:hover { background: none; color: var(--fg); }
:host([variant="danger"]) button { background: none; border-color: color-mix(in oklch, var(--down) 70%, transparent); color: var(--down); }
:host([variant="danger"]:not([disabled], :disabled)) button:hover { background: color-mix(in oklch, var(--down) 10%, transparent); }

/* Tap targets on phones and tablets: at least 40px tall. */
@media (pointer: coarse) { button { block-size: 40px; } }
/* The slash a press of a primary button plays: \`fg\`, since green doesn't show on green. */
${slashStyles}
.line { --gb-slash: var(--fg); block-size: 2px; }
@media (prefers-reduced-motion: reduce) { .spinner { animation: none; } button { transition: none; } button:active { scale: none !important; } }`;

/**
 * `<gb-button variant="primary">Save</gb-button>`: a button in one of the four brand.md styles.
 *
 * - `variant`: `primary` (solid green, at most one per screen), `secondary` (the default), `ghost`
 *   (text only, for small actions) or `danger` (orange outline; the app confirms before acting).
 * - `type`: `button` (the default), `submit` or `reset`. Submit and reset act on the form the
 *   button sits in.
 * - `disabled`: greyed out, can't be focused or clicked.
 * - `busy`: a spinner in place of the label, same width. It stays focusable but ignores clicks.
 *
 * Enter in a text field of the form presses the form's first submit `<gb-button>`, as with a native
 * submit button. A click handler that calls `preventDefault()` keeps the form from being sent, and a
 * `<fieldset disabled>` disables it.
 *
 * `flash("Copied ✓")` shows a short message in place of the label for two seconds, and screen
 * readers hear it.
 */
export class GbButton extends HTMLElement {
  static readonly observedAttributes = ["disabled", "busy", ...forwarded];
  /** So a `<fieldset disabled>` around it disables it too, as it does a native button. */
  static readonly formAssociated = true;

  readonly #root = this.attachShadow({ mode: "open", delegatesFocus: true });
  readonly #button = document.createElement("button");
  readonly #feedback = document.createElement("span");
  readonly #status = document.createElement("span");
  readonly #slash = document.createElement("span");
  #flashTimer: ReturnType<typeof setTimeout> | undefined;
  #form: HTMLFormElement | null = null;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#button.type = "button";
    this.#button.setAttribute("part", "button");
    this.#button.innerHTML = `<span class="label"><slot></slot></span><span class="spinner" aria-hidden="true"></span>`;
    this.#feedback.className = "feedback";
    this.#feedback.setAttribute("aria-hidden", "true");
    const cut = document.createElement("span");
    cut.className = "cut";
    cut.setAttribute("aria-hidden", "true");
    this.#slash.className = "line";
    cut.append(this.#slash);
    this.#button.append(this.#feedback, cut);
    // Screen readers hear the flash from here: inside the button it would also change its name.
    this.#status.className = "status";
    this.#status.setAttribute("role", "status");
    this.#root.append(style, this.#button, this.#status);
    // Registered first, so a busy or disabled button stops the click before the app's own listeners.
    this.addEventListener("click", this.#onClick, { capture: true });
    upgradeProperties(this, ["variant", "disabled", "busy"]);
  }

  connectedCallback(): void {
    this.#sync();
    this.#form = this.closest("form");
    this.#form?.addEventListener("keydown", this.#onFormKeydown);
  }

  disconnectedCallback(): void {
    this.#form?.removeEventListener("keydown", this.#onFormKeydown);
    this.#form = null;
    clearTimeout(this.#flashTimer);
    this.#button.classList.remove("flashing");
    this.#feedback.textContent = "";
    this.#status.textContent = "";
  }

  attributeChangedCallback(): void {
    this.#sync();
  }

  /** Called by the browser when the button, or a fieldset it's in, is disabled or enabled. */
  formDisabledCallback(): void {
    this.#sync();
  }

  // Asked each time: the browser doesn't say so when its own `disabled` goes but the fieldset's stays.
  get #off(): boolean {
    return this.disabled || this.matches(":disabled");
  }

  /** Whether a click does something to the form. */
  get #acts(): boolean {
    return ["submit", "reset"].includes(this.getAttribute("type") ?? "");
  }

  get variant(): ButtonVariant {
    const value = this.getAttribute("variant");
    return variants.find((variant) => variant === value) ?? "secondary";
  }

  set variant(value: ButtonVariant) {
    this.setAttribute("variant", value);
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }

  set disabled(value: boolean) {
    this.toggleAttribute("disabled", value);
  }

  get busy(): boolean {
    return this.hasAttribute("busy");
  }

  set busy(value: boolean) {
    this.toggleAttribute("busy", value);
  }

  /**
   * Shows `text` in place of the label for `ms` milliseconds, at the button's current width: where
   * "Copied ✓" doesn't fit, it's just the ✓. Without a ✓ in it, the button grows to the text.
   */
  flash(text: string, ms = 2000): void {
    clearTimeout(this.#flashTimer);
    this.#feedback.textContent = "";
    const width = this.offsetWidth;
    this.#feedback.textContent = text;
    if (this.offsetWidth > width && text.includes("✓")) this.#feedback.textContent = "✓";
    this.#status.textContent = text;
    this.#button.classList.add("flashing");
    this.#flashTimer = setTimeout(() => {
      this.#button.classList.remove("flashing");
      this.#feedback.textContent = "";
      this.#status.textContent = "";
    }, ms);
  }

  #sync(): void {
    this.#button.disabled = this.#off;
    for (const name of forwarded) {
      const value = this.getAttribute(name);
      if (value === null) this.#button.removeAttribute(name);
      else this.#button.setAttribute(name, value);
    }
    // aria-disabled, not disabled: a busy button keeps focus, so the keyboard user isn't dropped.
    if (this.busy) this.#button.setAttribute("aria-disabled", "true");
    else this.#button.removeAttribute("aria-disabled");
    if (this.busy) this.#button.setAttribute("aria-busy", "true");
    else this.#button.removeAttribute("aria-busy");
  }

  readonly #onClick = (event: MouseEvent): void => {
    if (this.#off || this.busy) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (this.variant === "primary") playClass(this.#slash, "play");
    // A button in a shadow root doesn't submit or reset the page's form, so that's done here: after
    // everyone has heard the click, unless one of them called it off.
    if (!this.closest("form") || !this.#acts) return;
    let done = false;
    const act = (heard?: Event) => {
      // A listener may click something else meanwhile, and that click gets here first.
      if (done || (heard && heard !== event)) return;
      done = true;
      window.removeEventListener("click", act);
      // As natively, what counts is what the button is by now: a listener may have removed or
      // disabled it. One that made it busy only shows that it has started.
      const form = this.closest("form");
      if (!form || !this.#acts || this.#off || event.defaultPrevented) return;
      if (this.getAttribute("type") === "submit") form.requestSubmit();
      else form.reset();
    };
    window.addEventListener("click", act);
    // The click didn't get that far: a listener stopped it on the way.
    setTimeout(act);
  };

  // Enter in a text field submits the form through its submit button, but a shadow-DOM button isn't
  // one, so the form's first submit <gb-button> does it instead, unless it's busy or disabled.
  readonly #onFormKeydown = (event: KeyboardEvent): void => {
    const form = this.#form;
    const field = event.composedPath()[0];
    if (!form || event.key !== "Enter" || event.isComposing || event.defaultPrevented) return;
    // Shift+Enter submits natively too; the others don't.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!(field instanceof HTMLInputElement) || !submitsOnEnter.has(field.type)) return;
    if (this.getAttribute("type") !== "submit") return;
    if (form.querySelector('gb-button[type="submit"]') !== this) return;
    // A native submit button in the form is the browser's to press.
    if (form.querySelector('button:not([type]), [type="submit"]:not(gb-button), [type="image"]'))
      return;
    event.preventDefault();
    if (!this.#off && !this.busy) this.click();
  };
}

defineElement("gb-button", GbButton);
