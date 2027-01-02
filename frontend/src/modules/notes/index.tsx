import type { FrontModule } from '@/platform/lib/module';

import { NotesPage } from '@/modules/notes/pages/lazy';

/** Mirrors Notes::kUsePermission (src/modules/notes/Permission.hpp). */
const USE_NOTES = 0x04;

export const notes: FrontModule = {
  name: 'notes',
  permissions: [{ bit: USE_NOTES, label: 'Notes', hint: 'Use the notes' }],
  routes: [
    {
      path: '/notes',
      element: <NotesPage />,
      guard: 'confirmed',
      requirePermission: USE_NOTES,
      navLabel: 'Notes',
    },
    {
      path: '/notes/:id',
      element: <NotesPage />,
      guard: 'confirmed',
      requirePermission: USE_NOTES,
    },
  ],
};
