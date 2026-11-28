import type { Attachment } from "svelte/attachments";

/**
 * Make an overlay modal: everything outside it goes `inert` (no focus, no clicks, no keyboard
 * activation, hidden from assistive tech) while it is open, focus moves to its dialog, and
 * focus returns to where it was when it closes. Put it on the overlay's outermost element;
 * the element with `role="dialog"` / `"alertdialog"` inside it (or the overlay itself) takes
 * focus, so give that element `tabindex="-1"`.
 */
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export const modal: Attachment<HTMLElement> = (node) => {
  const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const made: HTMLElement[] = [];
  for (let el: HTMLElement | null = node; el && el !== document.body; el = el.parentElement)
    for (const sib of el.parentElement?.children ?? [])
      if (sib !== el && sib instanceof HTMLElement && !sib.inert) {
        sib.inert = true;
        made.push(sib);
      }
  const target = node.matches('[role="dialog"], [role="alertdialog"]')
    ? node
    : (node.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? node);
  target.focus({ preventScroll: true });
  // Tab wraps inside the dialog instead of leaving the page.
  const wrap = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const stops = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.getClientRects().length > 0,
    );
    const first = stops[0];
    const last = stops.at(-1);
    if (!first || !last) return e.preventDefault();
    const at = document.activeElement;
    if (e.shiftKey && (at === first || at === target)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && at === last) {
      e.preventDefault();
      first.focus();
    }
  };
  node.addEventListener("keydown", wrap);
  return () => {
    node.removeEventListener("keydown", wrap);
    for (const el of made) el.inert = false;
    if (before?.isConnected && !before.closest("[inert]")) before.focus({ preventScroll: true });
  };
};
