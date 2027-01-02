import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Alert, AlertDescription } from '@/platform/components/ui/alert';
import { Button } from '@/platform/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/platform/components/ui/card';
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
  iso ? new Date(iso).toLocaleString() : 'never';

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}: </span>
      {value}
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
    <div className="space-y-4 text-sm">
      <div className="space-y-1">
        <Fact label="Account" value={status.account ?? '–'} />
        <Fact label="Linked" value={when(status.linked_at)} />
        <Fact
          label="Last sync"
          value={
            status.last_sync
              ? `${status.last_sync.status}, ${when(status.last_sync.finished_at)}`
              : 'none yet'
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="mi-region">Region</label>
        <select
          id="mi-region"
          value={status.region ?? 'cn'}
          disabled={setRegion.isPending}
          onChange={(e) => setRegion.mutate(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2"
        >
          {REGIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        {status.region_detected === false && (
          <>
            <span className="text-muted-foreground">No data found yet: check the region.</span>
            <Button variant="outline" disabled={detect.isPending} onClick={() => detect.mutate()}>
              Detect again
            </Button>
          </>
        )}
      </div>

      <p>
        <Link to="/health" className="text-primary underline">
          Open Health
        </Link>{' '}
        for the charts and a manual sync.
      </p>

      {confirming ? (
        <div className="space-y-2 rounded-md border p-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={deleteData}
              onChange={(e) => setDeleteData(e.target.checked)}
            />
            Also delete the data synced from this account
          </label>
          <div className="flex gap-2">
            <Button
              variant={deleteData ? 'destructive' : 'default'}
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
        <Button variant="outline" onClick={() => setConfirming(true)}>
          Unlink
        </Button>
      )}

      <Failure message={detect.error ?? setRegion.error ?? unlink.error} />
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mi Fitness</CardTitle>
        <CardDescription>
          Sync steps, sleep, heart rate and weight from your Xiaomi account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Failure message={account.error ? apiErrorMessage(account.error) : link.start.error} />
        {link.failure !== null && (
          <Failure
            message={link.failure === 'expired' ? 'The code expired.' : linkErrorText(link.failure)}
          />
        )}
        {link.attempt ? (
          <Waiting attempt={link.attempt} onCancel={link.cancel} />
        ) : status?.status === 'ok' ? (
          <Linked status={status} />
        ) : status?.status === 'reauth_required' ? (
          <>
            <p className="text-sm">
              Xiaomi no longer accepts the saved sign-in of {status.account}. Link it again to
              resume syncing.
            </p>
            {startButton('Link again')}
          </>
        ) : status?.status === 'none' ? (
          <>
            <p className="text-sm text-muted-foreground">
              You confirm the sign-in in a Xiaomi app; your Xiaomi password is never entered here.
            </p>
            {startButton('Link Mi account')}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
