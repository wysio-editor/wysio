import type { Node as PMNode, NodeSpec, Schema } from 'prosemirror-model';
import { TextSelection, type Command, type EditorState } from 'prosemirror-state';
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  deleteTable,
  goToNextCell,
  isInTable,
  tableEditing,
} from 'prosemirror-tables';
import { findAncestor } from '../commands';
import type { Editor } from '../editor';
import { icons } from '../icons';
import { definePlugin, type ToolbarButton } from '../plugin';
import { createForm, getPopover, Popover, query } from '../ui/popover';

export const MAX_TABLE_SIZE = 10;
const MAX_SPAN = 50;

const toSpan = (value: unknown): number => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= MAX_SPAN ? n : 1;
};

const spanAttrs = {
  colspan: { default: 1, validate: 'number' },
  rowspan: { default: 1, validate: 'number' },
  // Used by prosemirror-tables; never read from or written to HTML (resizing is not free).
  colwidth: { default: null },
};

function cellSpec(tag: 'td' | 'th', tableRole: 'cell' | 'header_cell'): NodeSpec {
  return {
    content: 'block+',
    attrs: spanAttrs,
    tableRole,
    isolating: true,
    parseDOM: [
      {
        tag,
        getAttrs: (dom) => {
          const el = dom as HTMLElement;
          return {
            colspan: toSpan(el.getAttribute('colspan') ?? 1),
            rowspan: toSpan(el.getAttribute('rowspan') ?? 1),
          };
        },
      },
    ],
    toDOM: (node) => {
      const attrs: Record<string, string> = {};
      const colspan = toSpan(node.attrs.colspan);
      const rowspan = toSpan(node.attrs.rowspan);
      if (colspan !== 1) attrs.colspan = String(colspan);
      if (rowspan !== 1) attrs.rowspan = String(rowspan);
      return [tag, attrs, 0];
    },
  };
}

/** Builds a `rows` × `cols` table; the first row uses header cells when `header` is set. */
export function createTable(schema: Schema, rows: number, cols: number, header = true): PMNode {
  const { table, table_row: row, table_cell: cell, table_header: th } = schema.nodes;
  if (!table || !row || !cell || !th) throw new Error('[wysio] The table plugin is not enabled.');
  const clamp = (n: number) => Math.min(MAX_TABLE_SIZE, Math.max(1, Math.trunc(n) || 1));
  return table.create(
    null,
    Array.from({ length: clamp(rows) }, (_, r) =>
      row.create(
        null,
        Array.from({ length: clamp(cols) }, () => (header && r === 0 ? th : cell).createAndFill()!),
      ),
    ),
  );
}

