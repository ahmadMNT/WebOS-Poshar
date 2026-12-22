/**
 * The few things that differ between LG (webOS), Samsung (Tizen) and Android TVs.
 * Each is recognised by an object it adds to the page; a desktop browser has none.
 */
const device = () => window as any;

/**
 * Back on the first screen. LG's store rules want the TV's own behaviour here;
 * everywhere else the app asks before closing.
 */
export function leaveFromHome(ask: () => void) {
  const lg = device().PalmSystem;
  if (lg?.platformBack) lg.platformBack();
  else ask();
}

export function exitApp() {
  // `AndroidTv` is added by the Android app (MainActivity.java).
  if (device().tizen) device().tizen.application.getCurrentApplication().exit();
  else if (device().AndroidTv) device().AndroidTv.exit();
  else window.close();
}

/** How Live TV looks until the viewer picks in Settings: Samsung TVs start with the list and its preview. */
export const firstChannelLayout = (): 'grid' | 'list' => (device().tizen ? 'list' : 'grid');

/** Samsung only sends the play and channel buttons to apps that ask for them. */
export function prepareRemote() {
  const input = device().tizen?.tvinputdevice;
  if (!input) return;
  [
    'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
    'ChannelUp', 'ChannelDown',
  ].forEach((name) => {
    try {
      input.registerKey(name);
    } catch {
      // This remote doesn't have that button.
    }
  });
}
