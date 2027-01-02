import { lazy } from 'react';

const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(async () => ({ default: (await load())[name] }));

export const TravelTripsPage = page(() => import('./Trips'), 'TravelTripsPage');
export const TravelDaysPage = page(() => import('./Days'), 'TravelDaysPage');
export const TravelRulesPage = page(() => import('./Rules'), 'TravelRulesPage');
export const TravelDocumentsPage = page(() => import('./Documents'), 'TravelDocumentsPage');
export const TravelTripPage = page(() => import('./Trip'), 'TravelTripPage');
