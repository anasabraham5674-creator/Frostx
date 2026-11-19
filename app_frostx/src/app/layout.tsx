import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, Reem_Kufi } from 'next/font/google';

import './globals.css';

const display = Reem_Kufi({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-reem',
  display: 'swap',
});

const body = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin', 'latin-ext'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-plex',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'FrostX',
  description: 'Frost warning and protection for Saharan fields.',
  applicationName: 'FrostX',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'FrostX', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#070d16' },
    { media: '(prefers-color-scheme: light)', color: '#f3f6fb' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

/**
 * The document shell. It sits at the root so both `/` and `/app` render the same
 * app: the packaged Android build opens `index.html`, and a static export has no
 * server redirect to send it anywhere else.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body style={{ margin: 0, background: '#070d16' }}>{children}</body>
    </html>
  );
}
