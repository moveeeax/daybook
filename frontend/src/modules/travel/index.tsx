import type { ComponentType } from 'react';

import {
  TravelTripsPage,
  TravelDaysPage,
  TravelRulesPage,
  TravelDocumentsPage,
  TravelTripPage,
} from '@/modules/travel/pages/lazy';
import type { FrontModule, RouteEntry } from '@/platform/lib/module';
import '@/platform/components/kit/kit.css';
import '@/modules/travel/pages/trips.css';

/** Mirrors Travel::kUsePermission (src/modules/travel/Permission.hpp). */
const USE_TRAVEL = 0x40;

/** A Travel page: `.kit` scopes the shared classes, `.travel` the phone rules. */
function page(path: string, Page: ComponentType): RouteEntry {
  return {
    path,
    element: (
      <div className="kit travel">
        <Page />
      </div>
    ),
    guard: 'confirmed',
    requirePermission: USE_TRAVEL,
  };
}

export const travel: FrontModule = {
  name: 'travel',
  permissions: [{ bit: USE_TRAVEL, label: 'Travel', hint: 'Own trips and documents' }],
  routes: [
    { ...page('/travel', TravelTripsPage), navLabel: 'Travel' },
    page('/travel/days', TravelDaysPage),
    page('/travel/rules', TravelRulesPage),
    page('/travel/documents', TravelDocumentsPage),
    page('/travel/trips/:id', TravelTripPage),
  ],
};
