// Pure logic of the Mi account and its sync: no React, no fetch.
import type { components } from '@/platform/lib/api/schema.gen';

export type MiStatus = components['schemas']['MiAccountStatus'];
export type MiLinkStart = components['schemas']['MiLinkStart'];
export type MiLinkStep = components['schemas']['MiLinkStep'];
export type MiSyncRun = components['schemas']['MiSyncRun'];

/** Mirrors Health::kUsePermission (src/modules/health/Permission.hpp). */
export const USE_HEALTH = 0x08;

/** True while a sync run has not ended. */
export const isRunning = (run: MiSyncRun | undefined): boolean =>
  run === undefined || run.status === 'queued' || run.status === 'running';

/** "sleep: 3 new, 1 updated" for each type of a finished run. */
export function runLines(result: MiSyncRun['result']): string[] {
  return Object.entries(result).flatMap(([type, value]) => {
    if (typeof value !== 'object' || value === null) return [];
    const entry = value as { added?: number; updated?: number; error?: string };
    const label = type.replaceAll('_', ' ');
    return entry.error
      ? [`${label}: failed (${entry.error})`]
      : [`${label}: ${entry.added ?? 0} new, ${entry.updated ?? 0} updated`];
  });
}

/** Why a link attempt failed, for the user. */
export function linkErrorText(code: string | undefined): string {
  switch (code) {
    case 'account_linked_elsewhere':
      return 'This Xiaomi account is already linked to another user.';
    case 'different_account':
      return 'You confirmed another Xiaomi account than the one linked here. Unlink it first.';
    case 'xiaomi_refused':
      return 'Xiaomi did not accept the sign-in. Try again.';
    case 'xiaomi_unavailable':
      return 'Xiaomi confirmed the sign-in but did not answer afterwards. Try again in a minute.';
    default:
      return 'Linking failed. Try again.';
  }
}

/** Mi Fitness cloud regions, in the order the server probes them. */
export const REGIONS: { value: string; label: string }[] = [
  { value: 'cn', label: 'China (cn)' },
  { value: 'sg', label: 'Singapore (sg)' },
  { value: 'de', label: 'Europe (de)' },
  { value: 'ru', label: 'Russia (ru)' },
  { value: 'us', label: 'United States (us)' },
  { value: 'i2', label: 'India (i2)' },
];
