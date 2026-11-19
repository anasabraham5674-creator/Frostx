'use client';

import dynamic from 'next/dynamic';

/** The blue enclosure, loaded only in the browser: it renders WebGL. */
const EnclosureViewer = dynamic(
  () => import('@/components/device/EnclosureViewer').then((m) => m.EnclosureViewer),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        style={{
          aspectRatio: '16 / 10',
          minHeight: '18rem',
          borderRadius: '4px',
          border: '1px solid var(--line)',
          background: 'radial-gradient(120% 90% at 50% 16%, #1c2836 0%, #0d141d 68%)',
        }}
      />
    ),
  },
);

/** With no node connected the panel shows dashes, as the contact page needs. */
export function ContactViewer() {
  return (
    <EnclosureViewer signal="unknown" t={null} ts={0} pump={false} fan={false} connected={false} />
  );
}
