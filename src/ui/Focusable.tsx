import type { ComponentChildren } from 'preact';
import { focusFromPointer, holdActions } from '../nav/focus';

interface Props {
  class?: string;
  children?: ComponentChildren;
  onClick?: (event: MouseEvent) => void;
  /** Runs when OK is held down. */
  onHold?: () => void;
  onFocus?: () => void;
  autoFocus?: boolean;
  /** The element to land on when focus enters its zone. */
  current?: boolean;
  style?: Record<string, string>;
  /** Marks a button that opens a list, so focus can come back to it. */
  menu?: string;
}

export function Focusable({ class: className = '', children, onClick, onHold, onFocus, autoFocus, current, style, menu }: Props) {
  return (
    <div
      class={`f ${className}`}
      tabIndex={-1}
      role="button"
      style={style}
      data-menu={menu}
      data-autofocus={autoFocus ? '' : undefined}
      data-current={current ? '' : undefined}
      ref={(element: HTMLDivElement | null) => {
        if (!element) return;
        if (onHold) holdActions.set(element, onHold);
        else holdActions.delete(element);
      }}
      onClick={onClick}
      onFocus={onFocus}
      onMouseMove={(event: MouseEvent) => {
        // Hovering moves focus, except while typing: taking focus from a text field
        // would close the on-screen keyboard.
        if (document.activeElement instanceof HTMLInputElement) return;
        const element = event.currentTarget as HTMLElement;
        if (document.activeElement !== element) focusFromPointer(element);
      }}
    >
      {children}
    </div>
  );
}
