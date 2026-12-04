import {
  defineComponent,
  h,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
  type PropType,
} from 'vue';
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
 * everything else (functions, plugin objects, …) by identity. Templates create new
 * arrays and objects on every render (`:toolbar="['bold']"`), which must not count
 * as a change.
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

/** v-model value: a string in `format`, or a ProseMirror JSON object when `format` is `json`. */
export type WysioModelValue = string | JSONContent;

/**
 * Vue 3 component around `createEditor`:
 *
 * ```vue
 * <WysioEditor v-model="body" format="html" :toolbar="toolbar" locale="nl" @ready="onReady" />
 * ```
 */
export const WysioEditor = defineComponent({
  name: 'WysioEditor',
  props: {
    /** The content. HTML by default; see `format`. */
    modelValue: {
      type: [String, Object] as PropType<WysioModelValue | null>,
      default: '',
    },
    /** `html` (default), `markdown` (needs the markdown plugin) or `json` (an object). */
    format: { type: String as PropType<ContentFormat>, default: 'html' },
    toolbar: {
      type: [Array, Boolean] as PropType<readonly string[] | false>,
      default: undefined,
    },
    plugins: {
      type: Array as PropType<readonly (WysioPlugin | string)[]>,
      default: undefined,
    },
    locale: { type: [String, Object] as PropType<string | Messages>, default: undefined },
    placeholder: { type: String, default: undefined },
    editable: { type: Boolean, default: true },
    /** Id of the editing area, so `<label for="…">` names and focuses the editor. */
    id: { type: String, default: undefined },
    /** Minimum height of the editing area: pixels, or a CSS length such as `'20rem'`. */
    minHeight: { type: [Number, String] as PropType<number | string>, default: undefined },
    /**
     * Extra attributes for the editing area, e.g. `{ 'aria-invalid': 'true',
     * 'aria-describedby': 'body-error' }`. Applied without recreating the editor.
     */
    attributes: { type: Object as PropType<Record<string, string>>, default: undefined },
    /** Any other `createEditor` options. Props above take precedence. */
    options: { type: Object as PropType<EditorOptions>, default: () => ({}) },
  },
  emits: {
    'update:modelValue': (_value: WysioModelValue) => true,
    focus: (_event: FocusEvent) => true,
    blur: (_event: FocusEvent) => true,
    ready: (_editor: Editor) => true,
    error: (_error: unknown, _info: EditorErrorInfo) => true,
  },
  setup(props, { emit, expose }) {
    const root = ref<HTMLElement>();
    const editor = shallowRef<Editor | null>(null);

    const valueOf = (ed: Editor): WysioModelValue =>
      props.format === 'json' ? (ed.isEmpty ? '' : ed.getJSON()) : ed.serialize(props.format);

    /** Whether `value` is what the editor already contains (so setContent would only move the cursor). */
    const isCurrent = (ed: Editor, value: WysioModelValue | null): boolean => {
      const current = valueOf(ed);
      if (value == null || value === '') return current === '';
      if (typeof value === 'object' || typeof current === 'object') {
        return JSON.stringify(value) === JSON.stringify(current);
      }
      return value === current;
    };

    function mount(content: Content): void {
      if (!root.value) return;
      const ed = createEditor(root.value, {
        ...props.options,
        content,
        format: props.format,
        toolbar: props.toolbar ?? props.options.toolbar,
        plugins: [...(props.options.plugins ?? []), ...(props.plugins ?? [])],
        locale: props.locale ?? props.options.locale,
        placeholder: props.placeholder ?? props.options.placeholder,
        editable: props.editable,
        id: props.id ?? props.options.id,
        minHeight: props.minHeight ?? props.options.minHeight,
        attributes: { ...props.options.attributes, ...props.attributes },
      });
      ed.on('change', () => emit('update:modelValue', valueOf(ed)));
      ed.on('focus', (_e, event) => emit('focus', event));
      ed.on('blur', (_e, event) => emit('blur', event));
      ed.on('error', (_e, error, info) => emit('error', error, info));
      editor.value = ed;
      emit('ready', ed);
    }

    onMounted(() => mount(props.modelValue));

    onBeforeUnmount(() => {
      editor.value?.destroy();
      editor.value = null;
    });

    // Outside changes only: the value the editor just emitted comes back here too, and
    // calling setContent for it would reset the cursor while typing.
    watch(
      () => props.modelValue,
      (value) => {
        const ed = editor.value;
        if (ed && !isCurrent(ed, value)) ed.setContent(value ?? '');
      },
      { deep: true },
    );

    watch(
      () => props.editable,
      (editable) => editor.value?.setEditable(editable),
    );

    watch(
      () => props.attributes,
      (next, previous) => {
        if (!editor.value || sameConfig(next, previous)) return;
        editor.value.setAttributes(attributeChanges(previous, next));
      },
      { deep: true },
    );

    // These are fixed when an editor is created: recreate it, keeping the content, but
    // only for real changes. Templates pass new arrays/objects on every render.
    watch(
      () => [
        props.toolbar,
        props.plugins,
        props.locale,
        props.format,
        props.placeholder,
        props.id,
        props.minHeight,
        props.options,
      ],
      (next, previous) => {
        const ed = editor.value;
        if (!ed || sameConfig(next, previous)) return;
        const content = ed.getJSON();
        ed.destroy();
        mount(content);
      },
    );

    expose({ editor });

    return () => h('div', { ref: root, class: 'wysio-vue' });
  },
});
