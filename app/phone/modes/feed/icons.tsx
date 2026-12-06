import { useId } from "react";

// The feed's icons: plain line drawings in the manner of a photo app's, drawn
// here (no app's own assets). 24×24, stroked in currentColor; `filled` fills
// them (a liked heart, the active home tab, a saved bookmark).

type Props = { filled?: boolean; size?: number };

function Svg({ filled, size = 24, children }: Props & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill={filled ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

export const HeartIcon = (p: Props) => (
  <Svg {...p}><path d="M12 20.5 C 5 15.6 2.5 12.2 2.5 8.7 A 4.7 4.7 0 0 1 12 6.4 A 4.7 4.7 0 0 1 21.5 8.7 C 21.5 12.2 19 15.6 12 20.5 Z" /></Svg>
);
export const CommentIcon = (p: Props) => (
  <Svg {...p}><path d="M20.6 16.2 A 9.2 9.2 0 1 0 17 19.6 L 21.3 21 Z" /></Svg>
);
export const SendIcon = (p: Props) => (
  <Svg {...p}><path d="M21.5 3 L 2.5 10.2 L 10 13.6 L 13.6 21.2 Z M 21.5 3 L 10 13.6" /></Svg>
);
export const BookmarkIcon = (p: Props) => (
  <Svg {...p}><path d="M5.5 3 H 18.5 V 21 L 12 15.2 L 5.5 21 Z" /></Svg>
);
export const MoreIcon = (p: Props) => (
  <Svg {...p} filled><circle cx="5.5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="18.5" cy="12" r="1.5" /></Svg>
);
export const HomeIcon = (p: Props) => (
  <Svg {...p}><path d="M3.5 10.2 L 12 3 L 20.5 10.2 V 20.5 H 14.8 V 14.5 H 9.2 V 20.5 H 3.5 Z" /></Svg>
);
export const SearchIcon = (p: Props) => (
  <Svg {...p}><circle cx="10.5" cy="10.5" r="7" /><path d="M15.6 15.6 L 21 21" /></Svg>
);
export const PlusSquareIcon = (p: Props) => (
  <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 7.5 V 16.5 M 7.5 12 H 16.5" /></Svg>
);
export const ReelsIcon = (p: Props) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M3 8.5 H 21 M 8.2 3.2 L 11 8.5 M 13.8 3.2 L 16.6 8.5" />
    <path d="M10.3 11.6 V 17.2 L 15 14.4 Z" />
  </Svg>
);
/** Direct messages: a speech bubble with a zigzag through it. */
export const DirectIcon = (p: Props) => (
  <Svg {...p}>
    <path d="M12 2.8 C 6.6 2.8 2.8 6.6 2.8 11.4 C 2.8 14 3.9 16.2 5.8 17.7 V 21.2 L 9 19.5 C 9.9 19.8 10.9 19.9 12 19.9 C 17.4 19.9 21.2 16.1 21.2 11.4 C 21.2 6.6 17.4 2.8 12 2.8 Z" />
    <path d="M7.2 13.6 L 10.4 10.2 L 13 12.4 L 16.8 9.2" />
  </Svg>
);
/**
 * Bettagram's own mark, for its push notifications: deep water, one cell of
 * the work's grid as a neon wireframe cube (its hidden edges faint), and a
 * betta in it, its tail already out through a break in the front left edge.
 */
export function BettagramMark({ size = 38 }: { size?: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#16406a" />
          <stop offset="1" stopColor="#040a18" />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#3dffb0" stopOpacity="0.42" />
          <stop offset="1" stopColor="#3dffb0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="5.4" fill={`url(#${id}w)`} />
      <circle cx="12" cy="12.2" r="8" fill={`url(#${id}g)`} />
      <path d="M8 4.5 V16 H19.5 M8 16 L4.5 19.5" fill="none" stroke="#3dffb0" strokeOpacity="0.35" strokeWidth="0.5" />
      <path d="M4.5 8.7 V7 H17 V19.5 H4.5 V15.3 M4.5 7 L8 4.5 H19.5 V16 L17 19.5 M17 7 L19.5 4.5"
        fill="none" stroke="#3dffb0" strokeWidth="0.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 8.7 L3.7 9.1 M4.5 15.3 L3.8 14.8" fill="none" stroke="#3dffb0" strokeWidth="0.5" strokeLinecap="round" />
      <g fill="#fff" transform="matrix(1.5 0 0 1.5 -7.9 -5.8)">
        <path fillOpacity="0.82" d="M11.4 11.85 C 10.6 10.8 9.3 9.95 7.6 9.85 C 7.95 10.6 7.85 11.35 7.4 12 C 7.85 12.65 7.95 13.4 7.6 14.15 C 9.3 14.05 10.6 13.2 11.4 12.15 Z" />
        <path fillOpacity="0.82" d="M13.4 11.15 C 12.7 10.3 11.6 9.95 10.4 10.15 C 11.2 10.5 11.75 10.95 12.1 11.3 Z" />
        <path fillOpacity="0.82" d="M13.1 12.85 C 12.3 13.75 11.2 14.1 10.2 13.9 C 10.95 13.45 11.55 13.05 11.9 12.75 Z" />
        <path d="M14.8 12 C 14.6 11.3 13.8 11 12.9 11.05 C 12.1 11.1 11.6 11.5 11.2 11.8 L 11.2 12.2 C 11.6 12.5 12.1 12.9 12.9 12.95 C 13.8 13 14.6 12.7 14.8 12 Z" />
        <circle cx="14.05" cy="11.88" r="0.2" fill="#0b1d33" />
      </g>
    </svg>
  );
}
