import { EditorSelection, type StateCommand } from '@codemirror/state';

/** Puts `mark` around each selection, or takes it off where it already is. */
export const toggleMark =
  (mark: string): StateCommand =>
  ({ state, dispatch }) => {
    const n = mark.length;
    const change = state.changeByRange(({ from, to }) => {
      const wrapped =
        state.sliceDoc(from - n, from) === mark && state.sliceDoc(to, to + n) === mark;
      return wrapped
        ? {
            changes: [
              { from: from - n, to: from },
              { from: to, to: to + n },
            ],
            range: EditorSelection.range(from - n, to - n),
          }
        : {
            changes: [
              { from, insert: mark },
              { from: to, insert: mark },
            ],
            range: EditorSelection.range(from + n, to + n),
          };
    });
    dispatch(state.update(change, { userEvent: 'input.format' }));
    return true;
  };
