
import type {Metadata} from 'next';
import { Toaster } from "@/components/ui/toaster"
import './globals.css';
import { FirebaseClientProvider } from '@/firebase/client-provider';

/**
 * @fileoverview This is the root layout for the entire Chiari Connects application.
 *
 * It wraps all pages with essential providers and global styles, ensuring a consistent
 * structure and appearance across the site.
 *
 * Key Responsibilities:
 * - Sets up the main HTML structure (<html>, <head>, <body>).
 * - Imports global CSS for Tailwind CSS and custom application styles.
 * - Loads the 'Inter' and 'Source Code Pro' fonts from Google Fonts for consistent typography.
 * - Wraps the entire application with `FirebaseClientProvider` to ensure Firebase is correctly
 *   initialized only once on the client side, preventing memory leaks and redundant initializations.
 * - Includes the global `Toaster` component, which is responsible for displaying all toast
 *   notifications (e.g., success messages, errors) throughout the application.
 */

// SEO metadata for the application, with a template for page-specific titles.
export const metadata: Metadata = {
  title: {
    default: 'Chiari Connects | #1 Chiari Malformation Forum & Symptom Tracker',
    template: '%s | Chiari Connects',
  },
  description: 'Join Chiari Connects, the leading online community and forum for individuals with Chiari malformation. Track your symptoms, share experiences, discuss surgery and recovery, and find support from others who understand. The #1 resource for Chiari symptom tracking and discussion.',
  keywords: ['Chiari malformation', 'Chiari forum', 'symptom tracker', 'decompression surgery', 'syringomyelia', 'headaches', 'chronic illness support', 'patient community'],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="">
      <head>
        <link rel="icon" href="/ChiariConnectsLogo-blk.png" sizes="any" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased flex flex-col min-h-screen">
        {/* FirebaseClientProvider ensures Firebase is initialized only once on the client */}
        <FirebaseClientProvider>
          <div className="flex-1">{children}</div>
        </FirebaseClientProvider>
        {/* Toaster component handles all toast notifications globally */}
        <Toaster />
      </body>
    </html>
  );
}
