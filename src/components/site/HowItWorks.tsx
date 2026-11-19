import type { Dictionary } from '@/lib/i18n';

export function HowItWorks({ dict }: { dict: Dictionary }) {
  return (
    <section className="section" id="how" aria-labelledby="how-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.how.eyebrow}</p>
            <h2 className="h2" id="how-title">
              {dict.how.title}
            </h2>
          </div>
          <p className="lede">{dict.how.lede}</p>
        </div>

        <ol className="steps" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {dict.how.steps.map((step) => (
            <li className="step" key={step.n}>
              <span className="step__n num" aria-hidden="true">
                {step.n}
              </span>
              <div className="step__body">
                <h3 className="h3" style={{ margin: 0 }}>
                  {step.title}
                </h3>
                <p className="small" style={{ margin: '0.35rem 0 0' }}>
                  {step.body}
                </p>
                <div className="step__meta">
                  {step.meta.map((chip) => (
                    <code key={chip}>{chip}</code>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <p className="tiny" style={{ marginTop: '1rem', maxWidth: '60ch' }}>
          {dict.how.note}
        </p>
      </div>
    </section>
  );
}
