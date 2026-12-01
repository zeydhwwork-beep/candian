import type { MetadataRoute } from 'next';

/**
 * Makes the app installable — "Add to Home Screen" on a phone gives a
 * full-screen, no-address-bar window, which is what a warehouse tool should be.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'My Canadian Stock',
    short_name: 'MCS',
    description: 'Scan, resolve and shelve liquidation stock.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0A0A0B',
    theme_color: '#0A0A0B',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
