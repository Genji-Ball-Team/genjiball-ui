import { afterEach, expect, test, vi } from "vitest";
import { confirmDialog, GbDialog } from "../src/dialog.js";
import { toast } from "../src/toast.js";

function make(): GbDialog {
  const element = document.createElement("gb-dialog") as GbDialog;
  element.setAttribute("label", "Delete this match?");
  element.innerHTML = `<p>Its rating changes are undone.</p>
    <gb-button slot="actions" value="cancel">Cancel</gb-button>
    <gb-button slot="actions" variant="danger" value="delete">Delete match</gb-button>`;
  document.body.append(element);
  return element;
}

const inner = (element: GbDialog) =>
  element.shadowRoot?.querySelector("dialog") as HTMLDialogElement;
const actions = (element: GbDialog) => [
  ...element.querySelectorAll<HTMLElement>('[slot="actions"]'),
];

afterEach(() => {
  document.body.replaceChildren();
});

test("is named by its heading", () => {
  const element = make();
  const heading = element.shadowRoot?.querySelector("h2");
  expect(heading?.textContent).toBe("Delete this match?");
  expect(inner(element).getAttribute("aria-labelledby")).toBe(heading?.id);
});

test("opens as a modal with focus on Cancel", () => {
  const element = make();
  element.show();
  expect(element.open).toBe(true);
  expect(document.activeElement).toBe(actions(element)[0]);
});

test("focus starts on an autofocus element when there is one", () => {
  const element = make();
  const input = document.createElement("input");
  input.autofocus = true;
  element.prepend(input);
  element.show();
  expect(document.activeElement).toBe(input);
});

test("a button with a value closes it with that value, fires close and returns focus", () => {
  const opener = document.createElement("button");
  document.body.append(opener);
  opener.focus();
  const element = make();
  const closed = vi.fn();
  element.addEventListener("close", closed);
  element.show();
  actions(element)[1]?.click();
  expect(element.open).toBe(false);
  expect(element.returnValue).toBe("delete");
  expect(closed).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(opener);
});

test("Escape cancels", () => {
  const element = make();
  element.show();
  inner(element).dispatchEvent(new Event("cancel", { cancelable: true }));
  expect(element.open).toBe(false);
  expect(element.returnValue).toBe("cancel");
});

test("a click on the dimmed page cancels, a click in the box doesn't", () => {
  const element = make();
  element.show();
  const box = element.shadowRoot?.querySelector(".box");
  box?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  box?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(element.open).toBe(true);
  inner(element).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  inner(element).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(element.open).toBe(false);
  expect(element.returnValue).toBe("cancel");
});

test("a drag from the box out to the dimmed page doesn't cancel", () => {
  const element = make();
  element.show();
  element.shadowRoot
    ?.querySelector(".box")
    ?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  inner(element).dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(element.open).toBe(true);
});

test("confirmDialog resolves true for the action and leaves the page", async () => {
  const answer = confirmDialog({
    title: "Delete this match?",
    text: "Its rating changes are undone.",
    action: "Delete match",
    danger: true,
  });
  const dialog = document.querySelector("gb-dialog") as GbDialog;
  expect(dialog.label).toBe("Delete this match?");
  expect(dialog.querySelector("p")?.textContent).toBe("Its rating changes are undone.");
  const [cancel, action] = actions(dialog);
  expect(cancel?.textContent).toBe("Cancel");
  expect(action?.getAttribute("variant")).toBe("danger");
  expect(document.activeElement).toBe(cancel);
  action?.click();
  await expect(answer).resolves.toBe(true);
  // Once it has faded out.
  await vi.waitFor(() => expect(document.querySelector("gb-dialog")).toBeNull());
});

test("confirmDialog resolves false on cancel, with a primary action when not dangerous", async () => {
  const answer = confirmDialog({ title: "Leave the lobby?", action: "Leave" });
  const dialog = document.querySelector("gb-dialog") as GbDialog;
  expect(actions(dialog)[1]?.getAttribute("variant")).toBe("primary");
  expect(dialog.querySelector("p")).toBeNull();
  actions(dialog)[0]?.click();
  await expect(answer).resolves.toBe(false);
});

