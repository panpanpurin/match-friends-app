import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { buttonClass } from '../../components/buttonClass';
import { EmptyState } from '../../components/EmptyState';
import { PreferencesArt } from '../../illustrations';

/** Four full rows of the three-column grid. */
export const MATCH_PAGE_SIZE = 12;

interface Match {
  id: number;
  name: string;
  score: number;
  action: ReactNode;
}

interface Props {
  matches: Match[];
  kind: 'person' | 'group';
}

export function MatchGrid({ matches, kind }: Props) {
  const { t, i18n } = useTranslation();
  if (matches.length === 0) {
    return (
      <EmptyState
        art={<PreferencesArt />}
        action={
          <Link to="/preferences" className={buttonClass('secondary', 'sm')}>
            {t('nav.preferences')}
          </Link>
        }
      >
        {t('matches.empty')}
      </EmptyState>
    );
  }

  const percent = new Intl.NumberFormat(i18n.language, {
    style: 'percent',
    maximumFractionDigits: 1,
  });
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {matches.map(({ id, name, score, action }) => (
        <li
          key={id}
          className="flex flex-col gap-4 rounded-2xl border border-ink-700/70 bg-ink-900/80 p-5 transition-colors hover:border-ink-600"
        >
          <div className="flex items-center gap-3">
            <Avatar name={name} size="lg" shape={kind === 'group' ? 'square' : 'circle'} />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold">{name}</h2>
              <p className="text-sm font-semibold text-brand-light">
                {t('matches.score', { value: percent.format(score) })}
              </p>
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-800" aria-hidden="true">
            <div
              className="h-full rounded-full bg-linear-to-r from-brand to-fun-pink"
              style={{ width: `${Math.max(3, Math.min(100, score * 100))}%` }}
            />
          </div>
          <div className="mt-auto">{action}</div>
        </li>
      ))}
    </ul>
  );
}
