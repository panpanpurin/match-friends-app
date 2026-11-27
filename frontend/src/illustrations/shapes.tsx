import type { ReactNode } from 'react';

/** Flat colors: one accent per character, dark surfaces for objects. */
export const colors = {
  purple: '#8b7cf6',
  blue: '#56b8ff',
  pink: '#f47ab8',
  yellow: '#fcc845',
  green: '#3fd9a0',
  /** Objects such as cards, doors and rings. */
  surface: '#2a2d5e',
  /** Lines and details drawn on surfaces. */
  line: '#4a4f8f',
  /** Eyes and marks drawn on colored shapes. */
  ink: '#12132e',
  white: '#eceeff',
} as const;

export type Hue = 'purple' | 'blue' | 'pink' | 'yellow' | 'green';

/** Small background twinkles, as [x, y, scale]. */
const twinkles: [number, number, number][] = [
  [78, 132, 0.5],
  [330, 236, 0.4],
  [116, 330, 0.35],
  [292, 72, 0.3],
];

/** A decorative drawing on a 400×400 canvas that fills its container. */
export function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true" focusable="false">
      <g opacity="0.55">
        {twinkles.map(([x, y, scale]) => (
          <Sparkle key={`${x}-${y}`} x={x} y={y} scale={scale} hue="white" />
        ))}
      </g>
      {children}
    </svg>
  );
}

const shoeRed = '#e5484d';

/** Darker tones of each colour, for hat details. */
const shades: Record<Hue, string> = {
  purple: '#6152d6',
  blue: '#2f8fdb',
  pink: '#d64f93',
  yellow: '#e09a1c',
  green: '#22b07c',
};

/** Hat colour for each body colour, always a different one. */
const hatHue: Record<Hue, Hue> = {
  purple: 'yellow',
  blue: 'pink',
  pink: 'blue',
  yellow: 'purple',
  green: 'pink',
};

/** Little hats, drawn with the top of the head at y = -48. */
const hats = {
  beret: (main: string, dark: string) => (
    <g>
      <circle cy="-60" r="4.5" fill={dark} />
      <ellipse cy="-48" rx="34" ry="12" fill={main} />
      <ellipse cx="-12" cy="-52" rx="10" ry="3.5" fill="white" opacity="0.35" />
    </g>
  ),
  beanie: (main: string, dark: string) => (
    <g transform="translate(0 -9)">
      <path d="M-40-26A40 34 0 0 1 40-26Z" fill={main} />
      <path d="M-20-56v26M0-60v30M20-56v26" stroke={dark} strokeWidth="3" strokeLinecap="round" />
      <rect x="-43" y="-32" width="86" height="13" rx="6.5" fill={dark} />
      <circle cy="-62" r="9" fill={colors.white} />
    </g>
  ),
  topHat: (main: string, dark: string) => (
    <g>
      <ellipse cy="-44" rx="30" ry="7" fill={dark} />
      <rect x="-18" y="-80" width="36" height="38" rx="5" fill={main} />
      <rect x="-18" y="-54" width="36" height="8" fill={colors.white} />
    </g>
  ),
  party: (main: string) => (
    <g>
      <path d="M-20-42L0-94 20-42Z" fill={main} />
      <path d="M-10-62h20M-5-76h10" stroke={colors.white} strokeWidth="5" strokeLinecap="round" />
      <circle cy="-96" r="7" fill={colors.white} />
    </g>
  ),
};

export type Hat = keyof typeof hats;

/** Each colour gets its own hat unless a scene asks for another. */
const defaultHat: Record<Hue, Hat> = {
  purple: 'beret',
  blue: 'beanie',
  pink: 'topHat',
  yellow: 'party',
  green: 'beret',
};

const mouths = {
  /** The little "ω" cat mouth. */
  cat: <path d="M-7 12q3.5 4.5 7 0 3.5 4.5 7 0" fill="none" />,
  smile: <path d="M-5 12q5 5 10 0" fill="none" />,
  open: <path d="M-6 11h12q-1 8-6 8t-6-8Z" fill={colors.ink} />,
};

interface CharacterProps {
  x: number;
  y: number;
  hue: Hue;
  scale?: number;
  /** Where the eyes look, from -1 (left) to 1 (right). */
  look?: number;
  mouth?: keyof typeof mouths;
  /** Pick a hat, or 'none' to show the hair tuft instead. */
  hat?: Hat | 'none';
  /** Raise the right arm in a hello. */
  wave?: boolean;
}

/** One big glossy anime eye; `side` -1 mirrors it so the lash flick points outward. */
const irisBlue = '#3a9bea';

