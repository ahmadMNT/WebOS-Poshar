import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { HOLD_AFTER, focusFromPointer, holdActions, hover } from '../nav/focus';

interface Props {
  class?: string;
  children?: ComponentChildren;
  onClick?: (event: MouseEvent) => void;
  /** Runs when OK, or the pointer's button, is held down. */
  onHold?: () => void;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** The element to land on when focus enters its zone. */
  current?: boolean;
  style?: Record<string, string>;
  /** Marks a button that opens a list, so focus can come back to it. */
  menu?: string;
  /** What a button that is only an icon is called, for themes that show it while the button is selected. */
  name?: string;
}

export function Focusable({ class: className = '', children, onClick, onHold, onFocus, autoFocus, current, style, menu, name }: Props) {
  const holding = useRef(0);
  /** The press already did its second action, so letting go must not open it too. */
  const held = useRef(false);
  const letGo = () => clearTimeout(holding.current);
  useEffect(() => letGo, []);
  return (
    <div
      class={`f ${className}`}
      tabIndex={-1}
      role="button"
      style={style}
      data-menu={menu}
      data-name={name}
      data-autofocus={autoFocus ? '' : undefined}
      data-current={current ? '' : undefined}
      ref={(element: HTMLDivElement | null) => {
        if (!element) return;
        if (onHold) holdActions.set(element, onHold);
        else holdActions.delete(element);
      }}
      onClick={(event: MouseEvent) => {
        if (!held.current) onClick?.(event);
        held.current = false;
      }}
      onClickCapture={(event: MouseEvent) => {
        // The same for a button inside it, like the heart in the corner.
        if (!held.current || event.target === event.currentTarget) return;
        event.stopPropagation();
        held.current = false;
      }}
      onMouseDown={(event: MouseEvent) => {
        const element = event.currentTarget as HTMLElement;
        held.current = false;
        if (element.closest('[data-no-hover]')) {
          // Take the focus as the pointer, so the page doesn't scroll away from under it.
          event.preventDefault();
          focusFromPointer(element);
        }
        if (!onHold || event.button) return;
        letGo();
        holding.current = window.setTimeout(() => {
          held.current = true;
          holdActions.get(element)?.();
        }, HOLD_AFTER);
      }}
      onMouseUp={letGo}
      onMouseLeave={() => {
        letGo();
        held.current = false;
      }}
      onFocus={onFocus}
      onMouseMove={(event: MouseEvent) => {
        // Hovering moves focus, except while typing: taking focus from a text field
        // would close the on-screen keyboard.
        if (document.activeElement instanceof HTMLInputElement) return;
        hover(event.currentTarget as HTMLElement);
      }}
    >
      {children}
    </div>
  );
}
