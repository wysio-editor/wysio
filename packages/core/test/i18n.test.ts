import { TextSelection } from 'prosemirror-state';
import {
  availableLocales,
  defaultMessages,
  defineWysioElement,
  nl,
  registerLocale,
  uploadImages,
} from '../src';
import { mount } from './helpers';

const label = (el: HTMLElement, item: string) =>
  el.querySelector(`[data-item="${item}"]`)!.getAttribute('aria-label');

describe('locales', () => {
  it('ships Dutch with exactly the English keys and matching placeholders', () => {
    expect(Object.keys(nl).sort()).toEqual(Object.keys(defaultMessages).sort());
    for (const [key, english] of Object.entries(defaultMessages)) {
      const dutch = nl[key as keyof typeof nl];
      expect(dutch.trim(), key).not.toBe('');
      const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(dutch), key).toEqual(placeholders(english));
    }
  });

  it('translates the toolbar, menus and dialogs', () => {
    const { el, editor } = mount({ content: '<p>tekst</p>', locale: 'nl' });
    expect(editor.locale).toBe('nl');
    const toolbar = el.querySelector<HTMLElement>('[role=toolbar]')!;
    expect(toolbar.getAttribute('aria-label')).toBe('Opmaak');
    expect(toolbar.lang).toBe('nl');
    expect(label(el, 'bold')).toBe('Vet');
    expect(el.querySelector<HTMLElement>('[data-item=bold]')!.title).toBe('Vet (Ctrl+B)');
    expect(editor.view.dom.getAttribute('aria-label')).toBe('Teksteditor');
    expect(
      [...el.querySelectorAll('select[data-item=heading] option')].map((o) => o.textContent),
    ).toContain('Kop 2');

    editor.view.dispatch(
      editor.view.state.tr.setSelection(TextSelection.create(editor.view.state.doc, 1, 6)),
    );
    el.querySelector<HTMLButtonElement>('[data-item=link]')!.click();
    const dialog = el.querySelector<HTMLElement>('[role=dialog][aria-label="Link bewerken"]')!;
    expect(dialog.lang).toBe('nl');
    expect(dialog.textContent).toContain('Openen in nieuw tabblad');
    expect(dialog.querySelector('[data-action=cancel]')!.textContent).toBe('Annuleren');
  });

  it('fills placeholders', () => {
    const { el } = mount({ locale: 'nl' });
    el.querySelector<HTMLButtonElement>('[data-item=table]')!.click();
    expect(el.querySelector('[data-rows="2"][data-cols="3"]')!.getAttribute('aria-label')).toBe(
      '2 × 3',
    );
  });

  it('uses {name} in the upload status', () => {
    const { editor } = mount({ locale: 'nl', upload: () => new Promise(() => {}) });
    uploadImages(editor, [new File(['x'], 'kat.png', { type: 'image/png' })]);
    expect(editor.view.dom.querySelector('.wysio-upload')!.getAttribute('aria-label')).toBe(
      'Bezig met uploaden van kat.png',
    );
  });

  it.each(['nl-BE', 'nl_NL', 'NL'])(
    'matches regional and differently written codes: %s',
    (code) => {
      const { el, editor } = mount({ locale: code });
      expect(editor.locale).toBe('nl');
      expect(label(el, 'italic')).toBe('Cursief');
    },
  );

  it('falls back to English for an unknown locale, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { el, editor } = mount({ locale: 'xx' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"xx"'));
    expect(editor.locale).toBe('en');
    expect(label(el, 'bold')).toBe('Bold');
    warn.mockRestore();
  });

  it('accepts a messages object; missing keys fall back to English', () => {
    const { el, editor } = mount({ locale: { bold: 'Fett', toolbar: 'Formatierung' } });
    expect(editor.locale).toBeNull();
    expect(label(el, 'bold')).toBe('Fett');
    expect(label(el, 'italic')).toBe('Italic');
  });

  it('applies `messages` overrides on top of the locale', () => {
    const { el } = mount({ locale: 'nl', messages: { bold: 'Dikgedrukt' } });
    expect(label(el, 'bold')).toBe('Dikgedrukt');
    expect(label(el, 'italic')).toBe('Cursief');
  });

  it('registers more locales, including regional variants', () => {
    registerLocale('de', { bold: 'Fett' });
    registerLocale('pt-BR', { bold: 'Negrito' });
    expect(availableLocales()).toEqual(expect.arrayContaining(['en', 'nl', 'de', 'pt-br']));
    expect(label(mount({ locale: 'de-AT' }).el, 'bold')).toBe('Fett');
    expect(label(mount({ locale: 'pt-BR' }).el, 'bold')).toBe('Negrito');
    expect(label(mount({ locale: 'de' }).el, 'underline')).toBe('Underline');
  });

  it('sets the locale on the web component', () => {
    defineWysioElement();
    document.body.innerHTML = '<wysio-editor locale="nl" toolbar="bold italic"></wysio-editor>';
    const el = document.querySelector('wysio-editor')!;
    expect(label(el, 'bold')).toBe('Vet');
  });
});
