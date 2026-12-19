import type { ReactNode } from 'react';
import { RequireRole } from '@/components/account-access';

export default function OrdersLayout({ children }: { children: ReactNode }) {
  return <RequireRole role="customer">{children}</RequireRole>;
}
