import { useActions, useStore } from '@/store';
import { Button, EmptyState, PageHeader } from '@/ui';

// Temporary (P3.4): a dev button to prove persistence; replaced by the real Songs page in Phase 16.
export function SongsPage() {
  const songs = useStore((s) => s.doc.songs);
  const { addSong } = useActions();
  return (
    <>
      <PageHeader title="Songs" />
      {songs.length === 0 ? (
        <EmptyState message="No songs yet." />
      ) : (
        <ul>
          {songs.map((s) => (
            <li key={s.id}>{s.title}</li>
          ))}
        </ul>
      )}
      <Button
        onClick={() =>
          addSong({
            title: `Test song ${songs.length + 1}`,
            url: 'https://example.com',
            chordIds: [],
          })
        }
      >
        Add test song
      </Button>
    </>
  );
}
