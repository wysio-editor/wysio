import {
  createElement,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ForwardedRef,
} from 'react';
import {
  createEditor,
  type Content,
  type ContentFormat,
  type Editor,
  type EditorErrorInfo,
  type EditorOptions,
  type JSONContent,
  type Messages,
  type WysioPlugin,
} from 'wysio';

/**
 * Structural equality for editor configuration: arrays and plain objects by content,
 * everything else (functions, plugin objects, …) by identity. Components create new
 * arrays and objects on every render (`toolbar={['bold']}`), which must not count as
 * a change.
 */
export function sameConfig(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => sameConfig(item, b[i]));
  }
  const plain = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
  if (plain(a) && plain(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every((key) => key in b && sameConfig(a[key], b[key]))
    );
  }
  return false;
}

/** What setAttributes() needs to go from one attributes object to the next. */
function attributeChanges(
  previous: Record<string, string> | undefined,
  next: Record<string, string> | undefined,
): Record<string, string | null> {
  const changes: Record<string, string | null> = { ...next };
  for (const name of Object.keys(previous ?? {})) if (!(name in (next ?? {}))) changes[name] = null;
  return changes;
}

/** The value: a string in `format`, or a ProseMirror JSON object when `format` is `json`. */
export type WysioValue = string | JSONContent;

export interface WysioEditorProps {
  /**
   * The content, controlled: update it from `onChange`. HTML by default; see `format`.
   * Leave it out (and use `defaultValue`) for an uncontrolled editor.
   */
  value?: WysioValue | null;
  /** Initial content of an uncontrolled editor. */
  defaultValue?: WysioValue | null;
  /** Called with the new value on every change made in the editor. */
  onChange?: (value: WysioValue, editor: Editor) => void;
  /** `html` (default), `markdown` (needs the markdown plugin) or `json` (an object). */
  format?: ContentFormat;
  toolbar?: readonly string[] | false;
  plugins?: readonly (WysioPlugin | string)[];
  locale?: string | Messages;
  placeholder?: string;
  /** Default `true`. Applied without recreating the editor. */
  editable?: boolean;
  /** Id of the editing area, so `<label htmlFor>` names and focuses the editor. */
  id?: string;
  /** Minimum height of the editing area: pixels, or a CSS length such as `'20rem'`. */
  minHeight?: number | string;
  /**
   * Extra attributes for the editing area, e.g. `{ 'aria-invalid': 'true',
   * 'aria-describedby': 'body-error' }`. Applied without recreating the editor.
   */
  attributes?: Record<string, string>;
  /** Any other `createEditor` options. The props above take precedence. */
  options?: EditorOptions;
  /** Class names for the wrapper element (`wysio-react`). */
  className?: string;
  onReady?: (editor: Editor) => void;
  onFocus?: (event: FocusEvent, editor: Editor) => void;
  onBlur?: (event: FocusEvent, editor: Editor) => void;
  onError?: (error: unknown, info: EditorErrorInfo) => void;
}

const valueOf = (editor: Editor, format: ContentFormat): WysioValue =>
  format === 'json' ? (editor.isEmpty ? '' : editor.getJSON()) : editor.serialize(format);

/** Values compared as the editor reports them: null and '' are the same, JSON by content. */
function sameValue(a: WysioValue | null, b: WysioValue | null): boolean {
  if (a == null || a === '') return b == null || b === '';
  if (typeof a === 'object' || typeof b === 'object')
    return JSON.stringify(a) === JSON.stringify(b);
  return a === b;
}

/** Reported values not yet seen back as `value`; more means the parent ignores onChange. */
const MAX_PENDING = 100;

/** A number that only changes when the configuration really changes (see sameConfig). */
function useConfigVersion(config: unknown[]): number {
  const ref = useRef({ config, version: 0 });
  if (!sameConfig(ref.current.config, config)) {
    ref.current = { config, version: ref.current.version + 1 };
  }
  return ref.current.version;
}

