import { lazy } from 'react';

export const NotesPage = lazy(() =>
  import('@/modules/notes/pages/NotesPage').then((m) => ({ default: m.NotesPage })),
);
