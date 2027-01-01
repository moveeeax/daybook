import { markdown } from '@codemirror/lang-markdown';
import { EditorState } from '@codemirror/state';
import { describe, expect, it } from 'vitest';

import { previewDecorations } from './livePreview';

/** The text left after the hidden and replaced ranges are taken out. */
function shown(text: string, cursor: number | null = null): string {
  const state = EditorState.create({
    doc: text,
    selection: { anchor: cursor ?? 0 },
    extensions: [markdown()],
  });
  const cuts: [number, number][] = [];
  previewDecorations(state, cursor !== null).between(0, text.length, (from, to, d) => {
    // Replacements have no class: marks and line decorations do.
    if (!d.spec.class) cuts.push([from, to]);
  });
  return cuts
    .sort((a, b) => b[0] - a[0])
    .reduce((s, [from, to]) => s.slice(0, from) + s.slice(to), text);
}

describe('previewDecorations', () => {
  const note = '# Title\n\nSome **bold**, *it* and `code`.\n> quoted\n';

  it('hides the marks of every line when the editor is not focused', () => {
    expect(shown(note)).toBe('Title\n\nSome bold, it and code.\nquoted\n');
  });

  it('keeps the marks of the line with the cursor', () => {
    expect(shown(note, note.indexOf('bold'))).toBe(
      'Title\n\nSome **bold**, *it* and `code`.\nquoted\n',
    );
    expect(shown(note, 2)).toBe('# Title\n\nSome bold, it and code.\nquoted\n');
  });

  it('shows the fences while the cursor is inside the block', () => {
    const code = 'a\n```sh\nls **x**\n```\nb';
    expect(shown(code)).toBe('a\n\nls **x**\n\nb');
    expect(shown(code, code.indexOf('ls'))).toBe(code);
  });

  it('turns only an http link into its text', () => {
    expect(shown('[a](https://example.com) [b](javascript:alert(1))')).toBe(
      'a [b](javascript:alert(1))',
    );
  });
});
