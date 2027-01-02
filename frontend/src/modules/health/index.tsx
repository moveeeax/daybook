import type { FrontModule } from '@/platform/lib/module';

import { MiAccountCard } from '@/modules/health/components/MiAccountCard';
import { USE_HEALTH } from '@/modules/health/lib/mi';
import { HealthPage } from '@/modules/health/pages/lazy';

export const health: FrontModule = {
  name: 'health',
  permissions: [{ bit: USE_HEALTH, label: 'Health', hint: 'Band data, measurements, Mi sync' }],
  routes: [
    {
      path: '/health',
      element: <HealthPage />,
      guard: 'confirmed',
      requirePermission: USE_HEALTH,
      navLabel: 'Health',
    },
  ],
  connectedService: { requirePermission: USE_HEALTH, Row: MiAccountCard },
};
