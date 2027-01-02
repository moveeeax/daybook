import { useMiSync } from '@/modules/health/hooks/useMiAccount';
import type { MiStatus } from '@/modules/health/lib/mi';
import { rangeForDays, todayLocal } from '@/modules/health/lib/series';
import { SYNC_DATA_TYPES } from '@/modules/health/lib/types';
import { when } from '@/modules/health/components/format';
import { Button } from '@/platform/components/ui/button';

/** How fresh the band data is, and the one button to refresh it. */
export function SyncStatus({ status }: { status: MiStatus }) {
  const sync = useMiSync();
  const last = status.last_sync?.finished_at;
  const failed = sync.start.error ?? sync.error;

  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <span className="text-sm text-muted-foreground" role="status">
        {failed ??
          (sync.busy
            ? 'Fetching from Xiaomi…'
            : sync.run?.status === 'failed'
              ? 'The sync failed, see Data'
              : last
                ? `Synced ${when(last)}`
                : 'Not synced yet')}
      </span>
      <Button
        disabled={sync.busy}
        onClick={() =>
          sync.start.mutate({
            ...rangeForDays(2, todayLocal()),
            data_types: [...SYNC_DATA_TYPES],
          })
        }
      >
        {sync.busy ? 'Syncing…' : 'Sync now'}
      </Button>
    </div>
  );
}
