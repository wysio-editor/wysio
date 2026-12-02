import type { Editor } from '../src';

/** Simulates a paste event the way browsers deliver it to ProseMirror. */
export function paste(
  editor: Editor,
  data: { html?: string; text?: string },
  { shift = false } = {},
) {
  const dom = editor.view.dom;
  if (shift) {
    dom.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Shift', keyCode: 16, shiftKey: true, bubbles: true }),
    );
  }
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) =>
        type === 'text/html' ? (data.html ?? '') : type === 'text/plain' ? (data.text ?? '') : '',
      files: [],
      types: [...(data.html ? ['text/html'] : []), ...(data.text ? ['text/plain'] : [])],
    },
  });
  dom.dispatchEvent(event);
  if (shift) {
    dom.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', keyCode: 16, bubbles: true }));
  }
}
