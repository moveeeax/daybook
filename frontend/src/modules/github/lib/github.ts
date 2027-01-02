import type { components } from '@/platform/lib/api/schema.gen';

type S = components['schemas'];
export type GithubStatus = S['GithubStatus'];
export type GithubRepo = S['GithubRepo'];
export type GithubRepoList = S['GithubRepoList'];
export type GithubRule = S['GithubRule'];

/** The role bit of the section, Github::kUsePermission on the backend. */
export const USE_GITHUB = 0x10;

export const VIEWS = [
  { key: 'attention', label: 'Needs attention' },
  { key: 'all', label: 'All' },
  { key: 'archived', label: 'Archived' },
] as const;
export type GithubView = (typeof VIEWS)[number]['key'];

/** The rules in the order the API lists them, with their words and weight. */
export const RULES: { key: GithubRule; label: string; tone: 'bad' | 'warning' | 'neutral' }[] = [
  { key: 'checks', label: 'Failing checks', tone: 'bad' },
  { key: 'alerts', label: 'Dependabot alerts', tone: 'bad' },
  { key: 'prs', label: 'Open pull requests', tone: 'warning' },
  { key: 'issues', label: 'Open issues', tone: 'warning' },
  { key: 'hygiene', label: 'Missing basics', tone: 'neutral' },
  { key: 'stale', label: 'No push for a year', tone: 'neutral' },
];

export const ruleOf = (key: string) => RULES.find((r) => r.key === key);

export const repoUrl = (fullName: string): string => `https://github.com/${fullName}`;

/** "just now", "3 h ago", "2 days ago", "14 months ago"; "never" without a time. */
export function ago(iso: string | null | undefined, now: Date = new Date()): string {
  const at = iso ? Date.parse(iso) : Number.NaN;
  if (Number.isNaN(at)) return 'never';
  const min = Math.max(0, Math.round((now.getTime() - at) / 60_000));
  if (min < 2) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.round(min / 60);
  if (hours < 48) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 60) return `${days} days ago`;
  return days < 730 ? `${Math.floor(days / 30)} months ago` : `${Math.floor(days / 365)} years ago`;
}

const ERRORS: Record<string, string> = {
  token_revoked: 'GitHub no longer accepts the saved sign-in: link the account again.',
  token_unreadable: 'The saved sign-in cannot be read: link the account again.',
  rate_limited: 'GitHub is limiting requests. The next sync will try again.',
  forbidden: 'GitHub refused the request.',
  unavailable: 'GitHub did not answer. The next sync will try again.',
  not_configured: 'The GitHub App is not set up on the server.',
};

export const syncErrorText = (code: string): string => ERRORS[code] ?? 'The last sync failed.';

/** What the OAuth round came back with (/account?github=…), null for nothing to say. */
export function linkOutcome(value: string | null): string | null {
  if (value === 'denied') return 'The authorization was declined on GitHub.';
  if (value === 'expired') return 'The sign-in attempt expired. Try again.';
  if (value === 'error') return 'GitHub could not be linked. Try again.';
  return null;
}
