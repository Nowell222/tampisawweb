import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Tampisaw Natural Spring Resort — Sanctuary of Living Spring Water',
  description:
    'A tranquil natural-water spring resort offering curated springfront cottages, seamless walk-in pre-registration, and transparent session reservations.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Niramit:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas text-teal-deep antialiased">
        {children}
      </body>
    </html>
  );
}
