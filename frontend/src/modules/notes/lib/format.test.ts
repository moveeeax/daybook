import { EditorState, type Transaction } from '@codemirror/state';
import { describe, expect, it } from 'vitest';

import { toggleMark } from './format';

function toggle(doc: string, from: number, to: number): string {
  let state = EditorState.create({ doc, selection: { anchor: from, head: to } });
  toggleMark('**')({ state, dispatch: (t: Transaction) => (state = t.state) });
  return state.doc.toString();
}

describe('toggleMark', () => {
  it('wraps the selection and unwraps a wrapped one', () => {
    expect(toggle('a word here', 2, 6)).toBe('a **word** here');
    expect(toggle('a **word** here', 4, 8)).toBe('a word here');
  });
});
