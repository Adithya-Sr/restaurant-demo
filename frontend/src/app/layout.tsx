import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Header } from '@/components/header';
import { CartProvider } from '@/lib/cart';
import { SessionProvider } from '@/lib/session';
import { ToastProvider } from '@/lib/toast';
import './globals.css';

export const metadata: Metadata = {
  title: 'Tiffin: food delivery',
  description: 'Order from local restaurants in Bengaluru, Mumbai, Delhi and Hyderabad.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth">
      <body>
        <a href="#main" className="sr-only z-50 bg-white p-3 focus:not-sr-only focus:fixed">
          Skip to content
        </a>
        <ToastProvider>
          <SessionProvider>
            <CartProvider>
              <Header />
              <main id="main" className="mx-auto max-w-6xl px-4 pt-6 pb-28">
                {children}
              </main>
            </CartProvider>
          </SessionProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
