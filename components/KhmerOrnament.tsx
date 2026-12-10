/**
 * Hand-drawn SVG motifs in the spirit of Khmer kbach ornament:
 * a lotus bud flanked by curling flame-leaf scrolls.
 */

const GOLD = 'url(#kb-gold)';

function GoldDefs() {
  return (
    <defs>
      <linearGradient id="kb-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6dc9b" />
        <stop offset="0.55" stopColor="#d4a24c" />
        <stop offset="1" stopColor="#8a5a1f" />
      </linearGradient>
    </defs>
  );
}

/** Lotus bud: three petals on a small base. */
function Lotus({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={GOLD}>
      <path d="M0 -14 C5 -8 6 -2 0 4 C-6 -2 -5 -8 0 -14Z" />
      <path d="M-2 3 C-9 1 -12 -5 -11 -10 C-6 -7 -3 -3 -2 3Z" opacity="0.85" />
      <path d="M2 3 C9 1 12 -5 11 -10 C6 -7 3 -3 2 3Z" opacity="0.85" />
      <path d="M-8 5 H8 L5 8 H-5Z" />
    </g>
  );
}

/** One side of the scroll: a flame-leaf curl drawn from the centre outward. */
function Scroll({ flip = false }: { flip?: boolean }) {
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined} fill="none" stroke={GOLD} strokeLinecap="round">
      <path d="M16 0 C40 0 52 -10 70 -6 C84 -3 86 10 74 12 C64 13 62 2 70 1" strokeWidth="1.6" />
      <path d="M70 -6 C92 -12 112 -2 138 0 H200" strokeWidth="1.1" />
      <path d="M30 -1 C34 -8 42 -12 48 -11 C44 -8 40 -4 38 1" strokeWidth="1.2" />
      <path d="M96 -6 C100 -12 108 -14 114 -12 C108 -10 104 -6 102 -3" strokeWidth="1" />
      <circle cx="206" cy="0" r="1.6" fill={GOLD} stroke="none" />
    </g>
  );
}

/** Horizontal divider used under section headings. */
export function KhmerDivider({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-215 -20 430 34" className={className} aria-hidden="true">
      <GoldDefs />
      <Scroll />
      <Scroll flip />
      <Lotus x={0} y={-2} />
    </svg>
  );
}

/** Small corner flourish for panels (top-left; rotate for other corners). */
export function KhmerCorner({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <GoldDefs />
      <g fill="none" stroke={GOLD} strokeLinecap="round">
        <path d="M2 38 V10 C2 5 5 2 10 2 H38" strokeWidth="1.4" />
        <path d="M8 30 C8 18 12 10 22 8 C16 13 14 18 15 24" strokeWidth="1.1" />
        <path d="M30 8 C22 10 18 14 17 20" strokeWidth="1" />
      </g>
      <circle cx="8" cy="8" r="2" fill={GOLD} />
    </svg>
  );
}
