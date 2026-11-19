import type { Dictionary } from './ar';
import { ar } from './ar';
import { en } from './en';
import { fr } from './fr';
import type { Locale } from './config';

const DICTIONARIES: Record<Locale, Dictionary> = { ar, en, fr };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? ar;
}

export type { Dictionary };
