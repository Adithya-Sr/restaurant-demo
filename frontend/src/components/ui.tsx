'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { ApiError } from '@/lib/api';

export function Photo({ src, alt, sizes, priority }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const fallback = !src || failedSrc === src;
  return (
    <Image
      src={fallback ? '/placeholder.svg' : src}
      unoptimized={fallback}
      alt={alt}
      fill
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      className="object-cover"
      onError={() => setFailedSrc(src)}
    />
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(32rem,calc(100vw-2rem))] rounded-xl p-5 text-ink shadow-2xl backdrop:bg-ink/60 sm:p-6"
    >
      <h2 id={titleId} className="mb-3 text-xl">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

export function TextField({ label, error, hint, ...input }: { label: string; error?: string; hint?: string } & ComponentProps<'input'>) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <input id={id} className="field" aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} {...input} />
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? 'text-chilli' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function SelectField({ label, error, children, ...select }: { label: string; error?: string } & ComponentProps<'select'>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <select id={id} className="field" aria-invalid={error ? true : undefined} {...select}>
        {children}
      </select>
      {error && <p className="mt-1 text-sm text-chilli">{error}</p>}
    </div>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center justify-center gap-3 py-16 text-muted">
      <span className="size-5 rounded-full border-2 border-line border-t-ink motion-safe:animate-spin" />
      {label}…
    </p>
  );
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <div role="alert" className="panel my-6 text-center">
      <p>{error.message}</p>
      {onRetry && error.status !== 404 && (
        <button className="btn mt-4" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function FormError({ error }: { error: ApiError | null }) {
  return error ? (
    <p role="alert" className="rounded-lg bg-chilli/10 px-3 py-2 text-sm text-chilli">
      {error.message}
    </p>
  ) : null;
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl bg-mist px-4 py-12 text-center">
      <h2 className="text-lg">{title}</h2>
      <div className="mt-2 text-muted">{children}</div>
    </div>
  );
}

/** The square-and-dot mark used on Indian food packaging, with a text label. */
export function VegMark({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      role="img"
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className={`inline-grid size-4 shrink-0 place-items-center rounded-[3px] border-2 ${isVeg ? 'border-leaf' : 'border-chilli'}`}
    >
      {isVeg ? (
        <span className="size-1.5 rounded-full bg-leaf" />
      ) : (
        <span className="border-x-[4px] border-b-[6px] border-x-transparent border-b-chilli" />
      )}
    </span>
  );
}

export function Rating({ value, count }: { value: number | null; count?: number }) {
  if (value === null) return <span className="text-sm text-muted">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold">
      <span aria-hidden>★</span>
      <span className="sr-only">Rated</span>
      {value.toFixed(1)}
      {count !== undefined && <span className="font-normal text-muted">({count.toLocaleString('en-IN')})</span>}
    </span>
  );
}

export function Stepper({ name, quantity, max, onChange }: { name: string; quantity: number; max: number; onChange: (quantity: number) => void }) {
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="inline-flex h-11 items-center rounded-lg border border-ink bg-white font-semibold">
      <button className="h-full w-10 rounded-l-lg hover:bg-mist" aria-label={`Remove one ${name}`} onClick={() => onChange(quantity - 1)}>
        −
      </button>
      <span className="w-7 text-center text-sm tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        className="h-full w-10 rounded-r-lg hover:bg-mist disabled:opacity-40"
        aria-label={`Add one ${name}`}
        disabled={quantity >= max}
        onClick={() => onChange(quantity + 1)}
      >
        +
      </button>
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-center gap-4">
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span className="text-sm text-muted">
        Page {page} of {pages}
      </span>
      <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}
