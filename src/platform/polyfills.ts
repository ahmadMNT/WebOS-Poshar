/** Fills in what older TVs lack. Imported first, before anything that relies on it. */

// 2020 Samsung TVs (Chromium 69) don't have it, and Preact needs it to redraw the screen.
if (typeof window.queueMicrotask !== 'function') {
  window.queueMicrotask = (task: () => void) => {
    Promise.resolve().then(task);
  };
}
