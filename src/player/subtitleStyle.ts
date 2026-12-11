/** How subtitles look, chosen in Settings. */

export const TEXT_SIZES = ['small', 'normal', 'large', 'huge'] as const;
export const SUBTITLE_COLORS = ['white', 'yellow', 'green', 'blue', 'red'] as const;
/** Height on screen, lowest first. */
export const SUBTITLE_POSITIONS = ['low', 'normal', 'high', 'highest'] as const;
/** Side to side. The TV has no command for this, so it only affects subtitles the app draws. */
export const SUBTITLE_ALIGNMENTS = ['left', 'center', 'right'] as const;

export type TextSize = (typeof TEXT_SIZES)[number];
export type SubtitleColor = (typeof SUBTITLE_COLORS)[number];
export type SubtitlePosition = (typeof SUBTITLE_POSITIONS)[number];
export type SubtitleAlignment = (typeof SUBTITLE_ALIGNMENTS)[number];

export interface SubtitleStyle {
  size: TextSize;
  color: SubtitleColor;
  position: SubtitlePosition;
  align: SubtitleAlignment;
}

export const COLOR_VALUES: Record<SubtitleColor, string> = {
  white: '#ffffff', yellow: '#ffe34d', green: '#4dff7a', blue: '#5aa8ff', red: '#ff5a5a',
};

/* For subtitles the TV draws itself. Its sizes run 0–4 and its positions -3 (lowest) to 4. */
const TV_SIZE: Record<TextSize, number> = { small: 1, normal: 2, large: 3, huge: 4 };
const TV_POSITION: Record<SubtitlePosition, number> = { low: -3, normal: 0, high: 2, highest: 4 };

export function tvStyleCommands(style: SubtitleStyle): [string, Record<string, unknown>][] {
  return [
    ['setSubtitleFontSize', { fontSize: TV_SIZE[style.size] }],
    ['setSubtitleCharacterColor', { charColor: style.color }],
    ['setSubtitlePosition', { position: TV_POSITION[style.position] }],
  ];
}

/* For subtitles the page draws (some streams, and desktop browsers). */
export const CUE_PIXELS: Record<TextSize, number> = { small: 34, normal: 46, large: 60, huge: 76 };
/** Line numbers: negative counts up from the bottom, positive down from the top. */
const CUE_LINE: Record<SubtitlePosition, number> = { low: -1, normal: -3, high: -7, highest: 1 };

export const cueCss = (style: SubtitleStyle) =>
  `video::cue { color: ${COLOR_VALUES[style.color]}; font-size: ${CUE_PIXELS[style.size]}px; }`;

export function placeCues(video: HTMLVideoElement, { position, align }: SubtitleStyle) {
  Array.from(video.textTracks ?? []).forEach((track) => {
    if (track.mode !== 'showing') return;
    Array.from(track.activeCues ?? []).forEach((cue: any) => {
      if (cue.line === CUE_LINE[position] && cue.align === align) return;
      cue.snapToLines = true;
      cue.line = CUE_LINE[position];
      cue.align = align;
      // Let the side follow the alignment, whatever the file asked for.
      cue.position = 'auto';
    });
  });
}
