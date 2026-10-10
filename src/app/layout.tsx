import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'OpenPDF Studio | Professional, Privacy-First PDF Productivity Platform',
  description:
    'Full desktop-class PDF editor, organizer, compressor, signer, and OCR studio. 100% free, open-source, and client-side private without paid API gates.',
  keywords: [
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
  authors: [{ name: 'OpenPDF Studio Team' }],
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'OpenPDF Studio',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#090d16',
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
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
