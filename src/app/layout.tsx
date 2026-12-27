import type { Metadata, Viewport } from 'next';
import { GeistSans as geistSans } from 'geist/font/sans';
import { GeistMono as geistMono } from 'geist/font/mono';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';
import { PwaRegistrar } from '@/components/common/PwaRegistrar';
import { ThemeInitializer } from '@/components/common/ThemeInitializer';

export const metadata: Metadata = {
  title: {
    default: 'Folix',
    template: 'Folix | %s',
  },
  description:
    'Desktop-class document studio with Word processor (.docx), PowerPoint presentation creator (.pptx), Excel spreadsheet engine (.xlsx), and complete PDF editor. 100% free, private, and client-side.',
  keywords: [
    'Folix',
    'Office Suite',
    'Word Processor',
    'PowerPoint Slides',
    'Excel Spreadsheet',
    'PDF Editor',
    'DOCX to PDF',
    'XLSX to PDF',
    'PPTX to PDF',
    'Client-Side OCR',
    'Privacy-First Office',
  ],
  authors: [{ name: 'Folix Team' }],
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { url: '/icon.png', type: 'image/png', sizes: '512x512' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
      { url: '/apple-touch-icon-precomposed.png', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      {
        rel: 'mask-icon',
        url: '/safari-pinned-tab.svg',
        color: '#2a2a2a',
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Folix',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#2a2a2a',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        {/* Synchronous and independent of hydration, including offline reloads. */}
        <script dangerouslySetInnerHTML={{ __html: `
          (function () {
            var theme;
            try { theme = localStorage.getItem('folix_theme'); } catch {}
            var dark = theme === 'dark' || (!theme && matchMedia('(prefers-color-scheme: dark)').matches);
            document.documentElement.classList.toggle('dark', dark);
          })();
        ` }} />
      </head>
      <body className="min-h-full bg-background text-foreground">
        <ThemeInitializer />
        <PwaRegistrar />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
