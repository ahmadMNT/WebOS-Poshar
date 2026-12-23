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

/** Samsung doesn't let an app change another site's page, so there YouTube opens in the TV's own app, ads included. */
export const youtubeHasAds = () => !!device().tizen;

/** The YouTube app's name on newer and older Samsung TVs. */
const SAMSUNG_YOUTUBE = ['9Ur5IzDKqV.TizenYouTube', '111299001912'];

/** Opens YouTube's TV site, where youtube.js takes the ads out and leads back here. */
export function openYoutube(language: string, onFail: () => void) {
  const { tizen, AndroidTv, PalmSystem } = device();
  const page = `https://www.youtube.com/tv?jptv=${language}`;
  if (tizen) {
    const open = (n: number) => {
      const next = () => (n + 1 < SAMSUNG_YOUTUBE.length ? open(n + 1) : onFail());
      try {
        tizen.application.launch(SAMSUNG_YOUTUBE[n], () => {}, next);
      } catch {
        next();
      }
    };
    open(0);
  } else if (AndroidTv) AndroidTv.openYoutube(page);
  // LG adds youtube.js to every page this app shows (webOSUserScripts), so it can simply go there.
  else if (PalmSystem) location.href = page;
  else window.open('https://www.youtube.com');
}

/** On Android TV, YouTube lies over this page while it is open. */
export const youtubeIsOpen = (): boolean => !!device().AndroidTv?.youtubeIsOpen();

export const closeYoutube = () => {
  if (youtubeIsOpen()) device().AndroidTv.closeYoutube();
};

/** A button of the phone remote, for YouTube. */
export const youtubeKey = (keyCode: number) => device().AndroidTv.youtubeKey(keyCode);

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
