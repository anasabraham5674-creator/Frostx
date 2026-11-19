import type { Dictionary } from '@/lib/i18n';

export function ImpactSection({ dict }: { dict: Dictionary }) {
  return (
    <section className="section" id="impact" aria-labelledby="impact-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.impact.eyebrow}</p>
            <h2 className="h2" id="impact-title">
              {dict.impact.title}
            </h2>
          </div>
          <p className="lede">{dict.impact.lede}</p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 17rem), 1fr))',
            gap: '0',
            borderTop: '1px solid var(--line)',
          }}
        >
          {dict.impact.items.map((item, i) => (
            <div
              key={item.title}
              style={{
                padding: '1.5rem 0',
                paddingInlineEnd: '1.5rem',
                borderTop: i > 1 ? '1px solid var(--line)' : undefined,
              }}
            >
              <h3 className="h3" style={{ margin: 0 }}>
                {item.title}
              </h3>
              <p className="small" style={{ margin: '0.4rem 0 0', maxWidth: '34ch' }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function RoadmapSection({ dict }: { dict: Dictionary }) {
  return (
    <section className="section" aria-labelledby="roadmap-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.roadmap.eyebrow}</p>
            <h2 className="h2" id="roadmap-title">
              {dict.roadmap.title}
            </h2>
          </div>
        </div>

        <ol
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'grid',
            gap: '1.25rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
          }}
        >
          {dict.roadmap.steps.map((step, i) => (
            <li
              key={step.title}
              style={{
                borderTop: '1px solid var(--line)',
                paddingTop: '0.9rem',
                position: 'relative',
              }}
            >
              <span
                className="num tiny"
                style={{ color: 'var(--frost)', display: 'block', marginBottom: '0.35rem' }}
              >
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="h3" style={{ margin: 0 }}>
                {step.title}
              </h3>
              <p className="small" style={{ margin: '0.35rem 0 0' }}>
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TeamSection({ dict }: { dict: Dictionary }) {
  return (
    <section className="section" aria-labelledby="team-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.team.eyebrow}</p>
            <h2 className="h2" id="team-title">
              {dict.team.title}
            </h2>
          </div>
          <div>
            <p className="small" style={{ margin: 0 }}>
              {dict.team.school}
            </p>
            <p className="tiny" style={{ marginTop: '0.4rem' }}>
              {dict.team.project}
            </p>
          </div>
        </div>

        <ul
          style={{
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gap: '1rem',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))',
          }}
        >
          {dict.team.names.map((name) => (
            <li key={name} style={{ borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
              <span className="h3">{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CtaSection({ dict, localeHref }: { dict: Dictionary; localeHref: string }) {
  return (
    <section className="section" aria-labelledby="cta-title">
      <div className="shell">
        <div
          className="panel"
          style={{
            display: 'grid',
            gap: '1.5rem',
            alignItems: 'center',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
            borderColor: 'color-mix(in oklab, var(--frost) 45%, var(--line))',
          }}
        >
          <div>
            <h2 className="h2" id="cta-title" style={{ margin: 0 }}>
              {dict.cta.title}
            </h2>
            <p className="small" style={{ margin: '0.6rem 0 0', maxWidth: '46ch' }}>
              {dict.cta.body}
            </p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <a className="btn btn--primary" href={`${localeHref}/contact`}>
              {dict.cta.button}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
