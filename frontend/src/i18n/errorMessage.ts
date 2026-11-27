import { ApiError } from '../api/errors';
import i18n from './index';

export function errorMessage(error: unknown): string {
  const code = error instanceof ApiError ? error.code : 'unknown';
  return i18n.exists(`errors.${code}`) ? i18n.t(`errors.${code}`) : i18n.t('errors.unknown');
}
