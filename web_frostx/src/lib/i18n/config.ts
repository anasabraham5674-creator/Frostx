export const LOCALES = ['ar', 'en', 'fr'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'ar';

export const LOCALE_LABEL: Record<Locale, string> = {
  ar: 'AR',
  en: 'EN',
  fr: 'FR',
};

/** Full names for the language switcher's accessible label. */
export const LOCALE_NAME: Record<Locale, string> = {
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function dirOf(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/** BCP-47 tags for Intl formatting. */
export const INTL_TAG: Record<Locale, string> = {
  ar: 'ar-DZ',
  en: 'en-GB',
  fr: 'fr-FR',
};

export const SITE = {
  name: 'FrostX',
  nameAr: 'فراست إكس',
  founded: 'El Oued, Algeria',
  team: ['Kennaz Abdeljalil', 'Karrrache Mohamed Ikbal', 'Ameur Brahim'],
};
