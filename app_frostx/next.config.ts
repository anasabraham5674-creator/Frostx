import type { NextConfig } from 'next';

/**
 * Two builds from one source:
 *
 * - `next build` / `next dev`: the server build, with the security headers.
 * - `BUILD_TARGET=capacitor next build`: a fully static export in `out/`, which
 *   the Android package bundles. A static export has no header pipeline, so the
 *   headers are only attached by the server build.
 *
 * The site keeps no server state, so there is no session to steal; what is at
 * risk is framing (a device page button can command mains equipment) and any
 * third-party script that might be injected into it later. `script-src` still
 * allows inline scripts because the no-flash theme script is inline, and
 * `unsafe-eval` because React Refresh needs it in development. `connect-src`
 * stays open to ws/http hosts: the operator types the node's own address.
 */
const isStaticExport = process.env.BUILD_TARGET === 'capacitor';

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "worker-src 'self' blob:",
  "connect-src 'self' http: https: ws: wss:",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Web Serial must stay usable on this origin, so serial=(self), not serial=().
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), serial=(self)' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(isStaticExport
    ? {
        output: 'export' as const,
        // The Android asset server resolves directory indexes, not rewritten
        // paths, so each route is emitted as its own folder.
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        async headers() {
          return [{ source: '/:path*', headers: securityHeaders }];
        },
      }),
  turbopack: {
    root: __dirname,
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

export default nextConfig;
