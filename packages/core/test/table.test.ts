import { GapCursor } from 'prosemirror-gapcursor';
import { TextSelection } from 'prosemirror-state';
import { createTable, insertTable } from '../src';
import { mount, roundTrip } from './helpers';

type TestEditor = ReturnType<typeof mount>['editor'];

/** Places the cursor at the start (or end) of the first textblock whose text is `text`. */
function cursorIn(editor: TestEditor, text: string, atEnd = false) {
  let target = -1;
  editor.view.state.doc.descendants((node, pos) => {
    if (target === -1 && node.isTextblock && node.textContent === text) {
      target = pos + 1 + (atEnd ? node.content.size : 0);
    }
    return target === -1;
  });
  if (target === -1) throw new Error(`No textblock "${text}"`);
  const { state } = editor.view;
  editor.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, target)));
}

const key = (editor: TestEditor, k: string, shiftKey = false) =>
  editor.view.someProp('handleKeyDown', (f) =>
    f(editor.view, new KeyboardEvent('keydown', { key: k, shiftKey })),
  );

const TABLE =
  '<table><tbody><tr><th><p>H1</p></th><th><p>H2</p></th></tr><tr><td><p>a</p></td><td><p>b</p></td></tr></tbody></table>';

describe('table HTML', () => {
  it('round-trips a table with a header row', () => {
    expect(roundTrip(TABLE)).toBe(TABLE);
  });

  it('normalises tables without tbody or paragraphs', () => {
    expect(
      roundTrip(
        '<table><thead><tr><th>H1</th><th>H2</th></tr></thead><tr><td>a</td><td>b</td></tr></table>',
      ),
    ).toBe(TABLE);
  });

  it('keeps rich content in cells', () => {
    const html =
      '<table><tbody><tr><td><p><strong>b</strong></p><ul><li><p>x</p></li></ul></td></tr></tbody></table>';
    expect(roundTrip(html)).toBe(html);
  });

  it('keeps valid colspan and rowspan', () => {
    const html =
      '<table><tbody><tr><td colspan="2"><p>a</p></td></tr><tr><td rowspan="2"><p>b</p></td><td><p>c</p></td></tr><tr><td><p>d</p></td></tr></tbody></table>';
    expect(roundTrip(html)).toBe(html);
  });

  it.each(['abc', '0', '-1', '1.5', '1000000'])('drops invalid colspan %j', (span) => {
    expect(roundTrip(`<table><tr><td colspan="${span}">a</td></tr></table>`)).toBe(
      '<table><tbody><tr><td><p>a</p></td></tr></tbody></table>',
    );
  });

  it('drops styles, classes, widths and other attributes', () => {
    expect(
      roundTrip(
        '<table class="x" style="width:100%" border="1" onclick="x()"><colgroup><col width="50"></colgroup><tr style="color:red"><td data-colwidth="80" width="80" bgcolor="red" class="c">a</td></tr></table>',
      ),
    ).toBe('<table><tbody><tr><td><p>a</p></td></tr></tbody></table>');
  });

  it('degrades to paragraphs when the table plugin is removed', () => {
    const { editor } = mount({ content: TABLE, removePlugins: ['table'] });
    expect(editor.getHTML()).toBe('<p>H1</p><p>H2</p><p>a</p><p>b</p>');
  });
});

describe('table commands', () => {
  it('creates tables with and without a header row, clamped to 10 x 10', () => {
    const { editor } = mount();
    const withHeader = createTable(editor.schema, 2, 3);
    expect(withHeader.childCount).toBe(2);
    expect(withHeader.firstChild!.childCount).toBe(3);
    expect(withHeader.firstChild!.firstChild!.type.name).toBe('table_header');
    expect(createTable(editor.schema, 1, 1, false).firstChild!.firstChild!.type.name).toBe(
      'table_cell',
    );
    const big = createTable(editor.schema, 50, 50);
    expect(big.childCount).toBe(10);
    expect(big.firstChild!.childCount).toBe(10);
  });

  it('inserts a table and puts the cursor in the first cell', () => {
    const { editor } = mount({ content: '<p>before</p>' });
    cursorIn(editor, 'before', true);
    expect(editor.exec(insertTable(2, 2, false))).toBe(true);
    editor.view.dispatch(editor.view.state.tr.insertText('x'));
    expect(editor.getHTML()).toBe(
      '<p>before</p><table><tbody><tr><td><p>x</p></td><td><p></p></td></tr><tr><td><p></p></td><td><p></p></td></tr></tbody></table>',
    );
  });

  it('does not nest tables', () => {
    const { editor } = mount({ content: TABLE });
    cursorIn(editor, 'a');
    expect(insertTable(2, 2)(editor.view.state)).toBe(false);
  });

  it('moves between cells with Tab and Shift-Tab, selecting the cell content', () => {
    const { editor } = mount({ content: TABLE });
    cursorIn(editor, 'H2');
    key(editor, 'Tab');
    editor.view.dispatch(editor.view.state.tr.insertText('!'));
    key(editor, 'Tab', true);
    editor.view.dispatch(editor.view.state.tr.insertText('?'));
    const html = editor.getHTML();
    expect(html).toContain('<td><p>!</p></td>');
    expect(html).toContain('<th><p>?</p></th>');
  });

  it('adds a row when pressing Tab in the last cell', () => {
    const { editor } = mount({ content: TABLE });
    cursorIn(editor, 'b');
    key(editor, 'Tab');
    editor.view.dispatch(editor.view.state.tr.insertText('new'));
    expect(editor.getHTML()).toBe(
      '<table><tbody><tr><th><p>H1</p></th><th><p>H2</p></th></tr><tr><td><p>a</p></td><td><p>b</p></td></tr><tr><td><p>new</p></td><td><p></p></td></tr></tbody></table>',
    );
  });

  it('leaves Tab alone outside tables', () => {
    const { editor } = mount({ content: '<p>x</p>' });
    cursorIn(editor, 'x');
    expect(key(editor, 'Tab')).toBeFalsy();
  });
});

