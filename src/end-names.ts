import { draw } from "./chart-parts.js";
import { spreadLabels } from "./chart-scale.js";

/** How wide a text in the page is. A test DOM can't say, so it's a guess there. */
function textWidth(text: SVGTextElement): number {
  const measured =
    typeof text.getComputedTextLength === "function" ? text.getComputedTextLength() : 0;
  return measured || (text.textContent ?? "").length * 6.4;
}

/**
 * The names as they fit at the lines' ends, and the room they need: at most `letters` letters, fewer
 * when they're wide ones. Measured in `svg`, which has to be in the page, in the `name` class.
 */
export function fitEndNames(
  svg: SVGSVGElement,
  names: readonly string[],
  letters: number,
): { text: string[]; room: number } {
  const probe = draw("text", { class: "name" });
  svg.append(probe);
  const width = (text: string) => {
    probe.textContent = text;
    return textWidth(probe);
  };
  const most = width("n".repeat(letters)) * 1.15;
  let room = 0;
  const text = names.map((name) => {
    const whole = [...name];
    let kept = Math.min(whole.length, letters);
    const cut = () => (kept < whole.length ? `${whole.slice(0, kept - 1).join("")}…` : name);
    while (kept > 2 && width(cut()) > most) kept--;
    room = Math.max(room, width(cut()));
    return cut();
  });
  probe.remove();
  return { text, room };
}

/**
 * Names at the ends of close lines (texts placed at their x, their line's end in `data-end`) would
 * overprint: they're nudged apart, in their lines' order, a line of text apart (as tall as the text
 * really is, so a larger font still fits) and inside the chart. Names side by side, at ends far
 * apart over time, are left where they are. When the chart is too short to fit them all apart, the
 * names are hidden instead (the key still names every line).
 */
export function spreadEndNames(labels: readonly SVGTextElement[], height: number): void {
  const size = labels[0] ? getComputedStyle(labels[0]).fontSize : "";
  // A line of text apart, at least 14px. happy-dom leaves a rem size unresolved.
  const gap = /px$/.test(size) ? Math.max(14, Number.parseFloat(size) * 1.3) : 14;
  const spans = labels.map((label) => {
    const x = Number(label.getAttribute("x"));
    return [x, x + textWidth(label)] as const;
  });
  const ys = spreadLabels(
    labels.map((label) => Number(label.dataset.end)),
    { gap, min: gap / 2, max: height - gap / 2, spans },
  );
  // Too short a chart for all of them a line apart: no names at the ends at all rather than names
  // printed over each other. The key above the chart still names every line.
  const clash = spans.some(([left, right], a) =>
    spans.some(
      ([otherLeft, otherRight], b) =>
        b > a &&
        left < otherRight &&
        otherLeft < right &&
        Math.abs((ys[a] ?? 0) - (ys[b] ?? 0)) < gap - 0.5,
    ),
  );
  labels.forEach((label, n) => {
    label.setAttribute("y", String(ys[n] ?? 0));
    if (clash) label.setAttribute("display", "none");
    else label.removeAttribute("display");
  });
}
