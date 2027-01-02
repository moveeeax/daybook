import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Watch } from 'lucide-react';

import { Badge, SettingsSection } from '@/platform/components/Settings';
import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Button } from '@/platform/components/ui/button';
import { apiErrorMessage } from '@/platform/lib/api/client';
import { useMe } from '@/core/users/hooks/useMe';
import { userCan } from '@/core/users/lib/permissions';
import {
  useMiAccount,
  useDetectMiRegion,
  useMiLink,
  useSetMiRegion,
  useUnlinkMi,
} from '@/modules/health/hooks/useMiAccount';
import {
  REGIONS,
  USE_HEALTH,
  linkErrorText,
  type MiLinkStart,
  type MiStatus,
} from '@/modules/health/lib/mi';

const when = (iso: string | null | undefined): string =>
  iso
    ? new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '–';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{value}</dd>
    </div>
  );
}

function Failure({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert variant="destructive">
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/** The QR and the link for a phone. */
function Waiting({ attempt, onCancel }: { attempt: MiLinkStart; onCancel: () => void }) {
  return (
    <div className="space-y-3 text-sm">
      {/* White in both themes: a QR needs dark modules on a light ground. */}
      <img
        src={`data:image/png;base64,${attempt.qr_png_base64}`}
        alt="QR code for the Xiaomi sign-in"
        width={240}
        height={240}
        className="size-60 rounded-lg border bg-white p-2"
      />
      <p>Scan the code with Mi Fitness or Mi Home and confirm the sign-in.</p>
      <p>
        On this phone?{' '}
        <a
          href={attempt.confirm_url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline"
        >
          Confirm in Xiaomi
        </a>
        .
      </p>
      <p className="text-muted-foreground" role="status">
        Waiting for the confirmation…
      </p>
      <Button variant="outline" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}

function Linked({ status }: { status: MiStatus }) {
  const [confirming, setConfirming] = useState(false);
  const [deleteData, setDeleteData] = useState(false);
  const detect = useDetectMiRegion();
  const setRegion = useSetMiRegion();
  const unlink = useUnlinkMi(() => setConfirming(false));

  return (
    <div className="divide-y text-sm">
      <dl className="grid gap-4 p-5 sm:grid-cols-3">
        <Fact label="Mi account" value={status.account ?? '–'} />
        <Fact
          label={status.last_sync?.status === 'failed' ? 'Last sync failed' : 'Last sync'}
          value={status.last_sync ? when(status.last_sync.finished_at) : 'None yet'}
        />
        <Fact label="Linked since" value={when(status.linked_at)} />
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <label htmlFor="mi-region" className="font-medium">
            Region
          </label>
          <p className="text-muted-foreground">
            {status.region_detected === false
              ? 'No data found yet: check the region.'
              : 'The Xiaomi server that keeps your data.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {status.region_detected === false && (
            <Button variant="outline" disabled={detect.isPending} onClick={() => detect.mutate()}>
              Detect again
            </Button>
          )}
          <select
            id="mi-region"
            value={status.region ?? 'cn'}
            disabled={setRegion.isPending}
            onChange={(e) => setRegion.mutate(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3"
          >
            {REGIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {confirming ? (
        <div className="space-y-3 bg-muted/40 p-5">
          <p className="font-medium">Unlink this Mi account?</p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={deleteData}
              onChange={(e) => setDeleteData(e.target.checked)}
            />
            Also delete the data synced from this account
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              disabled={unlink.isPending}
              onClick={() => unlink.mutate(deleteData)}
            >
              Unlink
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              Keep linked
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <Button variant="outline" asChild>
            <Link to="/health">Open Health</Link>
          </Button>
          <Button variant="ghost" className="text-destructive" onClick={() => setConfirming(true)}>
            Unlink
          </Button>
        </div>
      )}

      {(detect.error ?? setRegion.error ?? unlink.error) && (
        <div className="p-5">
          <Failure message={detect.error ?? setRegion.error ?? unlink.error} />
        </div>
      )}
    </div>
  );
}

/** The Mi Fitness block of /account, for roles that may sync. */
export function MiAccountCard() {
  const me = useMe().data;
  const allowed = userCan(me, USE_HEALTH);
  const account = useMiAccount(allowed);
  const link = useMiLink();

  if (!allowed) return null;

  const status = account.data;
  const startButton = (label: string) => (
    <Button onClick={() => link.start.mutate()} disabled={link.start.isPending}>
      {link.start.isPending ? 'Asking Xiaomi…' : label}
    </Button>
  );

  const badge =
    status?.status === 'ok' ? (
      <Badge tone="good">Connected</Badge>
    ) : status?.status === 'reauth_required' ? (
      <Badge tone="warning">Sign-in expired</Badge>
    ) : status ? (
      <Badge>Not linked</Badge>
    ) : null;
  const failure = account.error ? apiErrorMessage(account.error) : link.start.error;

  return (
    <SettingsSection title="Connected services" description="Where Daybook takes your data from.">
      <div className="flex flex-wrap items-center gap-4 p-5">
        <span className="rounded-md bg-muted p-2 text-muted-foreground">
          <Watch className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">Mi Fitness</h3>
          <p className="text-sm text-muted-foreground">
            Steps, sleep, heart rate and weight from your Xiaomi account.
          </p>
        </div>
        {badge}
      </div>
      {(failure || link.failure !== null) && (
        <div className="space-y-2 p-5">
          <Failure message={failure} />
          {link.failure !== null && (
            <Failure
              message={
                link.failure === 'expired' ? 'The code expired.' : linkErrorText(link.failure)
              }
            />
          )}
        </div>
      )}
      {link.attempt ? (
        <div className="p-5">
          <Waiting attempt={link.attempt} onCancel={link.cancel} />
        </div>
      ) : status?.status === 'ok' ? (
        <Linked status={status} />
      ) : status?.status === 'reauth_required' ? (
        <div className="space-y-3 p-5">
          <p className="text-sm">
            Xiaomi no longer accepts the saved sign-in of {status.account}. Link it again to resume
            syncing.
          </p>
          {startButton('Link again')}
        </div>
      ) : status?.status === 'none' ? (
        <div className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">
            You confirm the sign-in in a Xiaomi app; your Xiaomi password is never entered here.
          </p>
          {startButton('Link Mi account')}
        </div>
      ) : null}
    </SettingsSection>
  );
}
