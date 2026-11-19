'use client';

import { useEffect, useState } from 'react';

const INK = '#eef4fb';
const FROST = '#9fe8e0';
const WOOD_EDGE = '#b99565';

export interface DiagramLabels {
  fanOn: string;
  fanOff: string;
  tempLabel: string;
  frost: string;
}

/**
 * The node, drawn flat, with two things you can move.
 *
 * A plan view of the test board — no perspective, no lighting: a wooden base,
 * seven parts, and five short wires that each join two neighbours. The fan
 * turns, the night temperature can be dragged below zero to frost the board,
 * and hovering a part (or tabbing to it) highlights it and its legend row.
 */
export function NodeDiagram({
  parts,
  labels,
  label,
}: {
  parts: string[];
  labels: DiagramLabels;
  /** Describes the drawing for assistive technology; never rendered. */
  label?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [spinning, setSpinning] = useState(true);
  const [temp, setTemp] = useState(6);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    setReduceMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('frostx-part', { detail: active }));
    return () => {
      window.dispatchEvent(new CustomEvent('frostx-part', { detail: null }));
    };
  }, [active]);

  const name = (index: number) => parts[index] ?? '';
  const frozen = temp <= 0;
  const frostStrength = Math.min(1, Math.max(0, -temp / 8));

  const bind = (index: number) => ({
    tabIndex: 0,
    role: 'button' as const,
    'aria-label': name(index),
    onMouseEnter: () => setActive(index),
    onMouseLeave: () => setActive((current) => (current === index ? null : current)),
    onFocus: () => setActive(index),
    onBlur: () => setActive((current) => (current === index ? null : current)),
    style: { cursor: 'pointer' as const, outline: 'none' },
  });

  const edge = (index: number) => (active === index ? FROST : 'rgba(10, 18, 28, 0.45)');
  const weight = (index: number) => (active === index ? 3 : 1.5);

  const number = (index: number, x: number, y: number) => (
    <g aria-hidden="true">
      <circle
        cx={x}
        cy={y}
        r={15}
        fill="#0a1220"
        stroke={active === index ? FROST : 'rgba(159, 232, 224, 0.55)'}
        strokeWidth={active === index ? 3 : 2}
      />
      <text
        x={x}
        y={y + 5}
        textAnchor="middle"
        fontFamily="ui-monospace, monospace"
        fontSize="15"
        fill={INK}
      >
        {index + 1}
      </text>
    </g>
  );

  const holes = (x: number, y: number, rows: number, cols: number, stepX: number, stepY: number) =>
    Array.from({ length: rows * cols }, (_, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      return (
        <circle
          key={`${r}-${c}`}
          cx={x + c * stepX}
          cy={y + r * stepY}
          r={2.4}
          fill="rgba(24, 32, 44, 0.55)"
        />
      );
    });

  return (
    <div style={{ display: 'grid', gap: '0.6rem' }}>
      <style>{`@keyframes frostx-fan { to { transform: rotate(360deg); } }`}</style>

      <svg
        viewBox="0 0 800 470"
        role="img"
        aria-label={label ?? labels.tempLabel}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <defs>
          <linearGradient id="board-wood" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ecd3ab" />
            <stop offset="55%" stopColor="#dcbc8d" />
            <stop offset="100%" stopColor="#c8a677" />
          </linearGradient>
          <pattern id="board-grain" width="22" height="16" patternUnits="userSpaceOnUse">
            <path d="M0 9 Q11 5 22 9" stroke="rgba(120, 88, 50, 0.18)" strokeWidth="1" fill="none" />
          </pattern>
          <radialGradient id="board-frost" cx="0.5" cy="0.45" r="0.75">
            <stop offset="0%" stopColor="#dff2ff" stopOpacity="0.75" />
            <stop offset="70%" stopColor="#cfe8f8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#bcdcf0" stopOpacity="0.1" />
          </radialGradient>
          <marker id="wire-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill={FROST} />
          </marker>
        </defs>

        {/* the wooden base */}
        <g {...bind(0)}>
          <title>{name(0)}</title>
          <rect
            x="46"
            y="46"
            width="708"
            height="378"
            rx="16"
            fill="url(#board-wood)"
            stroke={edge(0)}
            strokeWidth={weight(0)}
          />
          <rect x="46" y="46" width="708" height="378" rx="16" fill="url(#board-grain)" />
        </g>
        {number(0, 712, 88)}

        {/* the frost wash sits under the parts, so their colours stay readable */}
        {frostStrength > 0 && (
          <rect
            x="46"
            y="46"
            width="708"
            height="378"
            rx="16"
            fill="url(#board-frost)"
            opacity={0.2 + frostStrength * 0.45}
            pointerEvents="none"
            aria-hidden="true"
          />
        )}

        {/* 1 — ESP32 */}
        <g {...bind(1)}>
          <title>{name(1)}</title>
          <rect
            x="92"
            y="104"
            width="158"
            height="112"
            rx="10"
            fill="#16543e"
            stroke={edge(1)}
            strokeWidth={weight(1)}
          />
          <rect x="140" y="130" width="64" height="52" rx="6" fill="#c9d3dd" />
          <rect x="150" y="140" width="44" height="30" rx="3" fill="#9aa7b4" />
          {Array.from({ length: 6 }, (_, k) => (
            <rect key={`lp${k}`} x="102" y={116 + k * 15} width="12" height="7" rx="2" fill="#e7eef5" />
          ))}
          {Array.from({ length: 6 }, (_, k) => (
            <rect key={`rp${k}`} x="228" y={116 + k * 15} width="12" height="7" rx="2" fill="#e7eef5" />
          ))}
        </g>
        {number(1, 112, 90)}

        {/* 2 — breadboard */}
        <g {...bind(2)}>
          <title>{name(2)}</title>
          <rect
            x="300"
            y="112"
            width="232"
            height="86"
            rx="8"
            fill="#e9e7e0"
            stroke={edge(2)}
            strokeWidth={weight(2)}
          />
          <rect x="300" y="150" width="232" height="4" fill="rgba(24, 32, 44, 0.12)" />
          {holes(318, 126, 2, 12, 17, 12)}
          {holes(318, 162, 2, 12, 17, 12)}
          <rect x="306" y="120" width="228" height="4" rx="2" fill="rgba(24, 32, 44, 0.08)" />
          <rect x="306" y="184" width="228" height="4" rx="2" fill="rgba(24, 32, 44, 0.08)" />
        </g>
        {number(2, 318, 98)}

        {/* 3 — both relays */}
        <g {...bind(3)}>
          <title>{name(3)}</title>
          {[148, 288].map((x) => (
            <g key={x}>
              <rect
                x={x}
                y={272}
                width="112"
                height="70"
                rx="8"
                fill="#1f7a5c"
                stroke={edge(3)}
                strokeWidth={weight(3)}
              />
              <rect x={x + 14} y={288} width="34" height="38" rx="4" fill="#2f6fd0" />
              <rect x={x + 64} y={288} width="34" height="38" rx="4" fill="#2f6fd0" />
              <rect x={x + 12} y={330} width="88" height="4" rx="2" fill="rgba(0,0,0,0.25)" />
            </g>
          ))}
        </g>
        {number(3, 166, 256)}

        {/* 4 — temperature probe */}
        <g {...bind(4)}>
          <title>{name(4)}</title>
          <rect
            x="452"
            y="272"
            width="44"
            height="66"
            rx="18"
            fill="#eef3f8"
            stroke={edge(4)}
            strokeWidth={weight(4)}
          />
          <rect x="466" y="296" width="16" height="10" rx="2" fill="#b9c4d0" />
          <rect x="464" y="338" width="20" height="46" rx="4" fill="#aeb9c6" />
          <rect x="470" y="338" width="8" height="46" fill="#8d99a8" />
        </g>
        {number(4, 520, 300)}

        {/* 5 — fan */}
        <g {...bind(5)}>
          <title>{name(5)}</title>
          <circle
            cx="620"
            cy="182"
            r="52"
            fill="rgba(12, 18, 26, 0.55)"
            stroke={edge(5)}
            strokeWidth={weight(5)}
          />
          <g
            style={{
              transformOrigin: '620px 182px',
              transformBox: 'view-box',
              animation: spinning && !reduceMotion ? 'frostx-fan 2.4s linear infinite' : 'none',
            }}
          >
            {[0, 1, 2, 3].map((k) => (
              <ellipse
                key={k}
                cx="620"
                cy="152"
                rx="16"
                ry="28"
                fill="#b9c6d4"
                transform={`rotate(${k * 90} 620 182)`}
                opacity={0.85}
              />
            ))}
          </g>
          <circle cx="620" cy="182" r="13" fill="#dbe4ee" />
          <circle cx="620" cy="182" r="5" fill="#7d8a99" />
        </g>
        {number(5, 604, 108)}

        {/* 6 — the five short jumpers */}
        <g {...bind(6)}>
          <title>{name(6)}</title>
          <path d="M250 150 C 268 150, 282 138, 300 138" stroke="#c0392b" strokeWidth={active === 6 ? 7 : 5} fill="none" strokeLinecap="round" />
          <path d="M532 138 C 552 138, 556 168, 570 170" stroke="#1b1f24" strokeWidth={active === 6 ? 7 : 5} fill="none" strokeLinecap="round" />
          <path d="M170 216 C 176 240, 190 254, 198 272" stroke="#e0b429" strokeWidth={active === 6 ? 7 : 5} fill="none" strokeLinecap="round" />
          <path d="M260 300 L 288 300" stroke="#2f8f6b" strokeWidth={active === 6 ? 7 : 5} fill="none" strokeLinecap="round" />
          <path d="M420 198 C 432 232, 452 258, 460 272" stroke="#2b5fa8" strokeWidth={active === 6 ? 7 : 5} fill="none" strokeLinecap="round" />
        </g>

        {/* a leader line, because "wires" is not obvious on a flat plan */}
        <g aria-hidden="true" pointerEvents="none">
          <path
            d="M276 96 L 276 132"
            stroke={active === 6 ? FROST : 'rgba(159, 232, 224, 0.7)'}
            strokeWidth="2"
            strokeDasharray="4 4"
            markerEnd="url(#wire-arrow)"
          />
        </g>
        {number(6, 276, 78)}

        {/* frost, when the night temperature is dragged under zero */}
        {frostStrength > 0 && (
          <g aria-hidden="true" pointerEvents="none">
            {[
              [140, 200],
              [352, 224],
              [520, 196],
              [212, 300],
              [420, 350],
              [640, 250],
              [300, 150],
              [600, 330],
            ].map(([cx, cy], i) => (
              <g key={i} opacity={0.35 + frostStrength * 0.5}>
                <path
                  d={`M${cx} ${cy - 7} L${cx} ${cy + 7} M${cx - 6} ${cy - 3.5} L${cx + 6} ${cy + 3.5} M${cx + 6} ${cy - 3.5} L${cx - 6} ${cy + 3.5}`}
                  stroke="#eaf8ff"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>
        )}
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
        <button
          type="button"
          className={spinning ? 'btn btn--sm btn--primary' : 'btn btn--sm'}
          aria-pressed={spinning}
          onClick={() => setSpinning((value) => !value)}
        >
          {spinning ? labels.fanOn : labels.fanOff}
        </button>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 14rem' }}>
          <span className="tiny" style={{ whiteSpace: 'nowrap' }}>
            {labels.tempLabel}
          </span>
          <input
            type="range"
            min={-8}
            max={14}
            step={0.5}
            value={temp}
            onChange={(event) => setTemp(Number(event.target.value))}
            aria-label={labels.tempLabel}
            style={{ flex: 1, accentColor: 'var(--frost)' }}
          />
          <output className="tiny num" style={{ minWidth: '3.4rem', direction: 'ltr' }}>
            {temp.toFixed(1)} °C
          </output>
        </label>

        {frozen && (
          <span className="pill sig-frost">
            <span className="pill__dot" aria-hidden="true" />
            {labels.frost}
          </span>
        )}
      </div>
    </div>
  );
}
