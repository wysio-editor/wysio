import { createEditor, type Editor, type EditorOptions } from './editor';

/** Public shape of the `<wysio-editor>` element. */
export interface WysioEditorElement extends HTMLElement {
  /**
   * Current content, sanitised, in the `format` attribute's format (default HTML).
   * Setting it replaces the content without emitting `change`.
   */
  value: string;
  /** The underlying editor, available while the element is connected. */
  readonly editor: Editor | null;
  readonly form: HTMLFormElement | null;
  readonly name: string;
}

const BOOLEAN_ATTRS = ['readonly', 'disabled'] as const;

function createElementClass(): CustomElementConstructor {
  return class extends HTMLElement implements WysioEditorElement {
    static formAssociated = true;
    static observedAttributes = ['value', 'placeholder', ...BOOLEAN_ATTRS];

    #editor: Editor | null = null;
    #internals: ElementInternals | null = null;
    #value: string | null = null;
    #formDisabled = false;

    constructor() {
      super();
      try {
        this.#internals = this.attachInternals();
      } catch {
        this.#internals = null;
      }
    }

    get editor(): Editor | null {
      return this.#editor;
    }

    /** Content format of `value` and the submitted form value (`format` attribute). */
    get #format(): string {
      return this.getAttribute('format') || 'html';
    }

    /** Whether the browser supports form-associated custom elements. */
    get #formAssociated(): boolean {
      return typeof this.#internals?.setFormValue === 'function';
    }

    get value(): string {
      return this.#editor
        ? this.#editor.serialize(this.#format)
        : (this.#value ?? this.getAttribute('value') ?? '');
    }

    set value(value: string) {
      const text = value == null ? '' : String(value);
      if (this.#editor) this.#editor.setContent(text);
      else this.#value = text;
      this.#syncForm();
    }

    get form(): HTMLFormElement | null {
      return this.#internals?.form ?? this.closest('form');
    }

    get name(): string {
      return this.getAttribute('name') ?? '';
    }

    /** Focuses the editing area (also what a `<label for>` pointing at this element does). */
    override focus(options?: FocusOptions): void {
      if (this.#editor) this.#editor.focus();
      else super.focus(options);
    }

    connectedCallback(): void {
      if (this.#editor) return;
      const toolbar = this.getAttribute('toolbar');
      const plugins = this.getAttribute('plugins');
      const labelText = this.#labelText();
      this.#editor = createEditor(this, {
        ...(labelText ? { ariaLabel: labelText } : {}),
        ...this.#jsonOptions(),
        content: this.#value ?? this.getAttribute('value') ?? '',
        format: this.#format,
        ...(plugins ? { plugins: plugins.split(/[\s,]+/).filter(Boolean) } : {}),
        // Without form-associated custom elements (older browsers), submit through a
        // hidden input instead.
        name: this.#formAssociated ? undefined : this.getAttribute('name') || undefined,
        ...this.#attr('placeholder', 'placeholder'),
        ...this.#attr('locale', 'locale'),
        ...this.#attr('aria-label', 'ariaLabel'),
        ...(toolbar === 'false'
          ? { toolbar: false as const }
          : toolbar
            ? { toolbar: toolbar.split(/[\s,]+/).filter(Boolean) }
            : {}),
        editable: this.#isEditable(),
        onChange: () => {
          this.#syncForm();
          this.dispatchEvent(new Event('change', { bubbles: true }));
        },
      });
      this.#editor.on('error', (_editor, error, info) =>
        this.dispatchEvent(new CustomEvent('error', { detail: { error, info } })),
      );
      this.#value = null;
      this.#syncForm();
      this.addEventListener('click', this.#onClick);
      this.dispatchEvent(new CustomEvent('ready', { detail: { editor: this.#editor } }));
    }

    /** Options from the `options` attribute (JSON), as `data-wysio-options` for autoInit. */
    #jsonOptions(): EditorOptions {
      const json = this.getAttribute('options');
      if (!json) return {};
      try {
        const parsed: unknown = JSON.parse(json);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
          return parsed as EditorOptions;
      } catch {
        // Reported below.
      }
      console.error('[wysio] <wysio-editor options> must be a JSON object:', json);
      return {};
    }

    /** An option from an attribute, only when the attribute is there (so `options` can set it). */
    #attr<K extends keyof EditorOptions>(name: string, option: K): Partial<EditorOptions> {
      const value = this.getAttribute(name);
      return value === null ? {} : { [option]: value };
    }

    /**
     * The text of this element's labels (`<label for>` or a wrapping `<label>`), as the
     * editing area's name. Not `aria-labelledby`: Firefox crashes computing a name through
     * a label that belongs to a form-associated custom element.
     */
    #labelText(): string | undefined {
      const labels = this.#internals?.labels
        ? [...this.#internals.labels]
        : this.id
          ? [...this.ownerDocument.querySelectorAll<HTMLLabelElement>('label')].filter(
              (label) => label.htmlFor === this.id,
            )
          : [];
      const text = labels
        .map((label) => {
          // A wrapping label also contains the editor: only its own text counts.
          const copy = label.cloneNode(true) as HTMLElement;
          copy.querySelectorAll('wysio-editor').forEach((el) => el.remove());
          return copy.textContent?.replace(/\s+/g, ' ').trim() ?? '';
        })
        .filter(Boolean)
        .join(' ');
      return text || undefined;
    }

    /** A click on the element itself (what clicking its label does) focuses the editing area. */
    #onClick = (event: MouseEvent): void => {
      if (event.target === this) this.#editor?.focus();
    };

    disconnectedCallback(): void {
      if (!this.#editor) return;
      // Keep the value so the element can be moved in the DOM.
      this.#value = this.#editor.serialize(this.#format);
      this.#editor.destroy();
      this.#editor = null;
      this.removeEventListener('click', this.#onClick);
      this.innerHTML = '';
    }

    attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
      if (oldValue === newValue || !this.#editor) return;
      if (name === 'value') {
        if ((newValue ?? '') !== this.value) this.value = newValue ?? '';
      } else if ((BOOLEAN_ATTRS as readonly string[]).includes(name)) {
        this.#editor.setEditable(this.#isEditable());
      }
    }

    formResetCallback(): void {
      this.value = this.getAttribute('value') ?? '';
    }

    formDisabledCallback(disabled: boolean): void {
      this.#formDisabled = disabled;
      this.#editor?.setEditable(this.#isEditable());
    }

    formStateRestoreCallback(state: string | null): void {
      if (typeof state === 'string') this.value = state;
    }

    #isEditable(): boolean {
      return !this.#formDisabled && BOOLEAN_ATTRS.every((attr) => !this.hasAttribute(attr));
    }

    #syncForm(): void {
      if (this.#formAssociated) this.#internals!.setFormValue(this.value);
    }
  };
}

/** Registers the `<wysio-editor>` custom element (no-op when already defined or outside a browser). */
export function defineWysioElement(tagName = 'wysio-editor'): void {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  customElements.define(tagName, createElementClass());
}

declare global {
  interface HTMLElementTagNameMap {
    'wysio-editor': WysioEditorElement;
  }
}
