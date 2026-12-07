import { lazy, Suspense } from 'react';
import { createHashRouter, Navigate, type RouteObject } from 'react-router';
import { ChordDetailPage } from '@/features/chords/ChordDetailPage';
import { MyChordsPage } from '@/features/chords/MyChordsPage';
import { EditorPage } from '@/features/editor/EditorPage';
import { HomePage } from '@/features/home/HomePage';
import { LibraryPage } from '@/features/library/LibraryPage';
import { NotesPage } from '@/features/notes/NotesPage';
import { PracticePage } from '@/features/practice/PracticePage';
import { SessionPage } from '@/features/practice/SessionPage';
import { SetEditorPage } from '@/features/practice/SetEditorPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { SongsPage } from '@/features/songs/SongsPage';
import { OneMinutePage } from '@/features/stats/OneMinutePage';
import { PracticeLogPage } from '@/features/stats/PracticeLogPage';
import { RootLayout } from './RootLayout';

const DevGallery = import.meta.env.DEV ? lazy(() => import('@/dev/DevGalleryPage')) : null;

const devRoutes: RouteObject[] = DevGallery
  ? [
      {
        path: '/dev/ui',
        element: (
          <Suspense fallback={null}>
            <DevGallery />
          </Suspense>
        ),
      },
    ]
  : [];

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: '/chords', element: <MyChordsPage /> },
      { path: '/chords/:chordId', element: <ChordDetailPage /> },
      { path: '/library', element: <LibraryPage /> },
      { path: '/editor/new', element: <EditorPage /> },
      { path: '/editor/:chordId', element: <EditorPage /> },
      { path: '/practice', element: <PracticePage /> },
      { path: '/practice/sets/:setId', element: <SetEditorPage /> },
      { path: '/practice/session', element: <SessionPage /> },
      { path: '/practice/one-minute', element: <OneMinutePage /> },
      { path: '/practice/log', element: <PracticeLogPage /> },
      { path: '/notes', element: <NotesPage /> },
      { path: '/songs', element: <SongsPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
  ...devRoutes,
];

export function createAppRouter() {
  return createHashRouter(routes);
}
