export type Key =
  | 'left' | 'right' | 'up' | 'down' | 'ok' | 'back'
  | 'play' | 'pause' | 'playpause' | 'stop' | 'forward' | 'rewind'
  | 'channelUp' | 'channelDown';

/** LG remote key codes. Backspace and Escape act as Back in a desktop browser. */
const CODES: Record<number, Key> = {
  37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok',
  461: 'back', 27: 'back', 8: 'back',
  415: 'play', 19: 'pause', 179: 'playpause', 413: 'stop', 417: 'forward', 412: 'rewind',
  33: 'channelUp', 34: 'channelDown',
};

export const keyName = (event: KeyboardEvent): Key | undefined => CODES[event.keyCode];
