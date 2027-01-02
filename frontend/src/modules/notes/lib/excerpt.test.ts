import { describe, expect, it } from 'vitest';

import { excerpt } from './index';

describe('excerpt', () => {
  it('drops the Markdown marks and joins the lines', () => {
    expect(excerpt('# Title\n\n- **one** [two](http://x)\n> `three` snake_case')).toBe(
      'Title one two three snake_case',
    );
  });

  it('is cut to the length', () => {
    expect(excerpt('abcdef', 3)).toBe('abc');
  });
});
