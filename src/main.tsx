import './platform/polyfills';
import '@fontsource/playfair-display/500.css';
import '@fontsource/playfair-display/500-italic.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
import './fonts.css';
import { render } from 'preact';
import { App } from './app';
import { prepareRemote } from './platform/device';
import './styles.css';
import './themes.css';

const stage = document.getElementById('stage')!;

/** The layout is drawn at 1920×1080 and scaled to the window (a no-op on the TV). */
function fit() {
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `scale(${scale})`;
  stage.style.left = `${(window.innerWidth - 1920 * scale) / 2}px`;
  stage.style.top = `${(window.innerHeight - 1080 * scale) / 2}px`;
}

prepareRemote();
// The mouse wheel never scrolls anything; the remote's arrows move through lists.
window.addEventListener('wheel', (event) => event.preventDefault(), { passive: false, capture: true });
window.addEventListener('resize', fit);
fit();
render(<App />, stage);
