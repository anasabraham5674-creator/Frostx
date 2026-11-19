import type { NightRun } from '@/lib/frost';

/**
 * Shown when WebGL is unavailable, the user is on a metered connection, or
 * the scene cannot be mounted. It carries the same information: the two
 * curves, where "now" sits, and how wide the gap is.
 */
export function FieldFallback({ run, progress }: { run: NightRun; progress: number }) {
  const w = 320;
  const h = 200;
  const temps = run.points.flatMap((p) => [p.air, p.leaf]);
  const min = Math.min(...temps) - 0.6;
  const max = Math.max(...temps) + 0.6;

  const x = (p: number) => 22 + p * (w - 44);
  const y = (t: number) => 18 + (1 - (t - min) / (max - min)) * 96;

  const path = (pick: (p: NightRun['points'][number]) => number) =>
    run.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.progress).toFixed(1)},${y(pick(p)).toFixed(1)}`)
      .join(' ');

  const idx = Math.round(progress * (run.points.length - 1));
  const point = run.points[idx];
  const gapPx = Math.abs(y(point.air) - y(point.leaf));

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`Field cross-section: air ${point.air.toFixed(1)} degrees, leaf surface ${point.leaf.toFixed(1)} degrees`}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <defs>
        <linearGradient id="fx-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1c2434" />
          <stop offset="100%" stopColor="#0f141d" />
        </linearGradient>
        <linearGradient id="fx-soil" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bb8f60" />
          <stop offset="100%" stopColor="#664a30" />
        </linearGradient>
      </defs>

      <rect width={w} height={h} fill="url(#fx-sky)" />

      {/* soil cross-section */}
      <rect x="10" y="126" width={w - 20} height="64" fill="url(#fx-soil)" />
      <line x1="10" y1="150" x2={w - 10} y2="150" stroke="#8a6844" strokeWidth="1" />
      <line x1="10" y1="172" x2={w - 10} y2="172" stroke="#5a422c" strokeWidth="1" />

      {/* greenhouse */}
      <path
        d={`M40,126 L40,104 A26,26 0 0 1 92,104 L92,126`}
        fill="none"
        stroke="#8a97ac"
        strokeWidth="1.2"
        opacity="0.85"
      />
      <path
        d={`M40,104 A26,26 0 0 1 92,104`}
        fill="none"
        stroke="#7fb8c9"
        strokeWidth="6"
        opacity="0.12"
      />

      {/* crops */}
      {[112, 132, 152, 172, 192, 212, 232, 252].map((cx, i) => (
        <path
          key={cx}
          d={`M${cx},126 l0,-9 m0,3 l-4,-5 m4,5 l4,-5`}
          stroke={point.leaf < 0 ? '#cfe7ef' : '#8fcb7a'}
          strokeWidth="1.3"
          opacity={0.9 - i * 0.03}
          fill="none"
        />
      ))}

      {/* the gap */}
      <rect
        x={x(progress) - 1.5}
        y={Math.min(y(point.air), y(point.leaf))}
        width="3"
        height={gapPx}
        fill="#ffb35c"
        opacity="0.55"
      />

      {/* curves */}
      <path d={path((p) => p.air)} fill="none" stroke="#7f93b8" strokeWidth="1.4" strokeDasharray="3 3" />
      <path d={path((p) => p.leaf)} fill="none" stroke="#9fe8e0" strokeWidth="1.6" />
      <line x1="22" y1={y(0)} x2={w - 22} y2={y(0)} stroke="#9fe8e0" strokeWidth="0.7" opacity="0.4" />

      <circle cx={x(progress)} cy={y(point.air)} r="2.6" fill="#7f93b8" />
      <circle cx={x(progress)} cy={y(point.leaf)} r="3" fill="#9fe8e0" />
    </svg>
  );
}
