'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, SESSION_EXPIRED, toApiError } from './api';
import type { User } from './types';

interface Session {
  /** undefined while loading, null when signed out */
  user: User | null | undefined;
  setUser: (user: User | null) => void;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession needs SessionProvider');
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    const expire = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, expire);
    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    // Only a 401 means signed out; outages and server errors leave the user loading and retry.
    const load = () =>
      api<{ user: User }>('/auth/me').then(
        (data) => active && setUser(data.user),
        (error) => {
          if (!active) return;
          if (toApiError(error).status === 401) expire();
          else retryTimer = setTimeout(load, 3000);
        },
      );
    void load();
    return () => {
      active = false;
      clearTimeout(retryTimer);
      window.removeEventListener(SESSION_EXPIRED, expire);
    };
  }, []);

  return <SessionContext value={{ user, setUser }}>{children}</SessionContext>;
}

/** Where to go after signing in. Only same-site paths are followed. */
export function destination(user: User, next: string | null): string {
  const home = user.role === 'owner' ? '/owner' : '/';
  if (!next) return home;
  try {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return home;
    const ownerPage = url.pathname === '/owner' || url.pathname.startsWith('/owner/');
    return ownerPage === (user.role === 'owner') ? url.pathname + url.search : home;
  } catch {
    return home;
  }
}
