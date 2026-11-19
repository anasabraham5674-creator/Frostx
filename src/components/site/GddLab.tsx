'use client';

import { useState } from 'react';

import { accumulatedGdd, CROP_IDS, CROPS, dailyGdd } from '@/lib/frost/gdd';
import type { CropId } from '@/lib/frost/gdd';
import type { Dictionary } from '@/lib/i18n';

export function GddLab({ dict }: { dict: Dictionary }) {
  const [crop, setCrop] = useState<CropId>('potato');
  const [tmax, setTmax] = useState(22);
  const [tmin, setTmin] = useState(7);
  const [days, setDays] = useState(14);

  const spec = CROPS[crop];
  const perDay = dailyGdd(tmax, tmin, spec);
  const total = accumulatedGdd(days, tmax, tmin, spec);

  return (
    <section className="section" id="gdd" aria-labelledby="gdd-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.gdd.eyebrow}</p>
            <h2 className="h2" id="gdd-title">
              {dict.gdd.title}
            </h2>
          </div>
          <p className="lede">{dict.gdd.lede}</p>
        </div>

        <div
          style={{
            display: 'grid',
            gap: 'clamp(1rem, 3vw, 2rem)',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 19rem), 1fr))',
          }}
        >
          <div className="panel">
            <div className="field">
              <label htmlFor="crop">{dict.gdd.cropLabel}</label>
              <select
                id="crop"
                name="crop"
                value={crop}
                onChange={(e) => setCrop(e.target.value as CropId)}
              >
                {CROP_IDS.map((id) => (
                  <option key={id} value={id}>
                    {dict.gdd.crops[id]} · {CROPS[id].base}°
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="tmax-gdd">
                <span>{dict.gdd.tmax}</span>
                <output htmlFor="tmax-gdd" className="num">
                  {tmax.toFixed(0)}°
                </output>
              </label>
              <input
                id="tmax-gdd"
                name="tmax"
                className="scrub"
                type="range"
                min={0}
                max={45}
                step={1}
                value={tmax}
                onChange={(e) => setTmax(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label htmlFor="tmin-gdd">
                <span>{dict.gdd.tmin}</span>
                <output htmlFor="tmin-gdd" className="num">
                  {tmin.toFixed(0)}°
                </output>
              </label>
              <input
                id="tmin-gdd"
                name="tmin"
                className="scrub"
                type="range"
                min={-6}
                max={30}
                step={1}
                value={tmin}
                onChange={(e) => setTmin(Number(e.target.value))}
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="days-gdd">
                <span>{dict.gdd.days}</span>
                <output htmlFor="days-gdd" className="num">
                  {days}
                </output>
              </label>
              <input
                id="days-gdd"
                name="days"
                className="scrub"
                type="range"
                min={1}
                max={120}
                step={1}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="panel" style={{ display: 'grid', alignContent: 'space-between', gap: '1.25rem' }}>
            <div>
              <p className="tiny" style={{ margin: 0 }}>
                {dict.gdd.resultLabel}
              </p>
              <p className="result num" style={{ margin: '0.2rem 0 0' }}>
                {Math.round(total)}
                <small>{dict.gdd.unit}</small>
              </p>
            </div>

            <div>
              <p className="tiny" style={{ margin: 0 }}>
                {dict.gdd.avgLabel}
              </p>
              <p className="h3 num" style={{ margin: '0.15rem 0 0' }}>
                {perDay.toFixed(1)} <span className="tiny">{dict.gdd.unit}</span>
              </p>
            </div>

            <p className="tiny" style={{ margin: 0, borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
              {dict.gdd.note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
