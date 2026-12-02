import { createEditor, type Editor } from './editor';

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

    connectedCallback(): void {
      if (this.#editor) return;
      const toolbar = this.getAttribute('toolbar');
      const plugins = this.getAttribute('plugins');
      this.#editor = createEditor(this, {
        content: this.#value ?? this.getAttribute('value') ?? '',
        format: this.#format,
        plugins: plugins ? plugins.split(/[\s,]+/).filter(Boolean) : undefined,
        // Without form-associated custom elements (older browsers), submit through a
        // hidden input instead.
        name: this.#formAssociated ? undefined : this.getAttribute('name') || undefined,
        placeholder: this.getAttribute('placeholder') ?? undefined,
        locale: this.getAttribute('locale') ?? undefined,
        ariaLabel: this.getAttribute('aria-label') ?? undefined,
        toolbar:
          toolbar === 'false'
            ? false
            : toolbar
              ? toolbar.split(/[\s,]+/).filter(Boolean)
              : undefined,
        editable: this.#isEditable(),
        onChange: () => {
          this.#syncForm();
          this.dispatchEvent(new Event('change', { bubbles: true }));
        },
      });
      this.#value = null;
      this.#syncForm();
    }

    disconnectedCallback(): void {
      if (!this.#editor) return;
      // Keep the value so the element can be moved in the DOM.
      this.#value = this.#editor.serialize(this.#format);
      this.#editor.destroy();
      this.#editor = null;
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
