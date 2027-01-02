import { lazy } from 'react';

export const MoneyLedgerPage = lazy(() =>
  import('@/modules/money/pages/Ledger').then((m) => ({ default: m.MoneyLedgerPage })),
);
export const MoneySummaryPage = lazy(() =>
  import('@/modules/money/pages/Summary').then((m) => ({ default: m.MoneySummaryPage })),
);
export const MoneyReportsPage = lazy(() =>
  import('@/modules/money/pages/Reports').then((m) => ({ default: m.MoneyReportsPage })),
);
export const MoneyAccountsPage = lazy(() =>
  import('@/modules/money/pages/Accounts').then((m) => ({ default: m.MoneyAccountsPage })),
);
export const MoneyCategoriesPage = lazy(() =>
  import('@/modules/money/pages/Categories').then((m) => ({ default: m.MoneyCategoriesPage })),
);
export const MoneyCurrenciesPage = lazy(() =>
  import('@/modules/money/pages/Currencies').then((m) => ({ default: m.MoneyCurrenciesPage })),
);
export const MoneyAdvisorPage = lazy(() =>
  import('@/modules/money/pages/Advisor').then((m) => ({ default: m.MoneyAdvisorPage })),
);
