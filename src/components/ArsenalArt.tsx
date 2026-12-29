import { useId } from 'react';
import { SHAPES } from '../game/arsenal';

export function ArsenalArt({ shape, color, className }: { shape: string; color: string; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const id = `arsenal-${shape}-${uid}`;
  const pathData = SHAPES[shape] ?? SHAPES.star;
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={shape}>
      <defs>
        <radialGradient id={`${id}-bg`}>
          <stop offset="0" stopColor={color} stopOpacity="0.45" />
          <stop offset="1" stopColor="#0b0d10" />
        </radialGradient>
        <linearGradient id={`${id}-fg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor={color} />
          <stop offset="1" stopColor="#1a0f14" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" fill="#0b0d10" />
      <rect width="64" height="64" fill={`url(#${id}-bg)`} />
      <path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="#000" fillOpacity="0.3" stroke={color} strokeOpacity="0.55" />
      <path d="M11 45h.1M15 52h.1M52 17h.1M48 11h.1M55 36h.1" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="32" cy="32" r="25" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 4" />
      <g transform="translate(6.4 6.4) scale(0.8)" strokeLinejoin="round">
        <path d={pathData} fill="#000" fillOpacity="0.55" fillRule="evenodd" transform="translate(3 4)" />
        <path d={pathData} fill="none" stroke={color} strokeOpacity="0.4" strokeWidth="7" />
        <path d={pathData} fill={`url(#${id}-fg)`} fillRule="evenodd" stroke="#05060a" strokeWidth="3.5" />
        <clipPath id={`${id}-clip`}>
          <path d={pathData} clipRule="evenodd" />
        </clipPath>
        <g clipPath={`url(#${id}-clip)`}>
          <path d={pathData} fill="none" stroke="#fff" strokeOpacity="0.65" strokeWidth="4" transform="translate(2 2.5)" />
          <path d={pathData} fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="5" transform="translate(-2.5 -3)" />
          <path d="M-4 40L44 -4h10L2 46z" fill="#fff" fillOpacity="0.22" />
        </g>
      </g>
      <path d="M12 8l1.5 4 4 1.5-4 1.5L12 19l-1.5-4-4-1.5 4-1.5zM52 46l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#fff" fillOpacity="0.85" />
      <path d="M2 14V2h12M50 2h12v12M62 50v12H50M14 62H2V50" fill="none" stroke={color} strokeWidth="3" />
    </svg>
  );
}