test("taken off the page while open, it closes as cancel and fires close once", () => {
  const element = make();
  const closes: string[] = [];
  element.addEventListener("close", () => closes.push(element.returnValue));
  element.show();
  element.remove();
  expect(element.open).toBe(false);
  expect(closes).toEqual(["cancel"]);
});

test("confirmDialog resolves false when its dialog is taken off the page", async () => {
  const answer = confirmDialog({ title: "Leave the lobby?", action: "Leave" });
  const dialog = document.querySelector("gb-dialog") as GbDialog;
  const closes: string[] = [];
  dialog.addEventListener("close", () => closes.push(dialog.returnValue));
  document.body.replaceChildren();
  await expect(answer).resolves.toBe(false);
  expect(closes).toEqual(["cancel"]);
});

test("a confirmDialog answered with the action fires close only once", async () => {
  const answer = confirmDialog({ title: "Leave the lobby?", action: "Leave" });
  const dialog = document.querySelector("gb-dialog") as GbDialog;
  let closes = 0;
  dialog.addEventListener("close", () => closes++);
  actions(dialog)[1]?.click();
  await expect(answer).resolves.toBe(true);
  expect(closes).toBe(1);
});

test("a toast in it, or a menu, closing isn't the dialog closing", () => {
  const element = make();
  const onClose = vi.fn();
  element.addEventListener("close", onClose);
  element.show();
  const note = toast("Match uploaded");
  expect(element.contains(note)).toBe(true);
  note.close();
  expect(onClose).not.toHaveBeenCalled();
  element.close();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("borrows the page's toasts while open, also one dialog on another, and gives them back", () => {
  const region = document.createElement("gb-toast-region");
  const after = document.createElement("p");
  document.body.append(region, after);
  const [first, second] = [make(), make()];
  first.show();
  second.show();
  expect(region.parentElement).toBe(second);
  second.close();
  expect(region.parentElement).toBe(first);
  first.remove();
  expect(region.nextElementSibling).toBe(after);
});

test("the page behind doesn't scroll until the last dialog is closed", () => {
  const root = document.documentElement;
  const [first, second] = [make(), make()];
  first.show();
  second.show();
  expect(root.style.overflowY).toBe("hidden");
  second.close();
  expect(root.style.overflowY).toBe("hidden");
  first.close();
  expect(root.style.overflowY).toBe("");
});

test("dialogs closed out of order keep the page's toasts on top, then give them back", () => {
  const region = document.createElement("gb-toast-region");
  const main = document.body.appendChild(document.createElement("main"));
  main.append(region);
  const [first, second] = [make(), make()];
  first.show();
  second.show();
  first.close();
  expect(region.parentElement).toBe(second);
  second.close();
  expect(region.parentElement).toBe(main);
});

test("a dialog's own toast region is only used while it's open", () => {
  const element = make();
  const own = element.appendChild(document.createElement("gb-toast-region"));
  element.show();
  expect(toast("Copied").parentElement).toBe(own);
  element.close();
  expect(toast("Match uploaded").closest("gb-dialog")).toBeNull();
});

test("closed by a focus listener while it opens, it leaves the page as it was", () => {
  const element = make();
  const native = element.shadowRoot?.querySelector("dialog") as HTMLDialogElement;
  const showModal = native.showModal.bind(native);
  native.showModal = () => {
    showModal();
    element.close();
  };
  element.show();
  expect(element.open).toBe(false);
  expect(document.documentElement.style.overflowY).toBe("");
  expect(toast("Match uploaded").closest("gb-dialog")).toBeNull();
});

test("the page's own overflow comes back", () => {
  const { style } = document.documentElement;
  style.setProperty("overflow-x", "clip", "important");
  const element = make();
  element.show();
  element.close();
  expect(style.getPropertyValue("overflow-x")).toBe("clip");
  expect(style.getPropertyPriority("overflow-x")).toBe("important");
  expect(style.getPropertyValue("overflow-y")).toBe("");
  style.removeProperty("overflow-x");
});
