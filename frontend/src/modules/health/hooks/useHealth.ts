import { useQuery } from '@tanstack/react-query';

import { useApiMutation } from '@/platform/hooks/useApiMutation';
import { api } from '@/platform/lib/api/client';
import type { components } from '@/platform/lib/api/schema.gen';
import { shiftDays, type DateRange } from '@/modules/health/lib/series';
import type { Rows } from '@/modules/health/lib/types';

const BASE = '/api/v1/health';
const measurementsKey = ['health', 'measurements'] as const;

export type Coverage = Record<
  string,
  { first_date?: string | null; last_date?: string | null; records: number }
>;

export const dataUrl = (type: keyof Rows, range: DateRange, format?: 'csv'): string =>
  `${BASE}/data/${type}?from=${range.from}&to=${range.to}${format ? `&format=${format}` : ''}`;

/**
 * Rows of one type. The server filters by UTC day, so a day more is asked on
 * each side; the page groups by local day and drops what falls outside.
 */
export function useRows<K extends keyof Rows>(type: K, range: DateRange) {
  const wide =
    type === 'daily_activity'
      ? range
      : { from: shiftDays(range.from, -1), to: shiftDays(range.to, 1) };
  // The API takes at most 367 days; a full year keeps its own edges.
  const asked = shiftDays(wide.from, 366) < wide.to ? range : wide;
  return useQuery({
    queryKey: ['health', 'data', type, range.from, range.to],
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: Rows[K][] }>(dataUrl(type, asked), { signal })).data,
  });
}

export function useCoverage() {
  return useQuery({
    queryKey: ['health', 'coverage'],
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: Coverage }>(`${BASE}/coverage`, { signal })).data,
  });
}

type S = components['schemas'];

export function useMeasurements() {
  return useQuery({
    queryKey: measurementsKey,
    queryFn: async ({ signal }) =>
      (
        await api.getJson<{ data: S['TapeMeasurement'][] }>(`${BASE}/measurements`, {
          query: { limit: 200 },
          signal,
        })
      ).data,
  });
}

/** POST when `id` is null, else PATCH that measurement. */
export function useSaveMeasurement(id: string | null, onSuccess: () => void) {
  return useApiMutation(
    (body: S['TapeMeasurementInput']) =>
      id === null
        ? api.postJson(`${BASE}/measurements`, { body })
        : api.patchJson(`${BASE}/measurements/${id}`, { body }),
    { invalidate: [measurementsKey], onSuccess },
  );
}

export function useDeleteMeasurement() {
  return useApiMutation((id: string) => api.deleteJson(`${BASE}/measurements/${id}`), {
    invalidate: [measurementsKey],
  });
}
