import type { Metadata, Viewport } from 'next';
import '@/styles/globals.scss';
import { AuthProvider } from '@/contexts/AuthContext';

export const metadata: Metadata = {
  title: 'Kuarasy Dominion — Claim the Void',
  description:
    'A turn-based space-ship RPG. Command your crew, upgrade your ship, and conquer the Kuarasy Dominion.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#05070a',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
