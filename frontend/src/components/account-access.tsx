'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { api, toApiError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';
import { useToast } from '@/lib/toast';
import type { User } from '@/lib/types';
import { EmptyState, Loading } from './ui';

/** Shows its children only to the given role. The API enforces the same rule. */
export function RequireRole({ role, children }: { role: User['role']; children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (user === null) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [user, router, pathname]);

  if (!user) return <Loading />;
  if (user.role !== role) {
    return (
      <EmptyState title={role === 'owner' ? 'This area is for restaurant owners' : 'This page needs a customer account'}>
        <p className="mb-4">You are signed in as {user.email}.</p>
        <SignOutButton />
      </EmptyState>
    );
  }
  return children;
}

export function SignOutButton() {
  const { setUser } = useSession();
  const { clear } = useCart();
  const toast = useToast();
  return (
    <button
      className="btn"
      onClick={async () => {
        try {
          await api('/auth/logout', 'POST');
          clear();
          setUser(null);
        } catch (error) {
          toast(toApiError(error).message);
        }
      }}
    >
      Sign out
    </button>
  );
}
