// Minimal SVG icon set, sharper than emojis and clean at every size.
const s = { width: 18, height: 18, fill: 'currentColor' };

export const HomeIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>
);
export const SearchIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M15.5 14h-.8l-.3-.3a6.5 6.5 0 1 0-.7.7l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z"/></svg>
);
export const ClockIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 11h5v-2h-4V6h-2v7z"/></svg>
);
export const HeartIcon = ({ filled = false }) => (
  <svg {...s} viewBox="0 0 24 24"><path d={filled ? 'M12 21s-7.5-4.6-9.7-9A5.7 5.7 0 0 1 12 5.7 5.7 5.7 0 0 1 21.7 12C19.5 16.4 12 21 12 21z' : 'M16.8 4a5.4 5.4 0 0 0-4.8 2.8A5.4 5.4 0 0 0 2 9.7c0 5.5 8.8 10.6 9.2 10.8l.8.5.8-.5c.4-.2 9.2-5.3 9.2-10.8A5.4 5.4 0 0 0 16.8 4zM12 18.4c-2.8-1.8-8-5.5-8-8.7A3.4 3.4 0 0 1 10.5 8l1.5 3 1.5-3A3.4 3.4 0 0 1 20 9.7c0 3.2-5.2 6.9-8 8.7z'} /></svg>
);
export const ChevronLeftIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M15.4 5 8.4 12l7 7 1.4-1.4-5.6-5.6 5.6-5.6z"/></svg>
);
export const ChevronRightIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="m8.6 19 7-7-7-7-1.4 1.4 5.6 5.6-5.6 5.6z"/></svg>
);
export const PlayIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
);
export const PauseIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>
);
export const PrevIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M6 6h2v12H6zM20 6l-10 6 10 6z"/></svg>
);
export const NextIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM4 18l10-6L4 6z"/></svg>
);
export const PlusIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/></svg>
);
export const UploadIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M12 3 7 8h3v6h4V8h3zm-7 14h14v2H5z"/></svg>
);
export const VolumeIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>
);
export const ShuffleIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M17 3h5v5h-2V6.4l-4.5 4.5-1.4-1.4L18.6 5H17V3zM4 7h3.5c1.6 0 3 .8 3.9 2.1l-1.5 1.5A3 3 0 0 0 7.5 9H4V7zm10.1 7.5 1.4-1.4 4.5 4.5V16h2v5h-5v-2h1.6l-4.5-4.5zM4 17h3.5c1.9 0 2.8-.9 4.4-3.5C13.7 10.4 15.2 7 20 7h2v2h-2c-3.4 0-4.3 2.1-6.4 5.5C11.9 17.3 10.4 19 7.5 19H4v-2z"/></svg>
);
export const RepeatIcon = ({ one = false }) => (
  <svg {...s} viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H7a5 5 0 0 0-5 5v2h2v-2a3 3 0 0 1 3-3zm10 10H7v-3l-4 4 4 4v-3h10a5 5 0 0 0 5-5v-2h-2v2a3 3 0 0 1-3 3z"/>{one && <path d="M11.3 15h1.6V9h-1.2l-1.8 1 .6 1.2.8-.4z"/>}</svg>
);
export const QueueIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M4 6h12v2H4zm0 5h12v2H4zm0 5h8v2H4zm14-5 5 3-5 3z"/></svg>
);
export const LinkIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M3.9 12a5 5 0 0 1 5-5h4v2h-4a3 3 0 1 0 0 6h4v2h-4a5 5 0 0 1-5-5zm5.1 1h6v-2H9zm2-6h4a5 5 0 1 1 0 10h-4v-2h4a3 3 0 1 0 0-6h-4z"/></svg>
);
export const LyricsIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M12 3v10.6a4 4 0 1 0 2 3.4V7h4V3z"/></svg>
);
export const CloseIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>
);
export const RefreshIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.74 10h-2.08A6 6 0 1 1 12 6a5.92 5.92 0 0 1 4.22 1.78L13 11h7V4z"/></svg>
);
export const ExternalIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7h-2v7zM14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7z"/></svg>
);
export const InfoIcon = () => (
  <svg {...s} viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z"/></svg>
);
