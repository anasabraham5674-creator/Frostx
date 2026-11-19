import type { Dictionary } from '@/lib/i18n';

/**
 * The product's whole argument in one figure: two thermometers, one gap.
 * Static, server-rendered, and readable without JavaScript.
 */
export function GapSection({ dict }: { dict: Dictionary }) {
  const air = 4;
  const leaf = -0.6;
  const gap = air - leaf;

  // Map −2 … 6 °C onto 0–100 % of the bar.
  const pct = (t: number) => ((t + 2) / 8) * 100;

  return (
    <section className="section" id="gap" aria-labelledby="gap-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.gap.eyebrow}</p>
            <h2 className="h2" id="gap-title">
              {dict.gap.title}
            </h2>
          </div>
          <p className="lede">{dict.gap.p1}</p>
        </div>

        <div
          style={{
            display: 'grid',
            gap: 'clamp(1.5rem, 4vw, 3rem)',
            gridTemplateColumns: 'minmax(0, 1fr)',
          }}
        >
          <div className="gapbar" role="img" aria-label={`${air}° air, ${leaf}° leaf surface, gap ${gap.toFixed(1)}°`}>
            <div
              className="gapbar__band"
              style={{
                insetInlineStart: `${pct(leaf)}%`,
                width: `${pct(air) - pct(leaf)}%`,
              }}
            />
            <div className="gapbar__line" style={{ top: `${100 - pct(air)}%` }} data-label={`${air.toFixed(1)}° · ${dict.hero.statAir}`} />
            <div className="gapbar__line" style={{ top: `${100 - pct(leaf)}%` }} data-label={`${leaf.toFixed(1)}° · ${dict.hero.statLeaf}`} />
            <div className="gapbar__mark" style={{ top: `${100 - pct(leaf)}%`, insetInlineStart: '0.5rem' }} />
            <div className="gapbar__mark" style={{ top: `${100 - pct(air)}%`, insetInlineStart: '0.5rem' }} />
            <span
              className="tiny"
              style={{
                position: 'absolute',
                insetInlineStart: '50%',
                top: '0.45rem',
                transform: 'translateX(-50%)',
                color: 'var(--ember)',
                fontWeight: 500,
              }}
            >
              {dict.hero.statGap} {gap.toFixed(1)}°
            </span>
          </div>
        </div>

        <div className="gap-points">
          {dict.gap.points.map((point) => (
            <div className="gap-point" key={point.title}>
              <h3 className="h3" style={{ marginBottom: '0.4rem' }}>
                {point.title}
              </h3>
              <p className="small" style={{ margin: 0 }}>
                {point.body}
              </p>
            </div>
          ))}
        </div>

        <p className="small" style={{ marginTop: '1.75rem', maxWidth: '62ch' }}>
          {dict.gap.p2}
        </p>
        <p className="small" style={{ margin: '0.85rem 0 0', color: 'var(--frost)', maxWidth: '62ch' }}>
          {dict.gap.source}
        </p>
      </div>
    </section>
  );
}
