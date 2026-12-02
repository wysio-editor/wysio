import { sanitizeUrl } from '../src';
import { normalizeUserUrl } from '../src/url';

describe('sanitizeUrl', () => {
  it.each([
    'https://a.test',
    'http://a.test/x?y#z',
    'mailto:a@b.test',
    'tel:+3212345',
    '/path',
    '#frag',
    '?q=1',
    '//cdn.test/x',
    'page.html',
    'a/b:c',
  ])('allows %s', (url) => expect(sanitizeUrl(url)).toBe(url));

  it.each([
    'javascript:alert(1)',
    ' JAVASCRIPT:x',
    'java\nscript:x',
    '\u0001javascript:x',
    'data:text/html,x',
    'vbscript:x',
    'ftp://x',
    'foo:bar',
    '',
    '   ',
    null,
    42,
  ])('rejects %j', (url) => expect(sanitizeUrl(url)).toBeNull());
});

describe('normalizeUserUrl', () => {
  it.each([
    ['example.com', 'https://example.com'],
    ['www.example.com/path', 'https://www.example.com/path'],
    ['me@example.com', 'mailto:me@example.com'],
    ['https://example.com', 'https://example.com'],
    ['/relative', '/relative'],
    ['#top', '#top'],
  ])('%s -> %s', (input, expected) => expect(normalizeUserUrl(input)).toBe(expected));

  it.each(['javascript:alert(1)', 'not a url', '', 'https://'])('rejects %j', (input) =>
    expect(normalizeUserUrl(input)).toBeNull(),
  );
});
