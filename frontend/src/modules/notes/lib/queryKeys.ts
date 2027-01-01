export const noteKeys = {
  all: () => ['notes'] as const,
  list: (filter: string) => ['notes', 'list', filter] as const,
  one: (id: string) => ['notes', 'one', id] as const,
};
