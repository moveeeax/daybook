// Live preview of Markdown inside the editor: a line shows its marks while the
// cursor is on it and reads as formatted text otherwise. Only decorations: the
// document stays the Markdown the note stores, and nothing is read as HTML.

import { syntaxTree } from '@codemirror/language';
import { type EditorState, type Range } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from '@codemirror/view';

class Glyph extends WidgetType {
  constructor(
    readonly className: string,
    readonly text: string,
  ) {
    super();
  }
  eq(other: Glyph) {
    return other.className === this.className;
  }
  toDOM() {
    const el = document.createElement('span');
    el.className = this.className;
    el.textContent = this.text;
    return el;
  }
}

const hidden = Decoration.replace({});
const bullet = Decoration.replace({ widget: new Glyph('n-bullet', '•') });
const rule = Decoration.replace({ widget: new Glyph('n-rule', '') });
const INLINE: Record<string, Decoration> = {
  StrongEmphasis: Decoration.mark({ class: 'n-strong' }),
  Emphasis: Decoration.mark({ class: 'n-em' }),
  InlineCode: Decoration.mark({ class: 'n-code' }),
};

/** The decorations of [from, to]. `focused` false: no line counts as being edited. */
export function previewDecorations(
  state: EditorState,
  focused: boolean,
  from = 0,
  to = state.doc.length,
): DecorationSet {
  const doc = state.doc;
  const out: Range<Decoration>[] = [];
  /** Whether the cursor or a selection touches a line of [a, b]. */
  const editing = (a: number, b = a) =>
    focused &&
    state.selection.ranges.some((r) => r.from <= doc.lineAt(b).to && r.to >= doc.lineAt(a).from);
  const lines = (a: number, b: number, cls: string) => {
    for (let n = doc.lineAt(a).number; n <= doc.lineAt(b).number; n++) {
      out.push(Decoration.line({ class: cls }).range(doc.line(n).from));
    }
  };
  /** Hides a mark, with the one space that follows a block mark. */
  const hide = (a: number, b: number, space = false) => {
    const end = space && doc.sliceString(b, b + 1) === ' ' ? b + 1 : b;
    if (end > a) out.push(hidden.range(a, end));
  };

  syntaxTree(state).iterate({
    from,
    to,
    enter: (node) => {
      const { name } = node;
      const heading = /^ATXHeading([1-6])$/.exec(name);
      if (heading) {
        lines(node.from, node.from, `n-h n-h${heading[1]}`);
      } else if (name === 'HeaderMark') {
        if (node.node.parent?.name.startsWith('ATX') && !editing(node.from)) {
          hide(node.from, node.to, true);
        }
      } else if (INLINE[name]) {
        out.push(INLINE[name].range(node.from, node.to));
      } else if (name === 'EmphasisMark') {
        if (!editing(node.from)) hide(node.from, node.to);
      } else if (name === 'CodeMark') {
        if (node.node.parent?.name === 'InlineCode' && !editing(node.from)) {
          hide(node.from, node.to);
        }
      } else if (name === 'FencedCode') {
        lines(node.from, node.to, 'n-codeline');
        // The fences show while the cursor is anywhere inside the block.
        if (!editing(node.from, node.to)) {
          for (const c of [
            ...node.node.getChildren('CodeMark'),
            ...node.node.getChildren('CodeInfo'),
          ]) {
            hide(c.from, c.to);
          }
        }
        return false;
      } else if (name === 'Blockquote') {
        lines(node.from, node.to, 'n-quote');
      } else if (name === 'QuoteMark') {
        if (!editing(node.from)) hide(node.from, node.to, true);
      } else if (name === 'ListMark') {
        if (node.node.parent?.parent?.name === 'BulletList' && !editing(node.from)) {
          out.push(bullet.range(node.from, node.to));
        }
      } else if (name === 'HorizontalRule') {
        if (!editing(node.from)) out.push(rule.range(node.from, node.to));
      } else if (name === 'Link') {
        const url = node.node.getChild('URL');
        const [open, close] = node.node.getChildren('LinkMark');
        if (!url || !open || !close || editing(node.from, node.to)) return;
        const href = doc.sliceString(url.from, url.to);
        // Only http(s) becomes a link; anything else stays as written.
        if (!/^https?:\/\//i.test(href) || close.from <= open.to) return;
        if (doc.lineAt(node.from).number !== doc.lineAt(node.to).number) return;
        hide(open.from, open.to);
        hide(close.from, node.to);
        out.push(
          Decoration.mark({ class: 'n-link', attributes: { 'data-href': href } }).range(
            open.to,
            close.from,
          ),
        );
      }
    },
  });
  return Decoration.set(out, true);
}

const plugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.build(view);
    }
    update(u: ViewUpdate) {
      if (
        u.docChanged ||
        u.selectionSet ||
        u.focusChanged ||
        u.viewportChanged ||
        syntaxTree(u.startState) !== syntaxTree(u.state)
      ) {
        this.decorations = this.build(u.view);
      }
    }
    build(view: EditorView) {
      const { from, to } = view.viewport;
      return previewDecorations(view.state, view.hasFocus, from, to);
    }
  },
  { decorations: (v) => v.decorations },
);

/** A click on a rendered link opens it; on the line being edited it is text. */
const openLinks = EditorView.domEventHandlers({
  mousedown: (event) => {
    const link = (event.target as HTMLElement).closest<HTMLElement>('.n-link');
    if (!link?.dataset.href || event.button !== 0) return false;
    event.preventDefault();
    window.open(link.dataset.href, '_blank', 'noopener,noreferrer');
    return true;
  },
});

export const livePreview = [plugin, openLinks];
