import type { NightRun } from '@/lib/frost';

/**
 * The two curves the whole product is about, drawn as a crisp overlay so the
 * numbers stay legible at any size. The scene behind is the field; this is
 * the instrument.
 */
export function NightCurve({ run, progress }: { run: NightRun; progress: number }) {
  const w = 240;
  const h = 86;
  const pad = 8;

  const temps = run.points.flatMap((p) => [p.air, p.leaf]);
  const min = Math.min(...temps, 0) - 0.5;
  const max = Math.max(...temps) + 0.5;

  const x = (p: number) => pad + p * (w - pad * 2);
  const y = (t: number) => pad + (1 - (t - min) / (max - min)) * (h - pad * 2);

  const d = (pick: (p: NightRun['points'][number]) => number) =>
    run.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.progress).toFixed(1)},${y(pick(p)).toFixed(1)}`)
      .join(' ');

  const point = run.points[Math.round(progress * (run.points.length - 1))];

  return (
    <div className="hud-curve" aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h}>
        <line
          x1={pad}
          x2={w - pad}
          y1={y(0)}
          y2={y(0)}
          stroke="currentColor"
          strokeWidth="0.6"
          strokeDasharray="2 3"
          opacity="0.35"
        />
        <path d={d((p) => p.air)} fill="none" stroke="#8ba2c9" strokeWidth="1.1" strokeDasharray="2.5 2.5" opacity="0.9" />
        <path d={d((p) => p.leaf)} fill="none" stroke="#9fe8e0" strokeWidth="1.4" />
        <line
          x1={x(progress)}
          x2={x(progress)}
          y1={y(point.air)}
          y2={y(point.leaf)}
          stroke="#ffb35c"
          strokeWidth="1.4"
          opacity="0.85"
        />
        <circle cx={x(progress)} cy={y(point.air)} r="1.9" fill="#8ba2c9" />
        <circle cx={x(progress)} cy={y(point.leaf)} r="2.2" fill="#9fe8e0" />
      </svg>
    </div>
  );
}
