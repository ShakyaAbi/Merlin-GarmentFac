import { describe, it, expect } from 'vitest';
import { t, setLocale, currentLocale } from '@/lib/i18n';

describe('i18n (Lingui)', () => {
  it('translates to English by default', () => {
    setLocale('en');
    expect(t('page.materials.title')).toBe('Raw Materials');
    expect(t('page.invoices.create')).toBe('Create Invoice');
    expect(currentLocale()).toBe('en');
  });

  it('translates to Nepali', () => {
    setLocale('np');
    expect(t('page.materials.title')).toBe('कच्चा पदार्थ');
    expect(t('generic.saveSuccess')).toBe('सफलतापूर्वक सेभ भयो।');
    expect(currentLocale()).toBe('np');
  });

  it('falls back to the message key when missing', () => {
    setLocale('en');
    expect(t('this.key.does.not.exist')).toBe('this.key.does.not.exist');
  });
});
