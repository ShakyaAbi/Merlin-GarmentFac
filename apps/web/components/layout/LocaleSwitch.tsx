import React from 'react';
import { currentLocale, setLocale, type Locale, LOCALES } from '@/lib/i18n';
import { cx } from '@/utils/cx';

export function LocaleSwitch() {
  const locale = currentLocale();
  return (
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
      <span>Lang</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className={cx(
          'rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-slate-700',
          'focus:outline-none focus:ring-1 focus:ring-blue-500',
        )}
      >
        {Object.entries(LOCALES).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
