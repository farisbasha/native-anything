import i18next, { type i18n } from 'i18next';

import common from '../locales/en/common.json';

// The App Router has no next-i18next: one i18next instance per render, filled synchronously from the same JSON the
// original loaded with `serverSideTranslations(locale, ['common'])` (pack rules i18n.01, i18n.03). The original had one
// locale (`en`) and one namespace (`common`).
export const defaultLocale = 'en';
export const defaultNamespace = 'common';
export const resources = { en: { common } };

export const createI18n = (): i18n => {
  const instance = i18next.createInstance();

  instance.init({
    lng: defaultLocale,
    fallbackLng: defaultLocale,
    ns: [defaultNamespace],
    defaultNS: defaultNamespace,
    resources,
    initAsync: false,
    // next-i18next's defaults, which the original ran with
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });

  return instance;
};

// For server components and `generateMetadata` (titles that next/head translated in the browser).
export const serverT = () => createI18n().getFixedT(defaultLocale, defaultNamespace);
