/** The section's cache keys: a write invalidates by prefix. */
export const qk = {
  money: {
    all: () => ['money'] as const,
    summary: (currency: string, days: number) => ['money', 'summary', currency, days] as const,
    currencies: (archived = false) => ['money', 'currencies', archived] as const,
    accounts: (archived = false) => ['money', 'accounts', archived] as const,
    categories: (archived = false) => ['money', 'categories', archived] as const,
    inbox: () => ['money', 'inbox'] as const,
    balances: () => ['money', 'balances'] as const,
    /** One ledger row, for a link that opens it. */
    transaction: (id: string) => ['money', 'transaction', id] as const,
    transactions: (filter: Record<string, unknown>) =>
      ['money', 'transactions', JSON.stringify(filter)] as const,
    transfers: (from?: string, to?: string, account?: string) =>
      ['money', 'transfers', from ?? '', to ?? '', account ?? ''] as const,
    merchants: (q: string) => ['money', 'merchants', q] as const,
    /** Every remembered merchant, for the categories page. */
    merchantMemory: () => ['money', 'merchant-memory'] as const,
    /** Posted rows of one account within a day of a date: the manual form's duplicate notice. */
    nearby: (account: string, date: string) => ['money', 'nearby', account, date] as const,
    report: (kind: string, date: string, asIf: string) =>
      ['money', 'report', kind, date, asIf] as const,
    settings: () => ['money', 'settings'] as const,
    advisorReports: () => ['money', 'advisor', 'reports'] as const,
    /** Keyed by status too: a review that turns done is read again. */
    advisorReport: (id: string, status: string) =>
      ['money', 'advisor', 'report', id, status] as const,
  },
} as const;
