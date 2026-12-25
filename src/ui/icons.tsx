import type { ComponentChildren } from 'preact';

const Icon = ({ children, filled }: { children: ComponentChildren; filled?: boolean }) => (
  <svg class="icon" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round">
    {children}
  </svg>
);

/** Filled when it is a favorite, an outline when pressing would make it one. */
export const HeartIcon = ({ filled = true }: { filled?: boolean }) => (
  <Icon filled={filled}><path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z" /></Icon>
);
export const ClockIcon = () => <Icon><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Icon>;
export const OrderIcon = () => <Icon><path d="M7 4v16M3.500 16.500L7 20l3.500-3.500M13 6h8M13 12h6M13 18h4" /></Icon>;
export const CheckIcon = () => <Icon><path d="M5 12.500l5 5L19.500 7" /></Icon>;
export const PinIcon = ({ filled }: { filled?: boolean }) => <Icon filled={filled}><path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8" /></Icon>;
export const SearchIcon = () => <Icon><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></Icon>;
export const GearIcon = () => (
  <Icon>
    <path d="M19.1 10.0L22.3 10.4L22.3 13.6L19.1 14.0L18.5 15.6L20.4 18.1L18.1 20.4L15.6 18.5L14.0 19.1L13.6 22.3L10.4 22.3L10.0 19.1L8.4 18.5L5.9 20.4L3.6 18.1L5.5 15.6L4.9 14.0L1.7 13.6L1.7 10.4L4.9 10.0L5.5 8.4L3.6 5.9L5.9 3.6L8.4 5.5L10.0 4.9L10.4 1.7L13.6 1.7L14.0 4.9L15.6 5.5L18.1 3.6L20.4 5.9L18.5 8.4Z" />
    <circle cx="12" cy="12" r="3.200" />
  </Icon>
);
export const PlayIcon = () => <Icon filled><path d="M7 4l13 8-13 8z" /></Icon>;
export const PauseIcon = () => <Icon filled><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></Icon>;
export const BackwardIcon = () => <Icon filled><path d="M11 6l-8 6 8 6zM21 6l-8 6 8 6z" /></Icon>;
export const ForwardIcon = () => <Icon filled><path d="M13 6l8 6-8 6zM3 6l8 6-8 6z" /></Icon>;
export const EpisodesIcon = () => (
  <Icon><path d="M9 6h12M9 12h12M9 18h12" /><path d="M3 4.500l2.500 1.500L3 7.500zM3 10.500l2.500 1.500L3 13.500zM3 16.500l2.500 1.500L3 19.500z" /></Icon>
);
export const RestartIcon = () => <Icon><path d="M4 12a8 8 0 1 0 2.500-5.800M4 3v5h5" /></Icon>;
export const PreviousIcon = () => <Icon filled><path d="M5 5h2.500v14H5zM20 5L9 12l11 7z" /></Icon>;
export const NextIcon = () => <Icon filled><path d="M16.500 5H19v14h-2.500zM4 5l11 7-11 7z" /></Icon>;
export const SubtitlesIcon = () => (
  <Icon><rect x="2.500" y="5" width="19" height="14" rx="2.500" /><path d="M6 11h5M14 11h4M6 15h8M17 15h1" /></Icon>
);
export const AudioIcon = () => (
  <Icon><path d="M4 9h4l5-4v14l-5-4H4zM16 8.500a5 5 0 0 1 0 7M18.500 6a8.500 8.500 0 0 1 0 12" /></Icon>
);

/* The tabs, for themes that show them as icons. */
export const HomeIcon = ({ filled }: { filled?: boolean }) => <Icon filled={filled}><path d="M4 10.5L12 4l8 6.5V20H4z" /></Icon>;
export const MoviesIcon = () => <Icon><path d="M3 10h18v10H3zM3 10l1-4.5 16-1.5 1 4zM8 5l2 4.500M13.500 4.600l2 4.500" /></Icon>;
export const SeriesIcon = () => <Icon><path d="M7 9h14v11H7zM4.500 16V6.500H18M2 13V4h13" /><path d="M12.500 12l4 2.500-4 2.500z" fill="currentColor" /></Icon>;
export const LiveIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="1.800" fill="currentColor" />
    <path d="M8.500 8.500a5 5 0 0 0 0 7M15.500 8.500a5 5 0 0 1 0 7M5.500 5.500a9.200 9.200 0 0 0 0 13M18.500 5.500a9.200 9.200 0 0 1 0 13" />
  </Icon>
);
export const YoutubeIcon = () => <Icon><rect x="2.500" y="5" width="19" height="14" rx="3.500" /><path d="M10 9l5.500 3-5.500 3z" fill="currentColor" /></Icon>;
