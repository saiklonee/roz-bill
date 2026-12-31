import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Mona_Sans, Yatra_One } from 'next/font/google';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Toast } from '../components/toast';
import { readTheme } from '../lib/read-theme';
import { WordsProvider } from '../lib/words';
import { languageCookie, toLanguage } from '../lib/words/language';
import './globals.css';

// Next.js downloads the fonts when it builds, and serves them from our own address.
const monaSans = Mona_Sans({
  // The sign ₹ is in latin-ext.
  subsets: ['latin', 'latin-ext'],
  axes: ['wdth'],
  variable: '--font-mona-sans',
});
const anek = Anek_Devanagari({
  subsets: ['devanagari'],
  axes: ['wdth'],
  variable: '--font-anek',
  preload: false,
});
const yatra = Yatra_One({
  weight: '400',
  subsets: ['latin', 'devanagari'],
  variable: '--font-yatra',
  preload: false,
});

export const metadata: Metadata = {
  // For the picture of a shared link, which needs a full address.
  metadataBase: new URL(process.env.BETTER_AUTH_URL || 'http://localhost:3000'),
  title: 'RozBill: bills, stock and udhaar for small shops',
  description:
    'Make bills without internet, keep the udhaar book, and count the cash at night. Try a full demo shop without a login.',
  openGraph: { siteName: 'RozBill', type: 'website' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  // The page also fills the part next to the camera and the home bar.
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#e9ebea' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1111' },
  ],
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const language = toLanguage((await cookies()).get(languageCookie)?.value);
  return (
    <html
      lang={language}
      className={`${monaSans.variable} ${anek.variable} ${yatra.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: readTheme }} />
      </head>
      <body>
        <WordsProvider language={language}>{children}</WordsProvider>
        <Toast />
      </body>
    </html>
  );
}
