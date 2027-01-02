import { lazy } from 'react';

export const GithubPage = lazy(() =>
  import('@/modules/github/pages/GithubPage').then((m) => ({ default: m.GithubPage })),
);
