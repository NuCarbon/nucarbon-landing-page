export function requireElement<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

/** Sets the text of the first match, if present. Never interprets the value as HTML. */
export function setText(root: ParentNode, selector: string, value: string): void {
  const element = root.querySelector<HTMLElement>(selector);
  if (element) element.textContent = value;
}

export function cloneTemplate(root: ParentNode, selector: string): DocumentFragment {
  return requireElement<HTMLTemplateElement>(root, selector).content.cloneNode(
    true,
  ) as DocumentFragment;
}

/**
 * Closes a modal <dialog> on a backdrop click or its [data-modal-close] button. The browser
 * itself returns focus to the element that was focused before showModal().
 */
export function wireModal(dialog: HTMLDialogElement): void {
  // Clicks on the dialog's own padding also target it; only a point outside its box is the backdrop.
  dialog.addEventListener('click', ({ target, clientX, clientY }) => {
    const box = dialog.getBoundingClientRect();
    const outside =
      clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom;
    if (target === dialog && outside) dialog.close();
  });
  requireElement(dialog, '[data-modal-close]').addEventListener('click', () => dialog.close());
}
