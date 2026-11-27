import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { buttonClass } from '../components/buttonClass';
import { NotFoundArt } from '../illustrations';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="flex grow flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <div className="size-56">
        <NotFoundArt />
      </div>
      <h1 className="text-3xl font-extrabold">{t('notFound.title')}</h1>
      <p className="max-w-sm text-ink-300">{t('notFound.text')}</p>
      <Link to="/" className={buttonClass()}>
        {t('notFound.home')}
      </Link>
    </div>
  );
}
