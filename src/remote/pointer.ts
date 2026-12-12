/** The on-screen pointer that the phone moves in mouse mode. It acts like a mouse. */
import { focusFromPointer, holdActions } from '../nav/focus';

// Positions are in the app's own 1920×1080 picture, whatever size the screen is.
let x = 960;
let y = 540;
let arrow: HTMLElement | null = null;
let hideTimer = 0;

const stage = () => document.getElementById('stage')!;

function show() {
  if (!arrow) {
    arrow = document.createElement('div');
    arrow.className = 'remote-pointer';
    arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2l17 11.5-8 1.2-4 7.3z"/></svg>';
  }
  if (!arrow.isConnected) stage().appendChild(arrow);
  arrow.style.left = `${x}px`;
  arrow.style.top = `${y}px`;
  arrow.style.display = 'block';
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => arrow && (arrow.style.display = 'none'), 6000);
}

/** What is under the pointer, and where that is in the window. */
function under() {
  const box = stage().getBoundingClientRect();
  const clientX = box.left + (x * box.width) / 1920;
  const clientY = box.top + (y * box.height) / 1080;
  return { element: document.elementFromPoint(clientX, clientY), clientX, clientY };
}

export function movePointer(dx: number, dy: number) {
  x = Math.min(1915, Math.max(0, x + dx));
  y = Math.min(1075, Math.max(0, y + dy));
  show();
  const target = under().element?.closest('.f');
  // Hovering moves the highlight, except while typing: that would close the keyboard.
  if (target && target !== document.activeElement && !(document.activeElement instanceof HTMLInputElement)) {
    focusFromPointer(target);
  }
}

export function clickPointer() {
  show();
  const { element, clientX, clientY } = under();
  if (!element) return;
  const input = element.closest('input') as HTMLInputElement | null;
  if (input) return input.focus();
  const target = element.closest('.f');
  if (target) focusFromPointer(target);
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX, clientY, detail: 1 }));
}

/** The same as holding OK: favorite, pin. */
export function holdPointer() {
  show();
  const target = under().element?.closest('.f');
  if (!target) return;
  focusFromPointer(target);
  holdActions.get(target)?.();
}

export function scrollPointer(dy: number) {
  show();
  const { element, clientX, clientY } = under();
  element?.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: dy, clientX, clientY }));
}
