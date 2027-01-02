import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Button } from '@/platform/components/ui/button';
import { Card } from '@/platform/components/ui/card';
import { Input } from '@/platform/components/ui/input';
import { Skeleton } from '@/platform/components/ui/skeleton';
import { apiErrorMessage } from '@/platform/lib/api/client';
import { cn } from '@/platform/lib/utils';
import { RepoPanel } from '@/modules/github/components/RepoPanel';
import { Chip, RuleChip } from '@/modules/github/components/RuleChip';
import { useGithubRepos, useGithubStatus, useGithubSync } from '@/modules/github/hooks/useGithub';
import {
  RULES,
  VIEWS,
  ago,
  syncErrorText,
  type GithubRepo,
  type GithubStatus,
} from '@/modules/github/lib/github';

const STEP = 50;
/** The rules with a tile over the list; the quieter two stay in the rows. */
const TILES = RULES.filter((r) => r.tone !== 'neutral');
const COLUMNS = 'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_7rem_4rem] md:gap-4';

function SyncBar({ status }: { status: GithubStatus }) {
  const sync = useGithubSync();
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span className="text-sm text-muted-foreground" role="status">
        {sync.start.error ??
          (sync.busy
            ? 'Fetching from GitHub…'
            : `Synced ${ago(status.synced_at)} · as ${status.login} · every 6 h`)}
      </span>
      <Button disabled={sync.busy} onClick={() => sync.start.mutate()}>
        {sync.busy ? 'Syncing…' : 'Sync now'}
      </Button>
    </div>
  );
}

function Row({ repo, onOpen }: { repo: GithubRepo; onOpen: () => void }) {
  return (
    <li className="border-b last:border-0">
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          COLUMNS,
          'w-full items-center space-y-2 px-5 py-3 text-left text-sm hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:space-y-0',
        )}
      >
        <span className="block min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="break-all font-medium">{repo.full_name}</span>
            {repo.visibility !== 'public' && <Chip>{repo.visibility}</Chip>}
          </span>
          <span className="block truncate text-muted-foreground">
            {repo.description || 'No description'}
          </span>
        </span>
        <span className="flex flex-wrap gap-1.5">
          {repo.attention.map((a) => (
            <RuleChip key={a.rule} rule={a.rule} detail={a.detail} />
          ))}
          {repo.attention.length === 0 && !repo.archived && <Chip tone="good">all good</Chip>}
        </span>
        <span className="flex gap-4 text-muted-foreground md:contents">
          <span>{ago(repo.pushed_at)}</span>
          <span className="tabular-nums">★ {repo.stars}</span>
        </span>
      </button>
    </li>
  );
}

