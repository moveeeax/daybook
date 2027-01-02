import type { ComponentType } from 'react';

import {
  MoneyLedgerPage,
  MoneySummaryPage,
  MoneyReportsPage,
  MoneyAccountsPage,
  MoneyCategoriesPage,
  MoneyCurrenciesPage,
  MoneyAdvisorPage,
} from '@/modules/money/pages/lazy';
import type { FrontModule, RouteEntry } from '@/platform/lib/module';
import '@/modules/money/kit/money.css';

/** Mirrors Money::kUsePermission (src/modules/money/Permission.hpp). */
const USE_MONEY = 0x20;

/** A Money page: the `.money` wrapper scopes money.css, dialogs included. */
function page(path: string, Page: ComponentType): RouteEntry {
  return {
    path,
    element: (
      <div className="money">
        <Page />
      </div>
    ),
    guard: 'confirmed',
    requirePermission: USE_MONEY,
  };
}

export const money: FrontModule = {
  name: 'money',
  permissions: [{ bit: USE_MONEY, label: 'Money', hint: 'Own accounts and ledger' }],
  routes: [
    { ...page('/money', MoneyLedgerPage), navLabel: 'Money' },
    page('/money/summary', MoneySummaryPage),
    page('/money/reports', MoneyReportsPage),
    page('/money/accounts', MoneyAccountsPage),
    page('/money/categories', MoneyCategoriesPage),
    page('/money/currencies', MoneyCurrenciesPage),
    page('/money/advisor', MoneyAdvisorPage),
  ],
};
