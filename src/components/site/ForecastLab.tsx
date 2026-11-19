'use client';

import { useState } from 'react';

import {
  assessRisk,
  canopyOffset,
  MODEL_RMSE_C,
  predictMinimumTemperature,
} from '@/lib/frost';
import type { Dictionary } from '@/lib/i18n';

const LEVEL_COLOR: Record<string, string> = {
  low: 'var(--sap)',
  moderate: 'var(--ember)',
  high: 'var(--ember)',
  critical: 'var(--alert)',
};

export function ForecastLab({ dict }: { dict: Dictionary }) {
  const [t0, setT0] = useState(16);
  const [td, setTd] = useState(-2);
  const [hours, setHours] = useState(10);

  const tp = predictMinimumTemperature(t0, td);
  const offset = canopyOffset(tp, 1.2, 0.05);
  const leafMin = tp - offset;
  const risk = assessRisk({
    airMin: tp,
    leafMin,
    dewPoint: td,
    coolingRate: 1.1,
    wind: 1.2,
    cloud: 0.05,
  });
  const level = dict.forecast.levels[risk.level];

  return (
    <section className="section" id="forecast" aria-labelledby="forecast-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.forecast.eyebrow}</p>
            <h2 className="h2" id="forecast-title">
              {dict.forecast.title}
            </h2>
          </div>
          <p className="lede">{dict.forecast.lede}</p>
        </div>

        <div
          style={{
            display: 'grid',
            gap: 'clamp(1rem, 3vw, 2rem)',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))',
          }}
        >
          <div className="panel">
            <div className="panel__head">
              <span className="panel__title">{dict.forecast.modelTag}</span>
              <span className="pill num">±{MODEL_RMSE_C.toFixed(1)}°</span>
            </div>

            <div className="field">
              <label htmlFor="t0">
                <span>{dict.forecast.t0}</span>
                <output htmlFor="t0" className="num">
                  {t0.toFixed(1)}°
                </output>
              </label>
              <input
                id="t0"
                name="t0"
                className="scrub"
                type="range"
                min={0}
                max={26}
                step={0.2}
                value={t0}
                onChange={(e) => setT0(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="td">
                <span>{dict.forecast.td}</span>
                <output htmlFor="td" className="num">
                  {td.toFixed(1)}°
                </output>
              </label>
              <input
                id="td"
                name="td"
                className="scrub"
                type="range"
                min={-14}
                max={14}
                step={0.2}
                value={td}
                onChange={(e) => setTd(Number(e.target.value))}
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="hours">
                <span>{dict.forecast.hours}</span>
                <output htmlFor="hours" className="num">
                  {hours}
                </output>
              </label>
              <input
                id="hours"
                name="hours"
                className="scrub"
                type="range"
                min={4}
                max={14}
                step={0.5}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="panel" style={{ display: 'grid', alignContent: 'space-between', gap: '1.25rem' }}>
            <div>
              <p className="tiny" style={{ margin: 0 }}>
                {dict.forecast.resultLabel}
              </p>
              <p className="result num" style={{ margin: '0.2rem 0 0' }}>
                {tp.toFixed(1)}
                <small>°C</small>
              </p>
              <p className="tiny" style={{ marginTop: '0.35rem' }}>
                {dict.hero.statLeaf}: <span className="num">{leafMin.toFixed(1)}°</span>
              </p>
            </div>

            <div>
              <p className="tiny" style={{ margin: 0 }}>
                {dict.forecast.riskLabel}
              </p>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBlock: '0.35rem 0.5rem' }}>
                <span className="h3" style={{ color: LEVEL_COLOR[risk.level] }}>
                  {level}
                </span>
                <span className="tiny num" style={{ marginInlineStart: 'auto' }}>
                  {risk.score}/100
                </span>
              </div>
              <div className="meter" role="img" aria-label={`${dict.forecast.riskLabel}: ${level} ${risk.score}`}>
                <div
                  className="meter__fill"
                  style={{ width: `${risk.score}%`, background: LEVEL_COLOR[risk.level] }}
                />
              </div>
            </div>

            <p className="tiny" style={{ margin: 0, borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
              {dict.forecast.caveat}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
