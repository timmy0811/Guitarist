import { EmptyState, PageHeader } from '@/ui';

export function NotesPage() {
  return (
    <>
      <PageHeader title="Notes" />
      <EmptyState message="Nothing here yet." />
    </>
  );
}