function WysioEditorInner(props: WysioEditorProps, ref: ForwardedRef<Editor | null>) {
  const { format = 'html', editable = true } = props;
  const target = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  // Callbacks and the value as of the latest render, for listeners set up once.
  const latest = useRef(props);
  latest.current = props;
  // The content when an editor is torn down, for the next one (config change, StrictMode).
  const kept = useRef<JSONContent | null>(null);
  // Values reported through onChange that haven't come back as `value` yet. React runs
  // effects after paint, so while typing fast a render can carry an older reported value
  // than the editor now has: that is an echo, not an outside change.
  const pending = useRef<WysioValue[]>([]);
  // The `attributes` prop as last applied to the editor.
  const appliedAttributes = useRef<Record<string, string> | undefined>(undefined);

  useImperativeHandle<Editor | null, Editor | null>(ref, () => editor, [editor]);

  const version = useConfigVersion([
    props.toolbar,
    props.plugins,
    props.locale,
    format,
    props.placeholder,
    props.id,
    props.minHeight,
    props.options,
  ]);

  // These are fixed when an editor is created: recreate it, keeping the content, but
  // only for real changes.
  useEffect(() => {
    const p = latest.current;
    const options = p.options ?? {};
    const controlled = p.value !== undefined;
    const content: Content = controlled
      ? (p.value ?? '')
      : (kept.current ?? p.defaultValue ?? options.content ?? '');
    const ed = createEditor(target.current!, {
      ...options,
      content,
      format,
      toolbar: p.toolbar ?? options.toolbar,
      plugins: [...(options.plugins ?? []), ...(p.plugins ?? [])],
      locale: p.locale ?? options.locale,
      placeholder: p.placeholder ?? options.placeholder,
      editable: p.editable ?? true,
      id: p.id ?? options.id,
      minHeight: p.minHeight ?? options.minHeight,
      attributes: { ...options.attributes, ...p.attributes },
    });
    appliedAttributes.current = p.attributes;
    pending.current = [];
    ed.on('change', () => {
      const next = valueOf(ed, format);
      pending.current.push(next);
      if (pending.current.length > MAX_PENDING) pending.current.shift();
      latest.current.onChange?.(next, ed);
    });
    ed.on('focus', (_e, event) => latest.current.onFocus?.(event, ed));
    ed.on('blur', (_e, event) => latest.current.onBlur?.(event, ed));
    ed.on('error', (_e, error, info) => latest.current.onError?.(error, info));
    setEditor(ed);
    p.onReady?.(ed);

    return () => {
      kept.current = ed.getJSON();
      ed.destroy();
      // destroy() leaves the final HTML in the element; the next editor brings its own.
      target.current?.replaceChildren();
      setEditor(null);
    };
    // Only `version`: everything else is read from `latest` when the editor is created.
  }, [version]);

  // Outside changes only: values the editor reported come back here too (possibly an
  // older one than the editor has by now), and setContent for those would reset the
  // cursor and drop what was typed since.
  const { value } = props;
  useEffect(() => {
    if (!editor || value === undefined) return;
    const echo = pending.current.findIndex((v) => sameValue(v, value));
    if (echo >= 0) {
      pending.current.splice(0, echo + 1);
      return;
    }
    pending.current = [];
    if (!sameValue(valueOf(editor, format), value)) editor.setContent(value ?? '');
  }, [editor, value, format]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  const { attributes } = props;
  useEffect(() => {
    if (!editor || sameConfig(appliedAttributes.current, attributes)) return;
    editor.setAttributes(attributeChanges(appliedAttributes.current, attributes));
    appliedAttributes.current = attributes;
  }, [editor, attributes]);

  const className = props.className ? `wysio-react ${props.className}` : 'wysio-react';
  // The editor owns the inner element (it adds the `wysio` class and its own children),
  // so React never re-renders its attributes.
  return createElement('div', { className }, createElement('div', { ref: target }));
}

/**
 * React component around `createEditor`:
 *
 * ```tsx
 * <WysioEditor value={body} onChange={setBody} locale="nl" ref={editorRef} />
 * ```
 *
 * The ref gives the editor instance (null until it is created).
 */
export const WysioEditor = forwardRef(WysioEditorInner);
WysioEditor.displayName = 'WysioEditor';
