import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, placeholder as cmPlaceholder } from '@codemirror/view';
import { defaultKeymap, indentWithTab, history, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting, HighlightStyle, bracketMatching, indentOnInput } from '@codemirror/language';
import { json } from '@codemirror/lang-json';
import { tags } from '@lezer/highlight';

/**
 * Thin CodeMirror 6 wrapper themed with the app's CSS variables.
 * Used for JSON/text request bodies and the JSON formatter.
 */

const theme = EditorView.theme({
  '&': { backgroundColor: 'transparent', fontSize: '13px' },
  '.cm-content': { fontFamily: 'var(--font-mono)', color: 'var(--fg)' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--fg-3)' },
  '.cm-activeLine': { backgroundColor: 'rgba(127,127,127,0.08)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(99,102,241,0.12)' },
  '&.cm-focused .cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(99,102,241,0.28) !important' },
});

// Colors come from CSS variables so the editor stays readable in both themes.
const highlight = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--cm-key)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--cm-string)' },
  { tag: [tags.number], color: 'var(--cm-number)' },
  { tag: [tags.bool, tags.null, tags.atom], color: 'var(--cm-constant)' },
  { tag: [tags.brace, tags.bracket, tags.punctuation], color: 'var(--cm-punct)' },
  { tag: [tags.keyword, tags.comment], color: 'var(--cm-keyword)' },
]);

export interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language?: 'json' | 'text';
  placeholder?: string;
  minHeight?: number | string;
  readOnly?: boolean;
  ariaLabel?: string;
}

export function CodeEditor({ value, onChange, language = 'json', placeholder, minHeight = 160, readOnly, ariaLabel }: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current) return;
    const extensions = [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      drawSelection(),
      history(),
      indentOnInput(),
      bracketMatching(),
      EditorView.lineWrapping,
      syntaxHighlighting(highlight),
      keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
      theme,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) onChangeRef.current(update.state.doc.toString());
      }),
    ];
    if (language === 'json') extensions.push(json());
    if (placeholder) extensions.push(cmPlaceholder(placeholder));
    if (readOnly) extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: containerRef.current,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor is created once; language/placeholder changes are rare and handled by remounting via key in callers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    }
  }, [value]);

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-md border border-line bg-panel-2 focus-within:border-accent"
      style={{ minHeight }}
      aria-label={ariaLabel}
    />
  );
}
