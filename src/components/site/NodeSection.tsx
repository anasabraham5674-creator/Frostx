'use client';

import { useEffect, useState } from 'react';

import type { Dictionary } from '@/lib/i18n';

import { NodeDiagram } from './NodeDiagram';

export function NodeSection({ dict }: { dict: Dictionary }) {
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const onPart = (event: Event) => {
      const detail = (event as CustomEvent<number | null>).detail;
      setActive(typeof detail === 'number' ? detail : null);
    };
    window.addEventListener('frostx-part', onPart);
    return () => window.removeEventListener('frostx-part', onPart);
  }, []);

  return (
    <section className="section" id="node" aria-labelledby="node-title">
      <div className="shell">
        <div className="section-head">
          <div>
            <p className="eyebrow">{dict.node.eyebrow}</p>
            <h2 className="h2" id="node-title">
              {dict.node.title}
            </h2>
          </div>
          <p className="lede">{dict.node.lede}</p>
        </div>

        <div
          style={{
            display: 'grid',
            gap: 'clamp(1.25rem, 3vw, 2.5rem)',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 24rem), 1fr))',
            alignItems: 'stretch',
          }}
        >
          <div style={{ display: 'grid', gap: '0.75rem', alignContent: 'start' }}>
            <div className="panel" style={{ padding: 'clamp(0.5rem, 1.5vw, 1rem)' }}>
              <NodeDiagram
                parts={dict.node.modelParts}
                labels={dict.node.diagram}
                label={dict.node.modelCaption}
              />
            </div>

            <ol
              aria-label={dict.node.modelCaption}
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                display: 'grid',
                gap: '0.3rem',
                gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))',
              }}
            >
              {dict.node.modelParts.map((name, index) => {
                const isActive = active === index;
                return (
                  <li
                    key={`${name}-${index}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.25rem 0.4rem',
                      borderRadius: '3px',
                      border: `1px solid ${isActive ? 'var(--line-strong)' : 'transparent'}`,
                      background: isActive ? 'var(--bg-sunken)' : 'transparent',
                      transition: 'background 120ms ease, border-color 120ms ease',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="num"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '1.15rem',
                        height: '1.15rem',
                        flex: '0 0 auto',
                        borderRadius: '999px',
                        border: '1px solid var(--line-strong)',
                        fontSize: '0.6rem',
                        color: isActive ? 'var(--ink)' : 'var(--muted)',
                      }}
                    >
                      {index + 1}
                    </span>
                    <span className="tiny" style={{ margin: 0, color: isActive ? 'var(--ink)' : 'var(--muted)' }}>
                      {name}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div>
            <table className="spec-table">
              <caption className="sr-only">{dict.node.title}</caption>
              <thead>
                <tr>
                  <th scope="col">{dict.node.tableHead.part}</th>
                  <th scope="col">{dict.node.tableHead.pin}</th>
                  <th scope="col">{dict.node.tableHead.role}</th>
                </tr>
              </thead>
              <tbody>
                {dict.node.parts.map((part) => (
                  <tr key={part.part}>
                    <td style={{ whiteSpace: 'nowrap' }}>{part.part}</td>
                    <td className="pin">{part.pin}</td>
                    <td className="small" style={{ color: 'var(--muted)' }}>
                      {part.role}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="tiny" style={{ marginTop: '1rem', maxWidth: '52ch' }}>
              {dict.node.note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
