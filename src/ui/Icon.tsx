// Hand-drawn icon set (24x24). Filled shapes use currentColor.
export type IconName =
  | 'home'
  | 'review'
  | 'book'
  | 'user'
  | 'flame'
  | 'bolt'
  | 'check'
  | 'star'
  | 'lock'
  | 'trophy'
  | 'close'
  | 'speaker'
  | 'snail'
  | 'target'
  | 'chart'
  | 'download'
  | 'upload'
  | 'chevron'
  | 'clock'
  | 'flag'
  | 'bulb'
  | 'play'
  | 'pause'
  | 'back'
  | 'headphones';

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function shape(name: IconName) {
  switch (name) {
    case 'home':
      return <path d="M3 10.6 12 3l9 7.6V20a1.5 1.5 0 0 1-1.5 1.5H15v-6.2H9v6.2H4.5A1.5 1.5 0 0 1 3 20z" />;
    case 'review':
      return (
        <g {...stroke}>
          <path d="M19.5 9A8 8 0 0 0 5.2 7.5" />
          <path d="M4.5 15A8 8 0 0 0 18.8 16.5" />
          <path d="M19.8 3.8V9h-5.2" />
          <path d="M4.2 20.2V15h5.2" />
        </g>
      );
    case 'book':
      return (
        <>
          <path d="M3 5.2C3 4 4 3 5.3 3H11v17.5H5.3C4 20.5 3 21 3 21z" />
          <path d="M21 5.2C21 4 20 3 18.7 3H13v17.5h5.7c1.3 0 2.3.5 2.3.5z" />
        </>
      );
    case 'user':
      return (
        <>
          <circle cx="12" cy="7.5" r="4.5" />
          <path d="M3.5 20.2c0-4.3 3.8-7.2 8.5-7.2s8.5 2.9 8.5 7.2c0 .7-.6 1.3-1.3 1.3H4.8c-.7 0-1.3-.6-1.3-1.3z" />
        </>
      );
    case 'flame':
      return (
        <path d="M12.6 2.2c.6 3 4.9 5.4 4.9 11.1A5.6 5.6 0 0 1 12 19a5.6 5.6 0 0 1-5.5-5.7c0-2.4 1.2-4.2 2.6-5.3-.1 1.9.6 3.2 1.9 3.6-.4-3.6.5-6.8 1.6-9.4zM12 21.8a3 3 0 0 1-3-3c0-1.6 1.3-2.5 2-3.6.3 1.3 1 2 2 2.3.6-.6.9-1.4 1-2.2.6.9 1 1.8 1 3.4a3 3 0 0 1-3 3.1z" />
      );
    case 'bolt':
      return <path d="M13.6 1.8 4.2 13.4c-.4.5 0 1.2.6 1.2h6l-1.4 7.6 9.4-11.6c.4-.5 0-1.2-.6-1.2h-6z" />;
    case 'check':
      return <path {...stroke} strokeWidth={3.6} d="m4.8 12.6 4.6 4.6 9.8-10" />;
    case 'star':
      return (
        <path d="M12 2.6c.4 0 .7.2.9.6l2.3 4.8 5.2.7c.8.1 1.2 1.1.6 1.7l-3.8 3.6.9 5.2c.1.8-.7 1.4-1.4 1L12 17.8l-4.7 2.5c-.7.4-1.6-.2-1.4-1l.9-5.2-3.8-3.6c-.6-.6-.2-1.6.6-1.7l5.2-.7 2.3-4.8c.2-.4.5-.6.9-.6z" />
      );
    case 'lock':
      return (
        <>
          <path {...stroke} d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" />
          <rect x="4.5" y="10" width="15" height="11.5" rx="3" />
        </>
      );
    case 'trophy':
      return (
        <>
          <path d="M6.5 3h11v6.5a5.5 5.5 0 0 1-11 0z" />
          <path {...stroke} strokeWidth={2.4} d="M6.6 5.2H3.6v1.6a3.6 3.6 0 0 0 3.6 3.6M17.4 5.2h3v1.6a3.6 3.6 0 0 1-3.6 3.6" />
          <path d="M10.5 14.5h3v3.5h-3z" />
          <rect x="7" y="18" width="10" height="3.5" rx="1.5" />
        </>
      );
    case 'close':
      return <path {...stroke} d="M6 6l12 12M18 6 6 18" />;
    case 'speaker':
      return (
        <>
          <path d="M3 9.4c0-.8.6-1.4 1.4-1.4h3.1l4.6-3.9c.6-.5 1.6-.1 1.6.7v14.4c0 .8-1 1.2-1.6.7L7.5 16H4.4c-.8 0-1.4-.6-1.4-1.4z" />
          <path {...stroke} strokeWidth={2.4} d="M17 8.5a5 5 0 0 1 0 7M19.6 6a8.6 8.6 0 0 1 0 12" />
        </>
      );
    case 'flag':
      return (
        <g {...stroke} strokeWidth={2.6}>
          <path d="M5 21V4" />
          <path d="M5 4.5c4-2.2 7 2.2 14 0v9c-7 2.2-10-2.2-14 0" fill="currentColor" />
        </g>
      );
    case 'bulb':
      return (
        <>
          <path d="M12 2.5a7 7 0 0 0-4.2 12.6c.7.5 1.2 1.3 1.2 2.2v.7h6v-.7c0-.9.5-1.7 1.2-2.2A7 7 0 0 0 12 2.5z" />
          <path {...stroke} strokeWidth={2.4} d="M9.5 21h5" />
        </>
      );
    case 'play':
      return <path d="M6.5 4.6c0-1.2 1.3-1.9 2.3-1.3l11 7.4c.9.6.9 2 0 2.6l-11 7.4c-1 .6-2.3-.1-2.3-1.3z" />;
    case 'pause':
      return (
        <>
          <rect x="5" y="3.5" width="5" height="17" rx="1.8" />
          <rect x="14" y="3.5" width="5" height="17" rx="1.8" />
        </>
      );
    case 'back':
      return (
        <>
          <rect x="3.5" y="4.5" width="3.4" height="15" rx="1.5" />
          <path d="M20 6v12c0 1.1-1.2 1.7-2.1 1.1l-8.6-6c-.8-.5-.8-1.7 0-2.2l8.6-6c.9-.6 2.1 0 2.1 1.1z" />
        </>
      );
    case 'headphones':
      return (
        <>
          <path {...stroke} d="M4.2 15v-2.5a7.8 7.8 0 0 1 15.6 0V15" />
          <rect x="2.6" y="13.2" width="5.4" height="8" rx="2.2" />
          <rect x="16" y="13.2" width="5.4" height="8" rx="2.2" />
        </>
      );
    case 'snail':
      return (
        <>
          <path d="M14 5.5a6.5 6.5 0 0 1 6.5 6.5c0 3-2 5.3-4.6 6.2H3.2a1.2 1.2 0 0 1 0-2.4h4A6.5 6.5 0 0 1 14 5.5z" />
          <path {...stroke} strokeWidth={2} d="M4.5 15.8 3 10.5M7 15.8l-.5-5" />
        </>
      );
    case 'target':
      return (
        <>
          <circle {...stroke} strokeWidth={2.6} cx="12" cy="12" r="8.6" />
          <circle cx="12" cy="12" r="4.2" />
        </>
      );
    case 'chart':
      return (
        <>
          <rect x="3.5" y="12" width="4.5" height="9" rx="1.5" />
          <rect x="9.75" y="7" width="4.5" height="14" rx="1.5" />
          <rect x="16" y="3" width="4.5" height="18" rx="1.5" />
        </>
      );
    case 'download':
      return <path {...stroke} d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5M4.5 19.5h15" />;
    case 'upload':
      return <path {...stroke} d="M12 14.5v-11M7.5 8 12 3.5 16.5 8M4.5 19.5h15" />;
    case 'chevron':
      return <path {...stroke} d="m9 5 7 7-7 7" />;
    case 'clock':
      return (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <path stroke="#fff" strokeWidth={2.6} strokeLinecap="round" fill="none" d="M12 7v5.2l3.4 2.2" />
        </>
      );
  }
}

/** The four icon sizes: beside text, in controls, on the path, in big round badges. */
export type IconSize = 20 | 26 | 34 | 48;

export function Icon({ name, size = 26, className }: { name: IconName; size?: IconSize; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {shape(name)}
    </svg>
  );
}
