import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { commonmarkLanguage, markdownKeymap } from '@codemirror/lang-markdown';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';

import { toggleMark } from '@/modules/notes/lib/format';
import { livePreview } from '@/modules/notes/lib/livePreview';

/** Marks a change that came from the page, so that it is not reported back. */
const external = Annotation.define<boolean>();

/** One field for a note's Markdown, formatted in place (lib/livePreview). */
export function MarkdownEditor({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const initial = useRef(value);
  const focus = useRef(autoFocus);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  });

  useEffect(() => {
    const editor = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: initial.current,
        extensions: [
          history(),
          // The language alone: markdown() would pull in the HTML, CSS and JS parsers.
          commonmarkLanguage,
          keymap.of([
            { key: 'Mod-b', run: toggleMark('**') },
            { key: 'Mod-i', run: toggleMark('*') },
          ]),
          keymap.of([...markdownKeymap, ...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-label': 'Markdown',
            spellcheck: 'true',
            autocapitalize: 'sentences',
          }),
          placeholder('Write in Markdown: # heading, **bold**, - list, > quote'),
          livePreview,
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((t) => t.annotation(external))) {
              changed.current(u.state.doc.toString());
            }
          }),
        ],
      }),
    });
    view.current = editor;
    if (focus.current) {
      editor.dispatch({ selection: { anchor: editor.state.doc.length } });
      editor.focus();
    }
    return () => {
      initial.current = editor.state.doc.toString();
      view.current = null;
      editor.destroy();
    };
  }, []);

  // A value set from outside (the server's answer to a save) replaces the text.
  useEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === value) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
      annotations: external.of(true),
    });
  }, [value]);

  return <div ref={host} className="n-editor" />;
}
