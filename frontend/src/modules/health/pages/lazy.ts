import { lazy } from 'react';

export const HealthPage = lazy(() =>
  import('@/modules/health/pages/HealthPage').then((m) => ({ default: m.HealthPage })),
);
