import type { JSONContent } from '../src';
import { mount } from './helpers';

describe('JSON', () => {
  const doc: JSONContent = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2, align: 'center' },
        content: [{ type: 'text', text: 'Title' }],
      },
      {
        type: 'paragraph',
        attrs: { align: 'right' },
        content: [
          { type: 'text', text: 'Hello ' },
          { type: 'text', marks: [{ type: 'bold' }, { type: 'italic' }], text: 'world' },
          { type: 'hard_break' },
          {
            type: 'text',
            marks: [{ type: 'link', attrs: { href: 'https://example.com', target: '_blank' } }],
            text: 'link',
          },
        ],
      },
      {
        type: 'ordered_list',
        attrs: { start: 2 },
        content: [
          {
            type: 'list_item',
            content: [
              {
                type: 'paragraph',
                attrs: { align: null },
                content: [{ type: 'text', text: 'item' }],
              },
            ],
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: 'q' }] },
        ],
      },
      { type: 'horizontal_rule' },
      {
        type: 'paragraph',
        attrs: { align: null },
        content: [{ type: 'text', marks: [{ type: 'code' }], text: 'x' }],
      },
    ],
  };

  it('round-trips a document', () => {
    const { editor } = mount({ content: doc });
    expect(editor.getJSON()).toEqual(doc);
  });

  it('round-trips HTML -> JSON -> HTML', () => {
    const { editor } = mount({ content: doc });
    const html = editor.getHTML();
    const second = mount({ content: html }).editor;
    expect(second.getJSON()).toEqual(doc);
    expect(second.getHTML()).toBe(html);
  });

  it('strips unsafe links from JSON input', () => {
    const { editor } = mount({
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
                text: 'x',
              },
            ],
          },
        ],
      },
    });
    expect(editor.getHTML()).toBe('<p>x</p>');
    expect(JSON.stringify(editor.getJSON())).not.toContain('javascript');
  });

  it('rejects invalid attributes and unknown node types', () => {
    expect(() =>
      mount({
        content: { type: 'doc', content: [{ type: 'heading', attrs: { level: '1 onclick=x' } }] },
      }),
    ).toThrow();
    expect(() => mount({ content: { type: 'doc', content: [{ type: 'script' }] } })).toThrow();
  });
});
