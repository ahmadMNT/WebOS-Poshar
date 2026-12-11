import { useEffect, useState } from 'preact/hooks';

let listener: ((message: string) => void) | null = null;

/** Short message at the bottom of the screen. */
export const toast = (message: string) => listener?.(message);

export function Toast() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timer = 0;
    listener = (next) => {
      setMessage(next);
      clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(''), 2600);
    };
    return () => {
      listener = null;
      clearTimeout(timer);
    };
  }, []);
  return message ? <div class="toast">{message}</div> : null;
}
