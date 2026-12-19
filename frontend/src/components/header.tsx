'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';

export function Header() {
  const { user } = useSession();
  const { count } = useCart();
  const pathname = usePathname();
  const item = (href: string, label: string) => (
    <Link
      href={href}
      aria-current={pathname === href ? 'page' : undefined}
      className="rounded-lg px-2.5 py-2.5 text-sm font-semibold hover:bg-mist aria-[current=page]:underline aria-[current=page]:underline-offset-8 sm:px-3"
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href={user?.role === 'owner' ? '/owner' : '/'} className="text-xl font-extrabold tracking-tight">
          <span className="rounded-md bg-marigold px-2 py-1">Tiffin</span>
        </Link>
        <nav aria-label="Main" className="flex items-center sm:gap-1">
          {user === null && item('/login', 'Sign in')}
          {user?.role === 'owner' && item('/owner', 'My restaurant')}
          {user?.role === 'customer' && (
            <>
              {item('/orders', 'Orders')}
              {item('/account', 'Account')}
            </>
          )}
          {user !== undefined && user?.role !== 'owner' && (
            <Link href="/checkout" className="btn btn-primary ml-1" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
              Cart
              {count > 0 && <span className="min-w-5 rounded-full bg-marigold px-1.5 text-center text-xs leading-5 text-ink">{count}</span>}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