export function GithubPage() {
  const status = useGithubStatus();
  const linked = status.data?.linked === true;
  const [params, setParams] = useSearchParams();
  const view = VIEWS.find((v) => v.key === params.get('view'))?.key ?? 'attention';
  const owner = params.get('owner') ?? '';
  const rule = TILES.find((t) => t.key === params.get('rule'))?.key ?? '';
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(STEP);
  const [open, setOpen] = useState<GithubRepo | null>(null);
  const list = useGithubRepos({ view, owner, q, rule, limit }, linked);

  useEffect(() => {
    const wait = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(wait);
  }, [text]);

  const set = (changes: Record<string, string>) => {
    setLimit(STEP);
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  };

  const rows = list.data?.data ?? [];
  const owners = list.data?.owners ?? [];

  return (
    <>
      <div className="container mx-auto space-y-6 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">GitHub</h1>
          {status.data?.linked && <SyncBar status={status.data} />}
        </div>

        {status.error && (
          <p role="alert" className="text-sm text-destructive">
            {apiErrorMessage(status.error)}
          </p>
        )}
        {status.data && !linked && (
          <Alert>
            <AlertDescription>
              No GitHub account is linked.{' '}
              <Link to="/account" className="text-primary underline">
                Open account settings
              </Link>
            </AlertDescription>
          </Alert>
        )}
        {status.data?.sync_error && (
          <Alert variant="destructive">
            <AlertDescription>{syncErrorText(status.data.sync_error)}</AlertDescription>
          </Alert>
        )}
        {status.data?.org_hint && (
          <Alert>
            <AlertDescription>
              {status.data.org_hint} may restrict third-party apps: approve the app in the
              organisation&apos;s settings once, then sync again.
            </AlertDescription>
          </Alert>
        )}

        {linked && (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {TILES.map((t) => {
                const count = list.data?.counts.rules[t.key];
                return (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={rule === t.key}
                    onClick={() => set({ rule: rule === t.key ? '' : t.key, view: '' })}
                    className={cn(
                      'rounded-lg border bg-card p-4 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      rule === t.key && 'border-primary ring-1 ring-primary',
                    )}
                  >
                    <span className="block text-sm text-muted-foreground">{t.label}</span>
                    <span
                      className={cn(
                        'block text-3xl font-semibold tabular-nums',
                        !!count && t.tone === 'bad' && 'text-red-600 dark:text-red-400',
                      )}
                    >
                      {count ?? '–'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
              <div role="tablist" aria-label="Views" className="flex gap-1 overflow-x-auto">
                {VIEWS.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    role="tab"
                    aria-selected={view === v.key}
                    onClick={() => set({ view: v.key, rule: '' })}
                    className={cn(
                      'whitespace-nowrap rounded px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      view === v.key
                        ? 'bg-primary font-medium text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {v.label} {list.data?.counts[v.key]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {owners.length > 1 && (
                  <select
                    aria-label="Owner"
                    value={owner}
                    onChange={(e) => set({ owner: e.target.value })}
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">All owners</option>
                    {owners.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                )}
                <Input
                  type="search"
                  aria-label="Search repositories"
                  placeholder="Name or topic"
                  className="w-64"
                  value={text}
                  onChange={(e) => {
                    setLimit(STEP);
                    setText(e.target.value);
                  }}
                />
              </div>
            </div>

            {list.isPending ? (
              <Skeleton className="h-64 w-full" />
            ) : list.error ? (
              <p role="alert" className="text-sm text-destructive">
                {apiErrorMessage(list.error)}{' '}
                <Button variant="link" onClick={() => void list.refetch()}>
                  Retry
                </Button>
              </p>
            ) : (
              <Card className={cn('overflow-hidden', list.isPlaceholderData && 'opacity-60')}>
                {rows.length === 0 ? (
                  <p className="p-10 text-center text-sm text-muted-foreground">
                    {q || owner || rule
                      ? 'No repository matches.'
                      : view === 'attention'
                        ? 'Nothing needs attention.'
                        : view === 'archived'
                          ? 'No archived repositories.'
                          : 'No repositories yet: the first sync is on its way.'}
                  </p>
                ) : (
                  <>
                    <div
                      aria-hidden
                      className={cn(
                        COLUMNS,
                        'hidden border-b px-5 py-2 text-xs uppercase tracking-wide text-muted-foreground',
                      )}
                    >
                      <span>Repository</span>
                      <span>Attention</span>
                      <span>Last push</span>
                      <span>Stars</span>
                    </div>
                    <ul>
                      {rows.map((r) => (
                        <Row key={r.full_name} repo={r} onOpen={() => setOpen(r)} />
                      ))}
                    </ul>
                  </>
                )}
              </Card>
            )}
            {(list.data?.total ?? 0) > rows.length && limit < 200 && (
              <Button variant="outline" onClick={() => setLimit(limit + STEP)}>
                Show more ({rows.length} of {list.data?.total})
              </Button>
            )}
            {(list.data?.total ?? 0) > rows.length && limit >= 200 && (
              <p className="text-sm text-muted-foreground">
                Showing {rows.length} of {list.data?.total}. Search to narrow the list.
              </p>
            )}
          </>
        )}
      </div>
      {open && <RepoPanel seed={open} onClose={() => setOpen(null)} />}
    </>
  );
}
