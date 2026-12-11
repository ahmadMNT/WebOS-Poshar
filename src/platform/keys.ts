export type Key =
  | 'left' | 'right' | 'up' | 'down' | 'ok' | 'back'
  | 'play' | 'pause' | 'playpause' | 'stop' | 'forward' | 'rewind'
  | 'channelUp' | 'channelDown';

/**
 * Remote key codes. Arrows, OK and most play buttons are the same everywhere.
 * The Android app sends Back as 461, like LG. Backspace and Escape act as Back in a desktop browser.
 */
const CODES: Record<number, Key> = {
  37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok',
  461: 'back', 27: 'back', 8: 'back',
  415: 'play', 19: 'pause', 179: 'playpause', 413: 'stop', 417: 'forward', 412: 'rewind',
  33: 'channelUp', 34: 'channelDown',
  // Samsung: Back, play/pause, channel buttons, and "Done" / "Cancel" on its on-screen keyboard.
  10009: 'back', 10252: 'playpause', 427: 'channelUp', 428: 'channelDown', 65376: 'ok', 65385: 'back',
};

export const keyName = (event: KeyboardEvent): Key | undefined => CODES[event.keyCode];
