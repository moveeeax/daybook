import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Github } from 'lucide-react';

import { Badge } from '@/platform/components/Settings';
import { Button } from '@/platform/components/ui/button';
import { apiErrorMessage } from '@/platform/lib/api/client';
import { useGithubStatus, useUnlinkGithub } from '@/modules/github/hooks/useGithub';
import { ago, linkOutcome, syncErrorText } from '@/modules/github/lib/github';

/** The browser leaves for GitHub and comes back to /account?github=…. */
const start = () => window.location.assign('/api/v1/github/oauth/start');

/** The GitHub row of "Connected services" on /account. */
export function GithubAccount() {
  const query = useGithubStatus();
  const [params] = useSearchParams();
  const [confirming, setConfirming] = useState(false);
  const unlink = useUnlinkGithub(() => setConfirming(false));

  const status = query.data;
  const problem =
    (query.error && apiErrorMessage(query.error)) ||
    linkOutcome(params.get('github')) ||
    (status?.sync_error && syncErrorText(status.sync_error)) ||
    unlink.error;

  return (
    <div className="divide-y">
      <div className="flex flex-wrap items-center gap-4 p-5">
        <span className="hidden rounded-md bg-muted p-2 text-muted-foreground sm:block">
          <Github className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-medium">GitHub</h3>
          <p className="text-sm text-muted-foreground">
            {status?.linked
              ? `as ${status.login} · ${status.scopes.join(', ')} · synced ${ago(status.synced_at)}`
              : 'Your repositories and what needs attention in them.'}
          </p>
        </div>
        {status && (
          <Badge tone={status.linked ? 'good' : 'neutral'}>
            {status.linked ? 'Connected' : 'Not linked'}
          </Badge>
        )}
      </div>
      {problem && (
        <p role="alert" className="p-5 text-sm text-destructive">
          {problem}
        </p>
      )}
      {status && !status.linked && (
        <div className="p-5">
          {status.configured ? (
            <Button onClick={start}>Link GitHub</Button>
          ) : (
            <p className="text-sm text-muted-foreground">The server has no GitHub OAuth App yet.</p>
          )}
        </div>
      )}
      {status?.linked &&
        (confirming ? (
          <div className="space-y-3 bg-muted/40 p-5 text-sm">
            <p className="font-medium">
              Unlink GitHub? The list of repositories and your mutes are deleted.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                disabled={unlink.isPending}
                onClick={() => unlink.mutate()}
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
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <Link to="/github">Open GitHub</Link>
              </Button>
              {status.configured && (
                <Button variant="ghost" onClick={start}>
                  Link again
                </Button>
              )}
            </div>
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => setConfirming(true)}
            >
              Unlink
            </Button>
          </div>
        ))}
    </div>
  );
}
