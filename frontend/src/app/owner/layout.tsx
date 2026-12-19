'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { RequireRole, SignOutButton } from '@/components/account-access';

const LINKS = [
  ['/owner', 'Dashboard'],
  ['/owner/orders', 'Orders'],
  ['/owner/menu', 'Menu'],
];

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <RequireRole role="owner">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <nav aria-label="Restaurant" className="flex gap-1">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? 'page' : undefined}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-mist aria-[current=page]:bg-marigold"
            >
              {label}
            </Link>
          ))}
        </nav>
        <SignOutButton />
      </div>
      {children}
    </RequireRole>
  );
}
