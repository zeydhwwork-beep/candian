import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

import TabBar from '@/components/TabBar';
import './globals.css';

export const metadata: Metadata = {
  title: 'My Canadian Stock — Intake',
  description: 'Scan, resolve and shelve liquidation stock.',
  applicationName: 'My Canadian Stock',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MCS',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#08090B',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="app">{children}</div>
        <TabBar />
      </body>
    </html>
  );
}
