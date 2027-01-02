import { useState } from 'react';
import { ExternalLink, X } from 'lucide-react';

import { Button } from '@/platform/components/ui/button';
import { useFocusTrap } from '@/platform/hooks/useFocusTrap';
import { Chip, RuleChip } from '@/modules/github/components/RuleChip';
import { useMute } from '@/modules/github/hooks/useGithub';
import { ago, repoUrl, ruleOf, type GithubRepo } from '@/modules/github/lib/github';

const CHECKS = { success: 'Pass', failure: 'Fail', pending: 'Running', none: 'None' };

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

/** One repository in a panel at the right edge. */
export function RepoPanel({ seed, onClose }: { seed: GithubRepo; onClose: () => void }) {
  // The list may drop the row after a mute: the panel keeps its own copy.
  const [repo, setRepo] = useState(seed);
  const mute = useMute(setRepo);
  const ref = useFocusTrap<HTMLDivElement>(onClose);

  return (
    <div className="fixed inset-0 z-50 bg-black/50" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={repo.full_name}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 w-full max-w-md space-y-5 overflow-y-auto border-l bg-card p-6 text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="break-all text-lg font-semibold">{repo.full_name}</h2>
          <Button variant="ghost" size="sm" aria-label="Close" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </div>
        <p className="text-muted-foreground">{repo.description || 'No description'}</p>
        <div className="flex flex-wrap gap-1.5">
          <Chip>{repo.visibility}</Chip>
          {repo.fork && <Chip>fork</Chip>}
          {repo.archived && <Chip>archived</Chip>}
          {repo.topics.map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
        </div>
        <dl className="grid grid-cols-3 gap-4">
          <Fact label="Last push" value={ago(repo.pushed_at)} />
          <Fact label="Stars" value={repo.stars} />
          <Fact label="Checks" value={CHECKS[repo.checks]} />
        </dl>

        <ul className="divide-y border-y">
          {repo.attention.map((a) => (
            <li key={a.rule} className="flex items-center justify-between gap-3 py-3">
              <RuleChip rule={a.rule} detail={a.detail} />
              <Button
                variant="outline"
                size="sm"
                disabled={mute.isPending}
                onClick={() => mute.mutate({ repo, rule: a.rule, muted: true })}
              >
                Not about this
              </Button>
            </li>
          ))}
          {repo.attention.length === 0 && (
            <li className="py-3 text-muted-foreground">Nothing needs attention.</li>
          )}
          {repo.muted.map((rule) => (
            <li key={rule} className="flex items-center justify-between gap-3 py-3">
              <span className="text-muted-foreground">Muted: {ruleOf(rule)?.label ?? rule}</span>
              <Button
                variant="ghost"
                size="sm"
                disabled={mute.isPending}
                onClick={() => mute.mutate({ repo, rule, muted: false })}
              >
                Unmute
              </Button>
            </li>
          ))}
        </ul>
        {mute.error && (
          <p role="alert" className="text-destructive">
            {mute.error}
          </p>
        )}
        <a
          href={repoUrl(repo.full_name)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary underline"
        >
          Open on GitHub <ExternalLink className="size-3.5" />
        </a>
      </div>
    </div>
  );
}