describe('table toolbar', () => {
  const tableButton = (el: HTMLElement) =>
    el.querySelector<HTMLButtonElement>('[data-item=table]')!;
  const popover = (el: HTMLElement) => el.querySelector<HTMLElement>('.wysio-popover-table')!;

  it('inserts a table from the size picker', () => {
    const { el, editor } = mount({ content: '<p>x</p>' });
    cursorIn(editor, 'x');
    tableButton(el).click();
    const pop = popover(el);
    expect(pop.hidden).toBe(false);
    expect(pop.getAttribute('aria-label')).toBe('Insert table');
    expect(pop.querySelector<HTMLElement>('.wysio-table-actions')!.hidden).toBe(true);
    pop.querySelector<HTMLButtonElement>('[data-rows="2"][data-cols="3"]')!.click();
    expect(pop.hidden).toBe(true);
    const html = editor.getHTML();
    expect(html.match(/<tr>/g)).toHaveLength(2);
    expect(html.match(/<th>/g)).toHaveLength(3);
  });

  it('inserts without header row when unchecked', () => {
    const { el, editor } = mount();
    tableButton(el).click();
    const pop = popover(el);
    pop.querySelector<HTMLInputElement>('input[name=header]')!.checked = false;
    pop.querySelector<HTMLButtonElement>('[data-rows="1"][data-cols="1"]')!.click();
    expect(editor.getHTML()).toBe('<table><tbody><tr><td><p></p></td></tr></tbody></table>');
  });

  it('moves through the size grid with the keyboard', () => {
    const { el } = mount();
    tableButton(el).click();
    const pop = popover(el);
    const first = pop.querySelector<HTMLButtonElement>('[data-rows="1"][data-cols="1"]')!;
    expect(document.activeElement).toBe(first);
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    (document.activeElement as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect((document.activeElement as HTMLElement).dataset).toMatchObject({ rows: '2', cols: '2' });
    expect(pop.querySelector('.wysio-table-size')!.textContent).toBe('2 × 2');
    expect(pop.querySelectorAll('.wysio-table-cell.wysio-active')).toHaveLength(4);
  });

  it('shows table actions when the cursor is in a table', () => {
    const { el, editor } = mount({ content: TABLE });
    cursorIn(editor, 'a');
    expect(tableButton(el).getAttribute('aria-pressed')).toBe('true');
    tableButton(el).click();
    const pop = popover(el);
    expect(pop.querySelector<HTMLElement>('.wysio-table-picker')!.hidden).toBe(true);
    pop.querySelector<HTMLButtonElement>('[data-action=tableAddRowAfter]')!.click();
    expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);

    cursorIn(editor, 'a');
    tableButton(el).click();
    // Toggles the table's first row, wherever the cursor is.
    pop.querySelector<HTMLButtonElement>('[data-action=tableToggleHeaderRow]')!.click();
    expect(editor.getHTML()).not.toContain('<th>');
    cursorIn(editor, 'b');
    tableButton(el).click();
    pop.querySelector<HTMLButtonElement>('[data-action=tableToggleHeaderRow]')!.click();
    expect(editor.getHTML()).toMatch(
      /^<table><tbody><tr><th><p>H1<\/p><\/th><th><p>H2<\/p><\/th><\/tr><tr><td>/,
    );

    cursorIn(editor, 'a');
    tableButton(el).click();
    pop.querySelector<HTMLButtonElement>('[data-action=tableDelete]')!.click();
    expect(editor.getHTML()).toBe('');
  });

  it('offers individual table actions as toolbar items, enabled only in tables', () => {
    const { el, editor } = mount({
      content: `<p>x</p>${TABLE}`,
      toolbar: ['tableAddColumnAfter', 'tableDeleteRow'],
    });
    const addColumn = el.querySelector<HTMLButtonElement>('[data-item=tableAddColumnAfter]')!;
    cursorIn(editor, 'x');
    expect(addColumn.getAttribute('aria-disabled')).toBe('true');
    cursorIn(editor, 'a');
    expect(addColumn.getAttribute('aria-disabled')).toBe('false');
    addColumn.click();
    expect(editor.getHTML().match(/<td>/g)).toHaveLength(3);
  });
});

describe('gap cursor', () => {
  it('can reach the position after a table at the end of the document', () => {
    const { editor } = mount({ content: TABLE });
    cursorIn(editor, 'b', true);
    // ArrowRight at the end of the last cell moves to the gap after the table.
    key(editor, 'ArrowRight');
    expect(editor.view.state.selection).toBeInstanceOf(GapCursor);
    editor.view.dispatch(editor.view.state.tr.insertText('after'));
    expect(editor.getHTML()).toBe(`${TABLE}<p>after</p>`);
  });
});
