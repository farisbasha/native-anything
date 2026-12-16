import React, { createContext, useContext, useMemo, useState } from 'react';

import en from './en.json';
import zh from './zh.json';

// next-intl in the original: messages/en.json + messages/zh.json, one provider per request, `useTranslations(ns)`.
// Here the same two files and a tiny provider. The locale lives in state instead of the first URL segment.
export type Locale = 'en' | 'zh';
export const locales: Locale[] = ['en', 'zh'];
const messages = { en, zh } as Record<Locale, Record<string, Record<string, string>>>;

interface Ctx {
  locale: Locale;
  setLocale: (l: Locale) => void;
}
const LocaleContext = createContext<Ctx>({ locale: 'en', setLocale: () => {} });

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('en');
  const value = useMemo(() => ({ locale, setLocale }), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);

/** `useTranslations('Header')('home')`, or `useTranslations()('Auth.sign-in')` without a namespace. */
export function useTranslations(ns?: string) {
  const { locale } = useLocale();
  return (key: string): string => {
    const [a, b] = ns ? [ns, key] : (key.split('.') as [string, string]);
    return messages[locale][a]?.[b] ?? `${a}.${b}`;
  };
}

const MONTHS: Record<Locale, string[]> = {
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  zh: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
};

/** next-intl `formatter.dateTime(date, { year, month: 'long', day })` in UTC, without relying on Intl being present. */
export function useFormatDateTime() {
  const { locale } = useLocale();
  return (time: string) => {
    const d = new Date(time);
    const m = MONTHS[locale][d.getUTCMonth()];
    return locale === 'zh'
      ? `${d.getUTCFullYear()}年${m}${d.getUTCDate()}日`
      : `${m} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  };
}
