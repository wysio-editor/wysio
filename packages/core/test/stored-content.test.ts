import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createEditor, type JSONContent } from '../src';

/**
 * The stored-content contract (API.md): content written by 1.0 must load and save
 * unchanged in every 1.x. This document uses every node, mark, attribute and class the
 * editor writes. If this test fails, the change breaks stored content: that needs a
 * major version, not a fixture update.
 */
const dir = join(process.cwd(), 'test/fixtures/stored');
const html = readFileSync(join(dir, '1.0.html'), 'utf8').trim();
const jsonFile = join(dir, '1.0.json');

const editor = (content: string | JSONContent) => {
  const el = document.createElement('div');
  document.body.appendChild(el);
  return createEditor(el, { content, toolbar: false });
};

describe('stored content (1.0 contract)', () => {
  it('keeps 1.0 HTML byte for byte', () => {
    expect(editor(html).getHTML()).toBe(html);
  });

  it('reads 1.0 HTML into the 1.0 JSON document', () => {
    const json = editor(html).getJSON();
    if (process.env.WYSIO_WRITE_FIXTURES)
      writeFileSync(jsonFile, JSON.stringify(json, null, 2) + '\n');
    expect(json).toEqual(JSON.parse(readFileSync(jsonFile, 'utf8')));
  });

  it('keeps 1.0 JSON, and writes the 1.0 HTML for it', () => {
    const json = JSON.parse(readFileSync(jsonFile, 'utf8')) as JSONContent;
    const ed = editor(json);
    expect(ed.getJSON()).toEqual(json);
    expect(ed.getHTML()).toBe(html);
  });
});
