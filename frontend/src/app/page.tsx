import { Suspense } from 'react';
import { Discover } from '@/components/discover';
import { Loading } from '@/components/ui';

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Discover />
    </Suspense>
  );
}
