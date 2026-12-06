import { EmptyState, PageHeader } from '@/ui';

export function SongsPage() {
  return (
    <>
      <PageHeader title="Songs" />
      <EmptyState message="Nothing here yet." />
    </>
  );
}
