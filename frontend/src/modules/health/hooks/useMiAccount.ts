import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useApiMutation } from '@/platform/hooks/useApiMutation';
import { api, apiErrorMessage } from '@/platform/lib/api/client';
import {
  isRunning,
  type MiLinkStart,
  type MiLinkStep,
  type MiStatus,
  type MiSyncRun,
} from '@/modules/health/lib/mi';

const BASE = '/api/v1/health';
const POLL_MS = 2000;
const accountKey = ['health', 'account'] as const;

export function useMiAccount(enabled: boolean) {
  return useQuery({
    queryKey: accountKey,
    enabled,
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: MiStatus }>(`${BASE}/account`, { signal })).data,
  });
}

/** One QR sign-in: start it, then ask until Xiaomi confirms or the code runs out. */
export function useMiLink() {
  const qc = useQueryClient();
  const [started, setStarted] = useState<MiLinkStart | null>(null);
  const start = useApiMutation(
    async () => (await api.postJson<{ data: MiLinkStart }>(`${BASE}/account/link`)).data,
    { onSuccess: setStarted },
  );
  const step = useQuery<MiLinkStep>({
    queryKey: ['health', 'link', started?.link_id],
    enabled: started !== null,
    gcTime: 0,
    retry: false,
    refetchInterval: (query) =>
      query.state.error || (query.state.data && query.state.data.state !== 'pending')
        ? false
        : POLL_MS,
    queryFn: async ({ signal }) =>
      (
        await api.getJson<{ data: MiLinkStep }>(`${BASE}/account/link/${started?.link_id}`, {
          signal,
        })
      ).data,
  });

  const state = step.data?.state;
  // The server forgets an attempt when its code runs out.
  const failure = state === 'failed' ? (step.data?.error ?? '') : step.error ? 'expired' : null;
  const over = state === 'linked' || failure !== null;

  useEffect(() => {
    if (state === 'linked') void qc.invalidateQueries({ queryKey: accountKey });
  }, [state, qc]);

  return {
    attempt: over ? null : started,
    failure: started ? failure : null,
    start,
    cancel: () => setStarted(null),
  };
}

export function useUnlinkMi(onSuccess: () => void) {
  return useApiMutation(
    (deleteData: boolean) =>
      api.deleteJson(`${BASE}/account`, { body: { delete_data: deleteData } }),
    { invalidate: [accountKey], onSuccess },
  );
}

export function useSetMiRegion() {
  return useApiMutation(
    (region: string) => api.patchJson(`${BASE}/account`, { body: { region } }),
    { invalidate: [accountKey] },
  );
}

/** Start a sync and follow its run to the end. */
export function useMiSync() {
  const qc = useQueryClient();
  const [runId, setRunId] = useState<number | null>(null);
  const start = useApiMutation(
    async (body: { from: string; to: string; data_types: string[] }) =>
      (await api.postJson<{ data: { run_id: number } }>(`${BASE}/sync`, { body })).data,
    { onSuccess: (data) => setRunId(data.run_id) },
  );
  const run = useQuery<MiSyncRun>({
    queryKey: ['health', 'sync', runId],
    enabled: runId !== null,
    retry: false,
    refetchInterval: (query) =>
      !query.state.error && isRunning(query.state.data) ? POLL_MS : false,
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: MiSyncRun }>(`${BASE}/sync/${runId}`, { signal })).data,
  });
  const done = run.data !== undefined && !isRunning(run.data);
  const lost = run.error !== null;

  useEffect(() => {
    // A finished run changed the link status, the coverage and the charts.
    if (done) void qc.invalidateQueries({ queryKey: ['health'] });
  }, [done, qc]);

  return {
    start,
    run: run.data,
    error: lost ? apiErrorMessage(run.error) : null,
    busy: start.isPending || (runId !== null && !done && !lost),
  };
}

export function useDetectMiRegion() {
  return useApiMutation(() => api.postJson(`${BASE}/account/detect-region`), {
    invalidate: [accountKey],
  });
}

export function useProbe() {
  return useApiMutation(
    async (range: { from: string; to: string }) =>
      (await api.getJson<{ data: { records: number } }>(`${BASE}/probe`, { query: range })).data,
  );
}
