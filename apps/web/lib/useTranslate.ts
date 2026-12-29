import { useLingui } from '@lingui/react';
import { setLocale, currentLocale, type Locale } from './i18n';

export function useTranslate() {
  const { i18n } = useLingui();
  return {
    t: (id: string, values?: Record<string, unknown>) => i18n.t(id, values),
    locale: currentLocale(),
    setLocale: (locale: Locale) => {
      i18n.activate(locale);
      setLocale(locale);
    },
  };
}
