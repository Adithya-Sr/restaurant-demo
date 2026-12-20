'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type FormEvent } from 'react';
import { api, useSubmit } from '@/lib/api';
import { destination, useSession } from '@/lib/session';
import type { User } from '@/lib/types';
import { FormError, Loading, TextField } from './ui';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { user, setUser } = useSession();
  const router = useRouter();
  const next = useSearchParams().get('next');
  const { busy, error, run } = useSubmit();
  const registering = mode === 'register';

  useEffect(() => {
    if (user) router.replace(destination(user, next));
  }, [user, next, router]);

  if (user) return <Loading label="Signing you in" />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      const result = await api<{ user: User }>(`/auth/${mode}`, 'POST', body);
      setUser(result.user);
    });
  }

  const other = `${registering ? '/login' : '/register'}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  return (
    <div className="mx-auto max-w-md py-6">
      <h1 className="text-3xl">{registering ? 'Create your account' : 'Sign in'}</h1>
      <p className="mt-2 text-muted">
        {registering ? 'Already have an account?' : 'New to Tiffin?'}{' '}
        <Link href={other} className="link text-ink">
          {registering ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
        {registering && <TextField label="Name" name="name" autoComplete="name" error={error?.fields.name} />}
        <TextField label="Email" name="email" type="email" autoComplete="email" error={error?.fields.email} />
        {registering && <TextField label="Mobile number" name="phone" type="tel" autoComplete="tel-national" hint="10 digits" error={error?.fields.phone} />}
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete={registering ? 'new-password' : 'current-password'}
          hint={registering ? 'At least 8 characters' : undefined}
          error={error?.fields.password}
        />
        <FormError error={error} />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {registering ? 'Create account' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
