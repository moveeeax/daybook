import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';

import { useApiMutation } from '@/platform/hooks/useApiMutation';
import { api } from '@/platform/lib/api/client';
import type {
  GithubRepo,
  GithubRepoList,
  GithubRule,
  GithubStatus,
  GithubView,
} from '@/modules/github/lib/github';

const BASE = '/api/v1/github';
const statusKey = ['github', 'status'] as const;
/** How long "Sync now" waits for the worker before it stops watching. */
const WATCH_MS = 3 * 60_000;

export function useGithubStatus(enabled = true, watching = false) {
  return useQuery({
    queryKey: statusKey,
    enabled,
    refetchInterval: watching ? 3000 : false,
    queryFn: async ({ signal }) =>
      (await api.getJson<{ data: GithubStatus }>(BASE, { signal })).data,
  });
}

export interface RepoFilter {
  view: GithubView;
  owner: string;
  q: string;
  rule: string;
  limit: number;
}

export function useGithubRepos(filter: RepoFilter, enabled: boolean) {
  const query = new URLSearchParams({ view: filter.view, limit: String(filter.limit) });
  if (filter.owner) query.set('owner', filter.owner);
  if (filter.q) query.set('q', filter.q);
  if (filter.rule) query.set('rule', filter.rule);
  return useQuery({
    queryKey: ['github', 'repos', query.toString()],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      api.getJson<GithubRepoList>(`${BASE}/repos?${query.toString()}`, { signal }),
  });
}

/** Queue a sync and watch the status until the worker has answered. */
export function useGithubSync() {
  const qc = useQueryClient();
  // The sync time and error as they were when the button was pressed.
  const [before, setBefore] = useState<string | null>(null);
  const status = useGithubStatus(true, before !== null);
  const mark = `${status.data?.synced_at ?? ''}|${status.data?.sync_error ?? ''}`;
  const busy = before !== null && before === mark;

  const start = useApiMutation(async () => api.postJson(`${BASE}/sync`), {
    onSuccess: () => setBefore(mark),
  });

  useEffect(() => {
    if (!busy) return;
    const stop = setTimeout(() => setBefore(null), WATCH_MS);
    return () => clearTimeout(stop);
  }, [busy]);

  useEffect(() => {
    if (before !== null && before !== mark) {
      void qc.invalidateQueries({ queryKey: ['github', 'repos'] });
    }
  }, [before, mark, qc]);

  return { start, busy: busy || start.isPending };
}

/** "Not about this" and back; answers with the repository as it reads now. */
export function useMute(onRepo: (repo: GithubRepo) => void) {
  return useApiMutation(
    async ({ repo, rule, muted }: { repo: GithubRepo; rule: GithubRule; muted: boolean }) => {
      const url = `${BASE}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/mutes/${rule}`;
      const answer = muted
        ? await api.putJson<{ data: GithubRepo }>(url)
        : await api.deleteJson<{ data: GithubRepo }>(url);
      return answer.data;
    },
    { invalidate: [['github', 'repos']], onSuccess: onRepo },
  );
}

export function useUnlinkGithub(onSuccess: () => void) {
  return useApiMutation(() => api.deleteJson(BASE), { invalidate: [['github']], onSuccess });
}
