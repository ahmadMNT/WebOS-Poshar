/**
 * Remote-control focus. Anything with class "f" can be focused. Arrows move by screen position.
 * data-zone groups elements; entering a zone lands on its data-current element when it has one.
 * data-column marks side-by-side areas: up and down never jump from one into the other.
 */
import { nearest, type Direction } from './geometry';

export function focusElement(element: Element | null | undefined) {
  (element as HTMLElement | null | undefined)?.focus({ preventScroll: true });
}

let byPointer = false;

/** The Magic Remote pointer moves focus as it hovers. */
export function focusFromPointer(element: Element) {
  byPointer = true;
  focusElement(element);
  byPointer = false;
}

/** Hovering selects what is under the pointer, except on screens that ask for a click (data-no-hover). */
export function hover(element: Element) {
  if (element !== document.activeElement && !element.closest('[data-no-hover]')) focusFromPointer(element);
}

/** True inside a focus handler when hovering caused it, so hovering needn't act like choosing. */
export const focusedByPointer = () => byPointer;

const visible = (element: Element) => element.getBoundingClientRect().width > 0;

/** An open dialog traps the focus; otherwise the whole app is searchable. */
const searchRoot = (): ParentNode => document.querySelector('[data-modal]') ?? document;

export function focusedElement(): HTMLElement | null {
  const active = document.activeElement as HTMLElement | null;
  return active && active.classList.contains('f') && visible(active) && searchRoot().contains(active) ? active : null;
}

export function focusDefault(root: ParentNode | null = document.querySelector('[data-modal]') ?? document.querySelector('[data-active-screen]')) {
  if (!root) return;
  const all = Array.from(root.querySelectorAll('.f')).filter((e) => visible(e) && !e.closest('[data-off]'));
  focusElement(all.find((e) => e.hasAttribute('data-autofocus')) ?? all[0]);
}

export function moveFocus(direction: Direction) {
  const current = focusedElement();
  if (!current) return focusDefault();
  const zone = current.closest('[data-zone]');
  const candidates = Array.from(searchRoot().querySelectorAll('.f')).filter(
    // Rows scrolled out of view can only be reached from inside their own list.
    (e) => e !== current && visible(e) && (!e.closest('[data-off]') || e.closest('[data-zone]') === zone),
  );
  const from = current.getBoundingClientRect();
  const find = (list: Element[]): Element | undefined =>
    list[nearest(from, list.map((e) => e.getBoundingClientRect()), direction)];
  const column = current.closest('[data-column]');
  // Up and down stay in their own column. Only past its end do they leave, for something
  // that isn't in any column, like the top menu.
  let target =
    column && (direction === 'up' || direction === 'down')
      ? (find(candidates.filter((e) => column.contains(e))) ?? find(candidates.filter((e) => !e.closest('[data-column]'))))
      : find(candidates);
  if (!target) return;
  const targetZone = target.closest('[data-zone]');
  if (targetZone && targetZone !== zone) target = targetZone.querySelector('.f[data-current]') ?? target;
  focusElement(target);
}

export const HOLD_AFTER = 600;

/* Holding OK runs a second action (favorite, pin, remove). */
export const holdActions = new WeakMap<Element, () => void>();
let pending: { element: HTMLElement; timer: number } | null = null;

export function pressOk(repeated: boolean) {
  const element = focusedElement();
  if (!element) return focusDefault();
  if (repeated) return;
  const hold = holdActions.get(element);
  if (!hold) return element.click();
  pending = {
    element,
    timer: window.setTimeout(() => {
      pending = null;
      holdActions.get(element)?.();
    }, HOLD_AFTER),
  };
}

export function releaseOk() {
  if (!pending) return;
  clearTimeout(pending.timer);
  const { element } = pending;
  pending = null;
  element.click();
}