function Eye({ cx, side }: { cx: number; side: 1 | -1 }) {
  return (
    <g transform={`translate(${cx} -4)`}>
      <ellipse rx="9" ry="12" fill={colors.ink} />
      <ellipse cy="3" rx="6.5" ry="8" fill={irisBlue} />
      <path
        transform={`scale(${side} 1)`}
        d="M-9.5-2A9.5 12.5 0 0 1 9.5-2l4.5-4"
        fill="none"
        stroke={colors.ink}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="-3" cy="-4.5" r="3.6" fill="white" />
      <circle cx="3.2" cy="4.5" r="1.7" fill="white" />
    </g>
  );
}

/** Blush oval with the three short strokes anime uses for flushed cheeks. */
function Blush({ cx }: { cx: number }) {
  return (
    <g transform={`translate(${cx} 11)`}>
      <ellipse rx="8.5" ry="4.5" fill="#ff6f9f" opacity="0.5" />
      <path
        d="M-4.5 1.5l2-3.5M-0.5 1.5l2-3.5M3.5 1.5l2-3.5"
        stroke="#ff4f88"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.8"
      />
    </g>
  );
}

/** The Atlax character: a round puffball with stubby arms, red shoes, a little hat and an anime face. */
export function Character({
  x,
  y,
  hue,
  scale = 1,
  look = 0,
  mouth = 'cat',
  hat,
  wave = false,
}: CharacterProps) {
  const top = -48;
  const shift = look * 4;
  const chosenHat = hat ?? defaultHat[hue];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cy="54" rx="44" ry="6" fill="black" opacity="0.25" />
      {chosenHat === 'none' && (
        <path
          d={`M-2 ${top + 6}C-8 ${top - 10} 4 ${top - 22} 16 ${top - 16}C6 ${top - 14} 2 ${top - 6} 6 ${top + 6}Z`}
          fill={colors[hue]}
        />
      )}
      <g fill={shoeRed}>
        <ellipse cx="-22" cy="42" rx="19" ry="11" transform="rotate(-12 -22 42)" />
        <ellipse cx="22" cy="42" rx="19" ry="11" transform="rotate(12 22 42)" />
      </g>
      <g fill={colors[hue]}>
        <ellipse cx="-44" cy="8" rx="13" ry="10" transform="rotate(-30 -44 8)" />
        {wave ? (
          <ellipse cx="50" cy="-24" rx="14" ry="10" transform="rotate(-50 50 -24)" />
        ) : (
          <ellipse cx="44" cy="8" rx="13" ry="10" transform="rotate(30 44 8)" />
        )}
        <circle r="48" />
      </g>
      <ellipse
        cx="-22"
        cy="-26"
        rx="12"
        ry="7"
        transform="rotate(-35 -22 -26)"
        fill="white"
        opacity="0.28"
      />
      <Blush cx={-27} />
      <Blush cx={27} />
      <Eye cx={-16 + shift} side={-1} />
      <Eye cx={16 + shift} side={1} />
      <g
        transform={`translate(${shift / 2} 0)`}
        stroke={colors.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {mouths[mouth]}
      </g>
      {chosenHat !== 'none' && hats[chosenHat](colors[hatHue[hue]], shades[hatHue[hue]])}
    </g>
  );
}

interface MarkProps {
  x: number;
  y: number;
  scale?: number;
  hue?: Hue | 'white';
}

export function Heart({ x, y, scale = 1, hue = 'pink' }: MarkProps) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M0 22C-32 2-28-24-11-24-4-24 0-18 0-14c0-4 4-10 11-10 17 0 21 26-11 46Z"
      fill={colors[hue]}
    />
  );
}

export function Sparkle({ x, y, scale = 1, hue = 'yellow' }: MarkProps) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${scale})`}
      d="M0-14C1-5 5-1 14 0 5 1 1 5 0 14-1 5-5 1-14 0-5-1-1-5 0-14Z"
      fill={colors[hue]}
    />
  );
}

export function Check({ x, y, scale = 1, hue = 'green' }: MarkProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle r="16" fill={colors[hue]} />
      <path
        d="M-7 0l5 5 9-10"
        fill="none"
        stroke={colors.ink}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

/** Rounded bars standing in for text. */
export function Lines({
  x,
  y,
  widths,
  gap = 20,
}: {
  x: number;
  y: number;
  widths: number[];
  gap?: number;
}) {
  return (
    <g fill={colors.line}>
      {widths.map((width, index) => (
        <rect key={index} x={x} y={y + index * gap} width={width} height="9" rx="4.5" />
      ))}
    </g>
  );
}
