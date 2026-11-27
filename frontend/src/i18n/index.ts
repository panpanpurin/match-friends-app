import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { pt } from './locales/pt';

export const languages = { en: 'English', pt: 'Português' } as const;
export type Language = keyof typeof languages;

const STORAGE_KEY = 'atlax.language';

function savedLanguage(): Language {
  return localStorage.getItem(STORAGE_KEY) === 'pt' ? 'pt' : 'en';
}

i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
});

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, pt: { translation: pt } },
  lng: savedLanguage(),
  fallbackLng: 'en',
  supportedLngs: Object.keys(languages),
  interpolation: { escapeValue: false }, // React already escapes
});

export function setLanguage(language: Language): void {
  localStorage.setItem(STORAGE_KEY, language);
  void i18n.changeLanguage(language);
}

export default i18n;
