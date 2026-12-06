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
/** The app's mark on its push notifications: a camera, rounded, with its lens and flash. */
export const CameraIcon = (p: Props) => (
  <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.3" cy="6.7" r="0.9" fill="currentColor" stroke="none" /></Svg>
);
