import { defineElement } from "./define.js";
import { lightStyles } from "./light-styles.js";
import { navStyles } from "./nav-styles.js";

// Kept exported from here too, where apps first found them.
export { itemStyles, rowStyles } from "./nav-styles.js";

const adoptStyles = lightStyles(navStyles);

/**
 * `<gb-nav aria-label="Main">`: links between pages, each an `<a>` child, optionally with a
 * `<gb-icon>` before its text. Mark the current page's link `aria-current="page"`: it shows as
 * active, with a green icon.
 *
 * The links stay plain links in the page, so they work before the script loads and with any router.
 * The nav is a navigation landmark; give it an `aria-label` when the page has more than one. For
 * sections within a page, use `<gb-tabs>`.
 */
export class GbNav extends HTMLElement {
  connectedCallback(): void {
    adoptStyles(this.getRootNode());
    if (!this.hasAttribute("role")) this.setAttribute("role", "navigation");
    requestAnimationFrame(() => {
      this.revealCurrent();
    });
  }

  /**
   * Scrolls the row sideways so the current page's link is in view, when the links don't all fit.
   * Done on connect; call it again after changing `aria-current` in place.
   */
  revealCurrent(): void {
    const current = this.querySelector(':scope > a[aria-current]:not([aria-current="false"])');
    if (!current || this.scrollWidth <= this.clientWidth) return;
    const row = this.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    // A little of the next link stays visible, so the row reads as one that scrolls.
    if (item.left < row.left) this.scrollLeft += item.left - row.left - 24;
    else if (item.right > row.right) this.scrollLeft += item.right - row.right + 24;
  }
}

defineElement("gb-nav", GbNav);
