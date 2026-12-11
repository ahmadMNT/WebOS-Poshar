/** Lets the visible screen handle remote keys before the default focus movement. */
import { useEffect, useRef } from 'preact/hooks';
import type { Key } from '../platform/keys';

type Handler = (key: Key, repeated: boolean) => boolean | void;

const handlers: { current: Handler }[] = [];

export function useKeys(handler: Handler, active: boolean) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    handlers.push(ref);
    return () => {
      handlers.splice(handlers.indexOf(ref), 1);
    };
  }, [active]);
}

/** True when a screen consumed the key. */
export function dispatchKey(key: Key, repeated: boolean): boolean {
  const top = handlers[handlers.length - 1];
  return top ? top.current(key, repeated) === true : false;
}
