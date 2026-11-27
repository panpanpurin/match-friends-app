const palette = [
  'bg-fun-purple text-ink-950',
  'bg-fun-blue text-ink-950',
  'bg-fun-pink text-ink-950',
  'bg-fun-yellow text-ink-950',
  'bg-fun-green text-ink-950',
] as const;

const sizes = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-16 text-xl' } as const;

/** The same name always gets the same color. */
function colorFor(name: string): string {
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length] ?? palette[0];
}

interface Props {
  name: string;
  size?: keyof typeof sizes;
  /** Groups get rounded squares, people get circles. */
  shape?: 'circle' | 'square';
}

/** Decorative (hidden from screen readers): the name is always written next to it. */
export function Avatar({ name, size = 'md', shape = 'circle' }: Props) {
  const initials = name
    .split(/[\s_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-bold ${sizes[size]} ${colorFor(name)} ${shape === 'circle' ? 'rounded-full' : 'rounded-xl'}`}
    >
      {initials || '?'}
    </span>
  );
}
