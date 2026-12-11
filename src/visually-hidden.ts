/**
 * The declarations that hide text on screen but leave it for screen readers: a 1px clipped box.
 * It's absolutely positioned, so the component puts it in a positioned box of its own; placed
 * against the page instead, it can make a scrolling panel's page scroll.
 */
export const srOnly = `position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;`;
