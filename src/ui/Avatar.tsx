// Simple illustrated faces for dialogue characters.
import type { AvatarColor } from './avatarColor.ts';

export type { AvatarColor };

const SKIN: Record<AvatarColor, { bg: string; hair: string; face: string }> = {
  purple: { bg: '#efe6ff', hair: '#5b3a29', face: '#f6c9a3' },
  blue: { bg: '#e2ecff', hair: '#2b2b33', face: '#e9b48d' },
  orange: { bg: '#ffeedd', hair: '#b5562b', face: '#f8d2b0' },
  teal: { bg: '#dcf6f2', hair: '#3a2a20', face: '#d49e78' },
  red: { bg: '#ffe4e6', hair: '#1f1f25', face: '#f1c09a' },
};

export function Avatar({ color, long = false, size = 56 }: { color: AvatarColor; long?: boolean; size?: number }) {
  const c = SKIN[color];
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="avatar">
      <circle cx="32" cy="32" r="32" fill={c.bg} />
      {long && <path d="M14 34c0-14 8-22 18-22s18 8 18 22v18H14z" fill={c.hair} />}
      <path d="M20 64c0-9 5.5-14 12-14s12 5 12 14z" fill={c.hair} opacity="0.85" />
      <ellipse cx="32" cy="34" rx="13" ry="14" fill={c.face} />
      <path d="M18.5 30c0-10 6-15.5 13.5-15.5S45.5 20 45.5 30c-4-1-9-4.5-11-8.5-3 4-9 7.5-16 8.5z" fill={c.hair} />
      <ellipse cx="26.5" cy="35" rx="2" ry="2.6" fill="#23252d" />
      <ellipse cx="37.5" cy="35" rx="2" ry="2.6" fill="#23252d" />
      <path d="M27 41.5c2.8 2.6 7.2 2.6 10 0" stroke="#23252d" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="22.5" cy="40" r="2.4" fill="#ff8f8f" opacity="0.45" />
      <circle cx="41.5" cy="40" r="2.4" fill="#ff8f8f" opacity="0.45" />
    </svg>
  );
}
