import { setupI18n } from '@lingui/core';

import enMessages from '../locale/en/messages';
import npMessages from '../locale/np/messages';

export const i18n = setupI18n({
  locale: 'en',
  missing: (_locale, id) => id,
});

i18n.load('en', enMessages);
i18n.load('np', npMessages);

const stored =
  typeof localStorage !== 'undefined' ? localStorage.getItem('merlin-locale') : null;
i18n.activate(stored || 'en');

export type Locale = 'en' | 'np';

export const LOCALES: Readonly<Record<Locale, string>> = {
  en: 'English',
  np: 'नेपाली',
};

export function setLocale(locale: Locale) {
  i18n.activate(locale);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('merlin-locale', locale);
  }
}

export function currentLocale(): Locale {
  return i18n.locale as Locale;
}

export function t(id: string, values?: Record<string, unknown>): string {
  return i18n.t(id, values);
}
