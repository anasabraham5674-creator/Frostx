import type { Metadata } from 'next';

import { ContactForm } from '@/components/site/ContactForm';
import { ContactViewer } from '@/components/site/ContactViewer';
import { getDictionary } from '@/lib/i18n';
import { isLocale, LOCALES } from '@/lib/i18n/config';

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: `${dict.contact.title} — FrostX`, description: dict.contact.lede };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const dict = getDictionary(locale);

  return (
    <>
      <section
        aria-labelledby="contact-title"
        style={{
          padding: 'clamp(4rem, 9vw, 7rem) 0 clamp(2.5rem, 5vw, 4rem)',
          background: 'linear-gradient(180deg, var(--sky-top) 0%, var(--bg) 100%)',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div
          className="shell contact-hero"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 22rem), 1fr))',
            gap: 'clamp(1.5rem, 4vw, 3rem)',
            alignItems: 'center',
          }}
        >
          <div className="fx-settle">
            <p className="eyebrow">{dict.contact.eyebrow}</p>
            <h1
              className="h2"
              id="contact-title"
              style={{ fontSize: 'clamp(2.2rem, 5vw, 3.6rem)', marginTop: '.5rem', maxWidth: '18ch' }}
            >
              {dict.contact.title}
            </h1>
            <p className="lede" style={{ marginTop: '1rem', maxWidth: '44rem' }}>
              {dict.contact.lede}
            </p>
            <p
              style={{
                marginTop: '1.5rem',
                paddingInlineStart: '1rem',
                borderInlineStart: '3px solid var(--frost)',
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.1rem, 2vw, 1.35rem)',
                color: 'var(--frost)',
                lineHeight: 1.5,
              }}
            >
              {dict.contact.tagline}
            </p>
          </div>
          <div className="fx-settle-2">
            <ContactViewer />
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 'clamp(2.5rem, 5vw, 4rem)' }}>
        <div
          className="shell"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
            gap: 'clamp(1.5rem, 4vw, 3rem)',
            alignItems: 'start',
          }}
        >
          <aside
            className="panel panel--quiet fx-settle-2"
            style={{ borderInlineStart: '3px solid var(--frost)', paddingInlineStart: '1.5rem' }}
          >
            <h2 className="panel__title" style={{ fontSize: '1.15rem' }}>
              {dict.contact.sideTitle}
            </h2>
            <p className="small" style={{ color: 'var(--muted)', marginTop: '.75rem', lineHeight: 1.8 }}>
              {dict.contact.sideBody}
            </p>
            <p className="small" style={{ color: 'var(--muted)', marginTop: '1rem', lineHeight: 1.8 }}>
              {dict.contact.limitNote}
            </p>
          </aside>

          <div className="fx-settle-3">
            <ContactForm dict={dict} />
          </div>
        </div>
      </section>
    </>
  );
}
