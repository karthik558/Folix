import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Open PDF | Desktop PDF Productivity',
  description:
    'Full desktop-class PDF editor, organizer, compressor, signer, and converter. 100% free, open-source, and client-side private without paid API gates.',
  keywords: [
    'Open PDF',
    'PDF Editor',
    'Merge PDF',
    'Split PDF',
    'Compress PDF',
    'Digital Signatures',
    'True Redaction',
    'AcroForms',
    'Client-Side OCR',
    'Privacy-First PDF',
  ],
  authors: [{ name: 'Open PDF Team' }],
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Open PDF',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#F7F5F0',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-background text-foreground">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
