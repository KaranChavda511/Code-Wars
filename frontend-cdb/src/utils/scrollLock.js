// Safety net for body scroll locks (Radix dialogs lock the body via react-remove-scroll and set
// pointer-events: none while modal). Locks are released by their owners on close; this clears a
// leftover lock when no modal is open any more, so a page can never stay frozen.

const OPEN_MODAL = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

/** True when a modal dialog is still open in the document. */
export const hasOpenModal = (doc = document) => Boolean(doc.querySelector(OPEN_MODAL));

/**
 * Removes a stuck lock (overflow, pointer-events, react-remove-scroll's data attribute) when no
 * modal is open. Returns true when it had something to clear.
 * @param {Document} [doc]
 */
export const releaseStuckScrollLock = (doc = document) => {
  if (hasOpenModal(doc)) return false;
  const { body, documentElement } = doc;
  let cleared = false;
  if (body.hasAttribute('data-scroll-locked')) {
    body.removeAttribute('data-scroll-locked');
    cleared = true;
  }
  for (const el of [body, documentElement]) {
    if (el.style.overflow === 'hidden') {
      el.style.removeProperty('overflow');
      cleared = true;
    }
    if (el.style.pointerEvents === 'none') {
      el.style.removeProperty('pointer-events');
      cleared = true;
    }
  }
  return cleared;
};
