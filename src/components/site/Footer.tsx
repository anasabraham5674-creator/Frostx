import { Mark } from './Header';
import type { Dictionary } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n/config';

export function Footer({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const base = `/${locale}`;
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="shell">
        <div className="footer-grid">
          <div>
            <a className="brand" href={base} style={{ marginBottom: '0.9rem' }}>
              <Mark />
              <span className="brand__word" translate="no">
                Frost<span>X</span>
              </span>
            </a>
            <p className="small" style={{ maxWidth: '34ch' }}>
              {dict.footer.tagline}
            </p>
            <p className="tiny" style={{ maxWidth: '38ch', marginTop: '0.75rem' }}>
              {dict.footer.note}
            </p>
          </div>

          <nav aria-label={dict.footer.linksTitle}>
            <p className="tiny" style={{ marginBottom: '0.6rem' }}>
              {dict.footer.linksTitle}
            </p>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.4rem' }}>
              <li>
                <a className="small" href={`${base}#how`}>
                  {dict.nav.how}
                </a>
              </li>
              <li>
                <a className="small" href={`${base}#node`}>
                  {dict.nav.node}
                </a>
              </li>
              <li>
                <a className="small" href={`${base}#forecast`}>
                  {dict.nav.forecast}
                </a>
              </li>
              <li>
                <a className="small" href={`${base}/contact`}>
                  {dict.nav.contact}
                </a>
              </li>
            </ul>
          </nav>

          <div>
            <p className="tiny" style={{ marginBottom: '0.6rem' }}>
              {dict.footer.contactTitle}
            </p>
            <p className="small" style={{ margin: 0 }}>
              {dict.team.school}
            </p>
            <p className="tiny" style={{ marginTop: '0.5rem' }}>
              {dict.team.names.join(' · ')}
            </p>
          </div>
        </div>

        <div className="rule" style={{ marginBlock: '2rem 1rem' }} />

        <p className="tiny" style={{ margin: 0, display: 'flex', flexWrap: 'wrap', gap: '0.35rem 0.6rem' }}>
          <span>© {year} FrostX — {dict.footer.rights}</span>
          <span aria-hidden="true">·</span>
          <span>
            {dict.footer.devBy}{' '}
            <span translate="no" style={{ color: 'var(--ink)' }}>
              Ameur Brahim
            </span>
          </span>
        </p>
      </div>
    </footer>
  );
}
