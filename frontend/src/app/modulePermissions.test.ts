import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { modules } from './modules';
import { PERMISSION_BITS, Permission } from '@/core/users/lib/permissions';

/** The bits a module's Permission.hpp declares, [] when it has none. */
function backendBits(name: string): number[] {
  const path = fileURLToPath(
    new URL(`../../../src/modules/${name}/Permission.hpp`, import.meta.url),
  );
  if (!existsSync(path)) return [];
  const re = /constexpr\s+std::uint32_t\s+k\w+Permission\s*=\s*(0x[0-9a-fA-F]+|\d+)/g;
  return [...readFileSync(path, 'utf8').matchAll(re)].map((m) => Number(m[1]));
}

const sorted = (bits: number[]) => [...bits].sort((a, b) => a - b);

describe('module permission bits', () => {
  it('match src/modules/<name>/Permission.hpp', () => {
    for (const m of modules) {
      const front = (m.permissions ?? []).map((p) => p.bit);
      expect(sorted(front), m.name).toEqual(sorted(backendBits(m.name)));
    }
  });

  it('are single bits that nothing else uses', () => {
    const all = [...PERMISSION_BITS, ...modules.flatMap((m) => m.permissions ?? [])].map(
      (p) => p.bit,
    );
    expect(new Set(all).size).toBe(all.length);
    for (const bit of all) {
      expect(bit > 0 && (bit & (bit - 1)) === 0, `0x${bit.toString(16)}`).toBe(true);
      expect(bit).toBeLessThan(Permission.Administer);
    }
  });
});
