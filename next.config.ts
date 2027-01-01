import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

/**
 * What a page may load: only our own files. "unsafe-inline" is there because Next.js and the
 * theme put small scripts into the page itself. The stricter way needs a new code in every page,
 * and the pages that the phone keeps for offline would not fit to it.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // "wasm": the barcode reader for iPhones. Next.js needs "eval" while developing.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody can put the app into a frame on their own page.
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
  // These two stop "next dev" from writing AGENTS.md into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // Which version a phone runs, for "Something wrong?". Vercel knows the commit.
  env: {
    NEXT_PUBLIC_VERSION:
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
  },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        {
          key: 'Permissions-Policy',
          value: 'camera=(self), microphone=(), geolocation=()',
        },
      ],
    },
    {
      // The browser keeps the shop picture for 30 days. A new picture needs a new file name.
      source: '/:picture(shop-phone.avif|shop-wide.avif)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
    },
  ],
  // The demo shop had this address before every visitor got one of their own.
  redirects: async () => [
    { source: '/shop/demo/:path*', destination: '/demo', permanent: false },
  ],
};

export default nextConfig;
