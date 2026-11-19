import { LocaleSwitch } from '@/components/ui/LocaleSwitch';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { Dictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/config';

export function Mark() {
  return (
    <svg className="brand__mark" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5v19M4.2 7l15.6 10M19.8 7L4.2 17"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M12 6.2 9.6 8.4h4.8L12 6.2ZM12 17.8l2.4-2.2H9.6l2.4 2.2Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Header({
  dict,
  locale,
  labels,
}: {
  dict: Dictionary;
  locale: Locale;
  labels: { toDark: string; toLight: string };
}) {
  const base = `/${locale}`;

  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <a className="brand" href={base} aria-label="FrostX">
          <Mark />
          <span className="brand__word" translate="no">
            Frost<span>X</span>
          </span>
        </a>

        <nav className="nav" aria-label={dict.footer.linksTitle}>
          <a href={`${base}#how`}>{dict.nav.how}</a>
          <a href={`${base}#node`}>{dict.nav.node}</a>
          <a href={`${base}#forecast`}>{dict.nav.forecast}</a>
          <a href={`${base}#gdd`}>{dict.nav.gdd}</a>
          <a href={`${base}#impact`}>{dict.nav.impact}</a>
          <a href={`${base}/contact`}>{dict.nav.contact}</a>
        </nav>

        <LocaleSwitch locale={locale} />
        <ThemeToggle labels={labels} />

        <a className="btn btn--sm btn--primary nav-cta" href={`${base}/contact`}>
          {dict.nav.contact}
        </a>
      </div>
    </header>
  );
}
