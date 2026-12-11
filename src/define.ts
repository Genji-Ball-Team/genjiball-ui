/**
 * Registers a `gb-` custom element once. The site and the host tool can both end up importing a
 * component twice (two bundles, or a page script plus a lazy one), and a second
 * `customElements.define` for the same name throws, so a repeat is skipped instead.
 */
export function defineElement(name: `gb-${string}`, element: CustomElementConstructor): void {
  if (!customElements.get(name)) customElements.define(name, element);
}

/**
 * Takes properties an app set on the element before its class was defined (`search.results = …`
 * on a `<gb-search>` a lazy script defines later) through the class's own setters: until then they
 * were plain properties of the element, hiding the setters. Called at the end of the constructor.
 */
export function upgradeProperties<T extends HTMLElement>(
  element: T,
  names: readonly (keyof T & string)[],
): void {
  for (const name of names) {
    if (!Object.hasOwn(element, name)) continue;
    const value = element[name];
    Reflect.deleteProperty(element, name);
    element[name] = value;
  }
}
