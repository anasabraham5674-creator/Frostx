'use client';

import { usePathname } from 'next/navigation';

import { LOCALES, LOCALE_LABEL, LOCALE_NAME } from '@/lib/i18n/config';
import type { Locale } from '@/lib/i18n/config';

export function LocaleSwitch({ locale }: { locale: Locale }) {
  const pathname = usePathname() || `/${locale}`;
  const segments = pathname.split('/');
  segments[1] = locale;

  return (
    <nav className="locale-switch" aria-label="Language">
      {LOCALES.map((code) => {
        const parts = [...segments];
        parts[1] = code;
        return (
          <a
            key={code}
            href={parts.join('/') || `/${code}`}
            hrefLang={code}
            lang={code}
            aria-current={code === locale ? 'true' : undefined}
            title={LOCALE_NAME[code]}
          >
            {LOCALE_LABEL[code]}
          </a>
        );
      })}
    </nav>
  );
}
