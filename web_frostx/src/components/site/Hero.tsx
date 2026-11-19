'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';

import { clockLabel, pointAt, signalFromTemperature } from '@/lib/frost';
import { buildNight } from '@/lib/frost/night';
import type { Dictionary } from '@/lib/i18n';
import { FieldFallback } from './FieldFallback';
import { NightCurve } from './NightCurve';

const FieldScene = dynamic(() => import('@/components/three/FieldScene'), {
  ssr: false,
  loading: () => null,
});

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function Hero({ dict, localeHref }: { dict: Dictionary; localeHref: string }) {
  const run = useMemo(() => buildNight(), []);
  const [progress, setProgress] = useState(0.42);
  const [mode, setMode] = useState<'pending' | '3d' | 'flat'>('pending');
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReduceMotion(reduced);

    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    let webgl = false;
    try {
      const probe = document.createElement('canvas');
      webgl = Boolean(probe.getContext('webgl2') ?? probe.getContext('webgl'));
    } catch {
      webgl = false;
    }
    setMode(webgl && !connection?.saveData ? '3d' : 'flat');
  }, []);

  const point = pointAt(run, progress);
  const signal = signalFromTemperature(point.leaf);
  const cold = clamp((1.8 - point.leaf) / 3.6, 0, 1);
  const gap = point.air - point.leaf;
  const clock = clockLabel(point.hour);

  const stateLabel =
    signal === 'frost' ? dict.device.states.frost : signal === 'warn' ? dict.device.states.warn : dict.device.states.ok;
  const signalClass =
    signal === 'frost' ? 'sig-frost' : signal === 'warn' ? 'sig-warn' : 'sig-ok';

  return (
    <section className="hero section section--flush" aria-labelledby="hero-title">
      <div className="shell">
        <div className="hero__grid">
          <div>
            <h1 id="hero-title" className="display hero__title fx-settle">
              {dict.hero.titleA} <em>{dict.hero.titleEm}</em>
              {dict.hero.titleB}
            </h1>

            <p className="lede hero__lede fx-settle-2">{dict.hero.lede}</p>

            <div className="hero__actions fx-settle-3">
              <a className="btn btn--primary" href={`${localeHref}/contact`}>
                {dict.hero.ctaConnect}
              </a>
              <a className="btn" href="#how">
                {dict.hero.ctaHow}
              </a>
            </div>

            <dl className="hero__stats">
              <div className="hero__stat">
                <dt className="hero__stat-label">{dict.hero.statAir}</dt>
                <dd className="hero__stat-value num">
                  {point.air.toFixed(1)}
                  <small>°</small>
                </dd>
              </div>
              <div className="hero__stat">
                <dt className="hero__stat-label">{dict.hero.statLeaf}</dt>
                <dd className="hero__stat-value num">
                  {point.leaf.toFixed(1)}
                  <small>°</small>
                </dd>
              </div>
              <div className="hero__stat hero__stat--gap">
                <dt className="hero__stat-label">{dict.hero.statGap}</dt>
                <dd className="hero__stat-value num">
                  {gap.toFixed(1)}
                  <small>°</small>
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <div className="hero__stage">
              <div className="hero__stage-caption">
                <span className={`pill ${signalClass}`} style={{ border: 0, padding: 0, background: 'none' }}>
                  <span className="pill__dot" aria-hidden="true" />
                </span>
                <span>{dict.hero.stageCaption}</span>
                <span aria-hidden="true">·</span>
                <span className="num">{clock}</span>
              </div>

              <NightCurve run={run} progress={progress} />

              {mode === '3d' && <p className="view-hint tiny">{dict.view.hint}</p>}

              {mode === '3d' ? (
                <div className="canvas-wrap">
                  <FieldScene
                    signal={signal}
                    cold={cold}
                    reduceMotion={reduceMotion}
                    label={dict.view.label}
                  />
                </div>
              ) : (
                <div className="canvas-wrap">
                  <FieldFallback run={run} progress={progress} />
                </div>
              )}
            </div>

            <div className="timeline">
              <div className="timeline__head">
                <span className="timeline__clock num">{clock}</span>
                <span className={`pill ${signalClass}`}>
                  <span className="pill__dot" aria-hidden="true" />
                  {stateLabel}
                </span>
              </div>

              <label className="sr-only" htmlFor="night-scrub">
                {dict.hero.sliderHint}
              </label>
              <input
                id="night-scrub"
                name="night-scrub"
                className="scrub"
                type="range"
                min={0}
                max={100}
                step={0.5}
                value={Math.round(progress * 100)}
                aria-valuetext={`${clock} — ${dict.hero.statAir} ${point.air.toFixed(
                  1,
                )}°, ${dict.hero.statLeaf} ${point.leaf.toFixed(1)}°`}
                onChange={(e) => setProgress(Number(e.target.value) / 100)}
              />

              <div className="timeline__labels" aria-hidden="true">
                {[0, 0.25, 0.5, 0.75, 1].map((step) => (
                  <span key={step}>
                    {clockLabel(run.startHour + (run.endHour - run.startHour) * step)}
                  </span>
                ))}
              </div>

              <p className="tiny" style={{ marginTop: '0.45rem' }}>
                {dict.hero.modelNote}
              </p>
            </div>
          </div>
        </div>

        <table className="sr-only">
          <caption>{dict.hero.stageCaption}</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">{dict.hero.statAir}</th>
              <th scope="col">{dict.hero.statLeaf}</th>
            </tr>
          </thead>
          <tbody>
            {run.points
              .filter((_, i) => i % 4 === 0)
              .map((p) => (
                <tr key={p.hour}>
                  <td>{clockLabel(p.hour)}</td>
                  <td>{p.air.toFixed(1)}°</td>
                  <td>{p.leaf.toFixed(1)}°</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
