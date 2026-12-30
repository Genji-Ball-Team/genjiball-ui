/** An option button's value: its `value` attribute, else its text. */
export function optionValue(option: HTMLElement): string {
  return option.getAttribute("value") ?? option.textContent.trim();
}
