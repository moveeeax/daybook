import type { FrontModule } from '@/platform/lib/module';

import { GithubAccount } from '@/modules/github/components/GithubAccount';
import { USE_GITHUB } from '@/modules/github/lib/github';
import { GithubPage } from '@/modules/github/pages/lazy';

export const github: FrontModule = {
  name: 'github',
  permissions: [{ bit: USE_GITHUB, label: 'GitHub', hint: 'Own repositories and their sync' }],
  routes: [
    {
      path: '/github',
      element: <GithubPage />,
      guard: 'confirmed',
      requirePermission: USE_GITHUB,
      navLabel: 'GitHub',
    },
  ],
  connectedService: { requirePermission: USE_GITHUB, Row: GithubAccount },
};
