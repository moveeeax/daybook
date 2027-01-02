import type { FrontModule } from '@/platform/lib/module';

import { NoteEditorPage, NotesPage } from '@/modules/notes/pages/lazy';

export const notes: FrontModule = {
  name: 'notes',
  routes: [
    { path: '/notes', element: <NotesPage />, guard: 'confirmed', navLabel: 'Notes' },
    { path: '/notes/:id', element: <NoteEditorPage />, guard: 'confirmed' },
  ],
};
