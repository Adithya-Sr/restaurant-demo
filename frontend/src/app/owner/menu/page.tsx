'use client';

import { useState, type FormEvent } from 'react';
import { Dialog, EmptyState, ErrorState, FormError, Loading, Photo, TextField, VegMark } from '@/components/ui';
import { api, toApiError, useApi, useSubmit } from '@/lib/api';
import { money } from '@/lib/format';
import { useToast } from '@/lib/toast';
import type { MenuItem } from '@/lib/types';

export default function OwnerMenuPage() {
  const { data, error, reload } = useApi<{ items: MenuItem[] }>('/owner/menu');
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const toast = useToast();
  const categories = [...new Set(data?.items.map((item) => item.category))];

  async function setAvailable(item: MenuItem, isAvailable: boolean) {
    try {
      await api(`/owner/menu/${item.id}`, 'PATCH', { isAvailable });
    } catch (caught) {
      toast(toApiError(caught).message);
    }
    await reload();
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl">Menu</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          Add dish
        </button>
      </div>
      {!data && (error ? <ErrorState error={error} onRetry={reload} /> : <Loading />)}
      {data?.items.length === 0 && (
        <div className="mt-6">
          <EmptyState title="Your menu is empty">Add a dish so customers can order.</EmptyState>
        </div>
      )}
      {categories.map((category) => (
        <section key={category} className="mt-8">
          <h2 className="text-xl">{category}</h2>
          <ul className="divide-y divide-line">
            {data?.items
              .filter((item) => item.category === category)
              .map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-4 py-4">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-mist">
                    <Photo src={item.imageUrl} alt="" sizes="56px" />
                  </div>
                  <div className="min-w-40 flex-1">
                    <h3 className="flex items-center gap-2">
                      <VegMark isVeg={item.isVeg} />
                      {item.name}
                    </h3>
                    <p className="text-sm text-muted tabular-nums">{money(item.price)}</p>
                  </div>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-5 accent-leaf"
                      aria-label={`${item.name} is available`}
                      checked={item.isAvailable}
                      onChange={(event) => setAvailable(item, event.target.checked)}
                    />
                    Available
                  </label>
                  <div className="flex gap-2">
                    <button className="btn" aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                      Edit
                    </button>
                    <button className="btn btn-danger" aria-label={`Delete ${item.name}`} onClick={() => setDeleting(item)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}

      {editing && (
        <Dialog title={editing === 'new' ? 'Add a dish' : `Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <DishForm
            item={editing === 'new' ? undefined : editing}
            categories={categories}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              void reload();
            }}
          />
        </Dialog>
      )}
      {deleting && (
        <DeleteDishDialog
          key={deleting.id}
          item={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={async () => {
            setDeleting(null);
            await reload();
          }}
        />
      )}
    </>
  );
}

/** Owns its submission state, so an earlier failure never shows in a new dialog. */
function DeleteDishDialog({ item, onClose, onDeleted }: { item: MenuItem; onClose: () => void; onDeleted: () => Promise<void> }) {
  const removal = useSubmit();
  return (
    <Dialog title={`Delete ${item.name}?`} onClose={onClose}>
      <p className="mb-4 text-muted">It leaves your menu for good. To hide it for a while, mark it unavailable instead.</p>
      <FormError error={removal.error} />
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>
          Keep dish
        </button>
        <button
          className="btn btn-danger"
          disabled={removal.busy}
          onClick={() =>
            removal.run(async () => {
              await api(`/owner/menu/${item.id}`, 'DELETE');
              await onDeleted();
            })
          }
        >
          Delete dish
        </button>
      </div>
    </Dialog>
  );
}

function DishForm({ item, categories, onSaved, onCancel }: { item?: MenuItem; categories: string[]; onSaved: () => void; onCancel: () => void }) {
  const { busy, error, run } = useSubmit();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const price = String(form.get('price')).trim();
    const body = {
      name: form.get('name'),
      category: form.get('category'),
      description: form.get('description'),
      imageUrl: form.get('imageUrl'),
      price: price ? Math.round(Number(price) * 100) : null,
      isVeg: form.get('isVeg') === 'true',
    };
    void run(async () => {
      await api(item ? `/owner/menu/${item.id}` : '/owner/menu', item ? 'PATCH' : 'POST', body);
      onSaved();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField label="Name" name="name" maxLength={80} defaultValue={item?.name} error={error?.fields.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Section" name="category" list="menu-sections" maxLength={50} defaultValue={item?.category} error={error?.fields.category} />
        <datalist id="menu-sections">
          {categories.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <TextField label="Price (₹)" name="price" type="number" min={1} step="0.01" defaultValue={item ? item.price / 100 : undefined} error={error?.fields.price} />
      </div>
      <TextField label="Description" name="description" maxLength={300} defaultValue={item?.description} error={error?.fields.description} />
      <TextField label="Photo link (optional)" name="imageUrl" type="url" hint="From images.unsplash.com" defaultValue={item?.imageUrl} error={error?.fields.imageUrl} />
      <fieldset className="flex gap-6">
        <legend className="mb-1 text-sm font-semibold">Food type</legend>
        {[
          ['true', 'Vegetarian'],
          ['false', 'Non-vegetarian'],
        ].map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="isVeg" value={value} className="size-4 accent-ink" defaultChecked={String(item?.isVeg ?? true) === value} />
            {label}
          </label>
        ))}
      </fieldset>
      <FormError error={error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn btn-primary" disabled={busy}>
          Save dish
        </button>
      </div>
    </form>
  );
}
