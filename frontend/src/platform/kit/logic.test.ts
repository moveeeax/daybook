import { describe, expect, it } from 'vitest';

import { dialogWidth, splitTabs } from './logic';

describe('splitTabs', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => ({ to: `/${x}`, label: x }));
  it('keeps up to five as they are', () => {
    expect(splitTabs(items.slice(0, 5), 5)).toEqual({ shown: items.slice(0, 5), more: [] });
  });
  it('shows four and folds the rest when there are more than five', () => {
    const { shown, more } = splitTabs(items, 5);
    expect(shown.map((t) => t.label)).toEqual(['a', 'b', 'c', 'd']);
    expect(more.map((t) => t.label)).toEqual(['e', 'f', 'g']);
  });
});

describe('dialogWidth', () => {
  it('maps the old max-width classes', () => {
    expect(dialogWidth('max-w-sm')).toBe(384);
    expect(dialogWidth('max-w-lg')).toBe(512);
    expect(dialogWidth(undefined)).toBe(672);
    expect(dialogWidth('max-w-xl w-full')).toBe(576);
  });
});
