/** The section's cache keys: a write invalidates by prefix. */
export const qk = {
  travel: {
    all: () => ['travel'] as const,
    settings: () => ['travel', 'settings'] as const,
    crossings: () => ['travel', 'crossings'] as const,
    rules: () => ['travel', 'rules'] as const,
    counters: (date: string) => ['travel', 'counters', date] as const,
    trips: () => ['travel', 'trips'] as const,
    trip: (id: string) => ['travel', 'trip', id] as const,
    documents: () => ['travel', 'documents'] as const,
  },
} as const;