/** Inserts a table at the selection and puts the cursor in its first cell. */
export function insertTable(rows: number, cols: number, header = true): Command {
  return (state, dispatch) => {
    if (!state.schema.nodes.table || isInTable(state)) return false;
    const table = createTable(state.schema, rows, cols, header);
    const { $from } = state.selection;
    let allowed = false;
    for (let depth = $from.depth; depth >= 0 && !allowed; depth--) {
      const index = $from.index(depth);
      allowed = $from.node(depth).canReplaceWith(index, index, table.type);
    }
    if (!allowed) return false;
    if (dispatch) {
      const tr = state.tr.replaceSelectionWith(table);
      let tablePos = -1;
      tr.doc.descendants((node, pos) => {
        if (node === table) tablePos = pos;
        return tablePos === -1;
      });
      // table > row > cell > paragraph: the first text position is 4 positions in.
      if (tablePos !== -1) tr.setSelection(TextSelection.near(tr.doc.resolve(tablePos + 4)));
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}

/** Turns the table's first row into header cells, or back into normal cells. */
export const toggleHeaderRow: Command = (state, dispatch) => {
  const { table, table_cell: td, table_header: th } = state.schema.nodes;
  const found = table && td && th ? findAncestor(state, [table]) : null;
  const row = found?.node.firstChild;
  if (!found || !row || !td || !th) return false;
  if (dispatch) {
    const toHeader = row.content.content.some((cell) => cell.type !== th);
    const tr = state.tr;
    // Positions: table open (+1), row open (+1), then each cell.
    row.forEach((cell, offset) => {
      tr.setNodeMarkup(found.pos + 2 + offset, toHeader ? th : td, cell.attrs);
    });
    dispatch(tr);
  }
  return true;
};

/** Tab: next cell; in the last cell, add a row first (like TinyMCE). */
const nextCell: Command = (state, dispatch, view) => {
  if (!isInTable(state)) return false;
  if (goToNextCell(1)(state, dispatch, view)) return true;
  if (!dispatch || !view) return addRowAfter(state);
  addRowAfter(state, dispatch);
  return goToNextCell(1)(view.state, dispatch, view);
};

interface TableAction {
  name: string;
  label: string;
  command: Command;
  icon: string;
}

function tableActions(editor: Editor): TableAction[] {
  return [
    {
      name: 'tableAddRowBefore',
      label: 'table.addRowBefore',
      command: addRowBefore,
      icon: icons.tableRowBefore,
    },
    {
      name: 'tableAddRowAfter',
      label: 'table.addRowAfter',
      command: addRowAfter,
      icon: icons.tableRowAfter,
    },
    {
      name: 'tableAddColumnBefore',
      label: 'table.addColumnBefore',
      command: addColumnBefore,
      icon: icons.tableColumnBefore,
    },
    {
      name: 'tableAddColumnAfter',
      label: 'table.addColumnAfter',
      command: addColumnAfter,
      icon: icons.tableColumnAfter,
    },
    {
      name: 'tableDeleteRow',
      label: 'table.deleteRow',
      command: deleteRow,
      icon: icons.tableDeleteRow,
    },
    {
      name: 'tableDeleteColumn',
      label: 'table.deleteColumn',
      command: deleteColumn,
      icon: icons.tableDeleteColumn,
    },
    {
      name: 'tableToggleHeaderRow',
      label: 'table.toggleHeaderRow',
      command: toggleHeaderRow,
      icon: icons.tableHeaderRow,
    },
    { name: 'tableDelete', label: 'table.delete', command: deleteTable, icon: icons.tableDelete },
  ].map((a) => ({ ...a, label: editor.t(a.label) }));
}

// --- Popover: size picker when outside a table, actions when inside ---------

/** Opens the table popover: a size picker, or the table actions when the cursor is in a table. */
export function openTableMenu(editor: Editor): void {
  if (!editor.isEditable || !editor.schema.nodes.table) return;
  getPopover(editor, 'table', () => new TablePopover(editor)).open();
}

class TablePopover extends Popover {
  private picker: HTMLElement;
  private actions: HTMLElement;
  private cells: HTMLButtonElement[] = [];
  private size: HTMLElement;
  private header: HTMLInputElement;
  private actionButtons: { button: HTMLButtonElement; action: TableAction }[] = [];

  constructor(editor: Editor) {
    super(editor, editor.t('table'));
    const doc = editor.dom.ownerDocument;
    this.dom.classList.add('wysio-popover-table');

    const form = createForm(
      doc,
      this.uid,
      `<div class="wysio-table-picker">
        <div class="wysio-table-grid" role="group"></div>
        <p class="wysio-table-size" aria-live="polite"></p>
        <label class="wysio-check"><input type="checkbox" name="header" checked> <span></span></label>
      </div>
      <div class="wysio-table-actions"></div>`,
    );
    this.picker = query(form, '.wysio-table-picker');
    this.actions = query(form, '.wysio-table-actions');
    this.size = query(form, '.wysio-table-size');
    this.header = query(form, 'input[name=header]');
    query(form, '.wysio-check span').textContent = editor.t('table.header');

    const grid = query<HTMLElement>(form, '.wysio-table-grid');
    grid.setAttribute('aria-label', editor.t('table.size'));
    for (let r = 1; r <= MAX_TABLE_SIZE; r++) {
      for (let c = 1; c <= MAX_TABLE_SIZE; c++) {
        const cell = doc.createElement('button');
        cell.type = 'button';
        cell.className = 'wysio-table-cell';
        cell.tabIndex = -1;
        cell.dataset.rows = String(r);
        cell.dataset.cols = String(c);
        cell.setAttribute('aria-label', this.sizeLabel(r, c));
        cell.addEventListener('mouseenter', () => this.highlight(r, c));
        cell.addEventListener('focus', () => this.highlight(r, c));
        cell.addEventListener('click', () => this.insert(r, c));
        grid.appendChild(cell);
        this.cells.push(cell);
      }
    }
    grid.addEventListener('keydown', this.onGridKey);

    for (const action of tableActions(editor)) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'wysio-menu-item';
      button.dataset.action = action.name;
      button.innerHTML = action.icon;
      button.append(doc.createTextNode(action.label));
      button.addEventListener('click', () => {
        this.close(false);
        this.editor.exec(action.command);
      });
      this.actions.appendChild(button);
      this.actionButtons.push({ button, action });
    }
    this.actions.addEventListener('keydown', this.onActionsKey);
    this.dom.appendChild(form);
  }

  open(): void {
    const { state } = this.editor.view;
    const inTable = isInTable(state);
    this.picker.hidden = inTable;
    this.actions.hidden = !inTable;
    this.dom.setAttribute('aria-label', this.editor.t(inTable ? 'table' : 'table.insert'));
    if (inTable) {
      for (const { button, action } of this.actionButtons) button.disabled = !action.command(state);
      const first = this.actionButtons.find((b) => !b.button.disabled)?.button;
      this.show(state.selection.from, first ?? this.actions);
    } else {
      this.highlight(1, 1);
      this.show(state.selection.from, this.cell(1, 1)!);
    }
  }

  private sizeLabel(rows: number, cols: number): string {
    return this.editor
      .t('table.cells')
      .replace('{rows}', String(rows))
      .replace('{cols}', String(cols));
  }

  private cell(rows: number, cols: number): HTMLButtonElement | undefined {
    return this.cells[(rows - 1) * MAX_TABLE_SIZE + (cols - 1)];
  }

  private highlight(rows: number, cols: number): void {
    for (const cell of this.cells) {
      const on = Number(cell.dataset.rows) <= rows && Number(cell.dataset.cols) <= cols;
      cell.classList.toggle('wysio-active', on);
      cell.tabIndex =
        Number(cell.dataset.rows) === rows && Number(cell.dataset.cols) === cols ? 0 : -1;
    }
    this.size.textContent = this.sizeLabel(rows, cols);
  }

  private insert(rows: number, cols: number): void {
    this.close(false);
    this.editor.exec(insertTable(rows, cols, this.header.checked));
  }

  private onGridKey = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement;
    let rows = Number(target.dataset.rows);
    let cols = Number(target.dataset.cols);
    if (!rows || !cols) return;
    if (e.key === 'ArrowRight') cols++;
    else if (e.key === 'ArrowLeft') cols--;
    else if (e.key === 'ArrowDown') rows++;
    else if (e.key === 'ArrowUp') rows--;
    else if (e.key === 'Home') cols = 1;
    else if (e.key === 'End') cols = MAX_TABLE_SIZE;
    else return;
    e.preventDefault();
    rows = Math.min(MAX_TABLE_SIZE, Math.max(1, rows));
    cols = Math.min(MAX_TABLE_SIZE, Math.max(1, cols));
    this.cell(rows, cols)?.focus();
  };

  private onActionsKey = (e: KeyboardEvent) => {
    const buttons = this.actionButtons.map((b) => b.button).filter((b) => !b.disabled);
    const index = buttons.indexOf(e.target as HTMLButtonElement);
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (index + 1) % buttons.length;
    else if (e.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = buttons.length - 1;
    if (next === null) return;
    e.preventDefault();
    buttons[next]?.focus();
  };
}

// --- Plugin -------------------------------------------------------------------

const inTableOnly = (command: Command) => (state: EditorState) =>
  isInTable(state) && command(state);

export const table = definePlugin({
  name: 'table',
  schema: {
    nodes: {
      table: {
        content: 'table_row+',
        tableRole: 'table',
        isolating: true,
        group: 'block',
        parseDOM: [{ tag: 'table' }],
        toDOM: () => ['table', ['tbody', 0]],
      },
      table_row: {
        content: '(table_cell | table_header)*',
        tableRole: 'row',
        parseDOM: [{ tag: 'tr' }],
        toDOM: () => ['tr', 0],
      },
      table_cell: cellSpec('td', 'cell'),
      table_header: cellSpec('th', 'header_cell'),
    },
  },
  keymap: () => ({
    Tab: nextCell,
    'Shift-Tab': goToNextCell(-1),
  }),
  prosemirrorPlugins: () => [tableEditing()],
  toolbarItems: ({ editor }) => {
    const items: Record<string, ToolbarButton> = {
      table: {
        label: editor.t('table'),
        icon: icons.table,
        run: openTableMenu,
        isActive: (state) => isInTable(state),
        isEnabled: (state) => isInTable(state) || insertTable(1, 1)(state),
      },
    };
    for (const action of tableActions(editor)) {
      items[action.name] = {
        label: action.label,
        icon: action.icon,
        command: action.command,
        isEnabled: inTableOnly(action.command),
      };
    }
    return items;
  },
});
