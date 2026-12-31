import type { MetadataRoute } from 'next';

/** For "Add to home screen". */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'RozBill',
    short_name: 'RozBill',
    description: 'Billing, stock and the udhaar book for small shops.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0e61db',
    theme_color: '#0e61db',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icon-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
