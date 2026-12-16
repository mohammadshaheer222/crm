import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ProgressBar } from '@/components/shared/ProgressBar';
import './globals.css';

export const metadata: Metadata = {
  title: 'CRM Flow',
  description: 'Studio & Client Management CRM',
  manifest: '/manifest.json',
  verification: {
    google: '8jB-0bOOoL1ETYe7pnRk8s_ojZTnC1mdL2JXjKaf158',
  },
  openGraph: {
    title: 'CRM Flow',
    description: 'Studio & Client Management CRM',
    images: [{ url: '/api/seo-image', width: 512, height: 512, alt: 'CRM Flow' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CRM Flow',
    description: 'Studio & Client Management CRM',
    images: ['/api/seo-image'],
  },
  icons: {
    icon: [
      { url: '/api/seo-image' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon.png', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    shortcut: '/api/seo-image',
    apple: '/api/seo-image',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  interactiveWidget: 'resizes-content',
  themeColor: '#ffffff',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full scroll-smooth" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/api/seo-image" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="icon" href="/icon.png" type="image/png" sizes="192x192" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="apple-touch-icon" href="/api/seo-image" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@200..800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#fafbfc] dark:bg-[#0c0d0e] text-[#141414] dark:text-[#f3f4f6] font-sans antialiased selection:bg-red-500/15 selection:text-red-700 transition-colors duration-150">
        <ThemeProvider>
          <Suspense fallback={null}>
            <ProgressBar />
          </Suspense>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
