import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Reem_Kufi } from 'next/font/google';
import { notFound } from 'next/navigation';

import { Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { getDictionary } from '@/lib/i18n';
import { dirOf, isLocale, LOCALES } from '@/lib/i18n/config';
import type { Locale } from '@/lib/i18n/config';

import '../globals.css';

const display = Reem_Kufi({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-reem',
  display: 'swap',
});

const body = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin', 'latin-ext'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-plex',
  display: 'swap',
});

const THEME_LABELS: Record<Locale, { toDark: string; toLight: string }> = {
  ar: { toDark: 'الوضع الليلي', toLight: 'الوضع المضيء' },
  en: { toDark: 'Dark mode', toLight: 'Light mode' },
  fr: { toDark: 'Mode sombre', toLight: 'Mode clair' },
};

const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem('frostx-theme');var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ECEAE3' },
    { media: '(prefers-color-scheme: dark)', color: '#0d131f' },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);

  return {
    title: dict.meta.title,
    description: dict.meta.description,
    alternates: {
      canonical: `/${locale}`,
      languages: {
        ar: '/ar',
        en: '/en',
        fr: '/fr',
      },
    },
    openGraph: {
      title: dict.meta.title,
      description: dict.meta.description,
      locale,
      type: 'website',
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const dict = getDictionary(locale);

  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      className={`${display.variable} ${body.variable}`}
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <a className="skip-link" href="#main">
          {locale === 'ar' ? 'تجاوز إلى المحتوى' : locale === 'fr' ? 'Aller au contenu' : 'Skip to content'}
        </a>
        <Header dict={dict} locale={locale} labels={THEME_LABELS[locale]} />
        <main id="main">{children}</main>
        <Footer dict={dict} locale={locale} />
      </body>
    </html>
  );
}
