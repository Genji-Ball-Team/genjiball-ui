import { defineElement, upgradeProperties } from "./define.js";

const styles = `:host { display: inline; font-variant-numeric: tabular-nums; white-space: nowrap; }
:host([hidden]) { display: none; }`;

const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;
const day = 24 * hour;

/** "2 d 4 h", "3 h 12 min", "12:05" in the last hour. */
export function timeLeft(ms: number): string {
  // Minutes and seconds are rounded up, so each shows until the next one starts.
  const up = Math.ceil(ms / minute) * minute;
  if (ms >= day) return `${Math.floor(up / day)} d ${Math.floor((up % day) / hour)} h`;
  if (ms >= hour) return `${Math.floor(up / hour)} h ${Math.floor((up % hour) / minute)} min`;
  const seconds = Math.ceil(ms / second);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * `<gb-countdown to="2027-01-09T19:00:00Z">`: the time left until something starts, as plain text
 * that takes the size and colour around it. It counts the seconds only in the last hour.
 *
 * - `to`: when, as an ISO date and time. Anything else shows nothing.
 * - `done`: the text once it's there; "Now" by default. It then fires `done` once.
 */
export class GbCountdown extends HTMLElement {
  static readonly observedAttributes = ["to", "done"];

  readonly #root = this.attachShadow({ mode: "open" });
  readonly #text = document.createTextNode("");
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    const style = document.createElement("style");
    style.textContent = styles;
    this.#root.append(style, this.#text);
    upgradeProperties(this, ["to"]);
  }

  connectedCallback(): void {
    // A timer isn't read out each second; its text is there for who goes to it.
    if (!this.hasAttribute("role")) this.setAttribute("role", "timer");
    this.#tick(false);
  }

  disconnectedCallback(): void {
    clearTimeout(this.#timer);
  }

  attributeChangedCallback(): void {
    if (this.isConnected) this.#tick(false);
  }

  get to(): string {
    return this.getAttribute("to") ?? "";
  }

  set to(value: string) {
    this.setAttribute("to", value);
  }

  #tick(counting: boolean): void {
    clearTimeout(this.#timer);
    const left = Date.parse(this.to) - Date.now();
    if (Number.isNaN(left)) {
      this.#text.data = "";
      return;
    }
    if (left <= 0) {
      this.#text.data = this.getAttribute("done") ?? "Now";
      if (counting) this.dispatchEvent(new CustomEvent("done", { bubbles: true, composed: true }));
      return;
    }
    this.#text.data = timeLeft(left);
    // The next change: the end of this second in the last hour, of this minute before it.
    const unit = left > hour ? minute : second;
    this.#timer = setTimeout(() => this.#tick(true), left % unit || unit);
  }
}

defineElement("gb-countdown", GbCountdown);
