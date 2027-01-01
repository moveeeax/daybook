import { lazy } from 'react';

export const NotesPage = lazy(() =>
  import('@/modules/notes/pages/List').then((m) => ({ default: m.NotesPage })),
);
export const NoteEditorPage = lazy(() =>
  import('@/modules/notes/pages/Editor').then((m) => ({ default: m.NoteEditorPage })),
);
