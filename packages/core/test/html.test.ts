import { roundTrip } from './helpers';

describe('HTML round-trip', () => {
  it.each([
    ['paragraph', '<p>Hello</p>'],
    ['heading 1', '<h1>Title</h1>'],
    ['heading 2', '<h2>Title</h2>'],
    ['heading 3', '<h3>Title</h3>'],
    ['heading 4', '<h4>Title</h4>'],
    ['bold', '<p><strong>bold</strong></p>'],
    ['italic', '<p><em>italic</em></p>'],
    ['underline', '<p><u>underline</u></p>'],
    ['strike', '<p><s>strike</s></p>'],
    ['inline code', '<p><code>x = 1</code></p>'],
    ['inline code with significant spaces', '<p><code>  if (a)  {\tb }</code></p>'],
    ['link', '<p><a href="https://example.com">link</a></p>'],
    [
      'link in new tab',
      '<p><a href="https://example.com" target="_blank" rel="noopener noreferrer">link</a></p>',
    ],
    ['relative link', '<p><a href="/docs#intro">docs</a></p>'],
    ['mailto link', '<p><a href="mailto:hi@example.com">mail</a></p>'],
    ['bullet list', '<ul><li><p>one</p></li><li><p>two</p></li></ul>'],
    ['ordered list', '<ol><li><p>one</p></li></ol>'],
    ['ordered list with start', '<ol start="3"><li><p>three</p></li></ol>'],
    ['nested list', '<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>'],
    ['blockquote', '<blockquote><p>quote</p></blockquote>'],
    ['hard break', '<p>line<br>break</p>'],
    ['horizontal rule', '<p>a</p><hr><p>b</p>'],
    ['nested marks', '<p><a href="https://x.test"><strong><em>both</em></strong></a></p>'],
    ['escaped text', '<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; more</p>'],
  ])('%s', (_name, html) => {
    expect(roundTrip(html)).toBe(html);
  });

  it('normalises equivalent markup', () => {
    expect(roundTrip('<b>b</b> <i>i</i> <del>d</del> <strike>s</strike>')).toBe(
      '<p><strong>b</strong> <em>i</em> <s>d</s> <s>s</s></p>',
    );
    expect(roundTrip('<h5>five</h5><h6>six</h6>')).toBe('<h4>five</h4><h4>six</h4>');
    expect(roundTrip('<li>bare item</li>')).toBe('<ul><li><p>bare item</p></li></ul>');
  });

  it('reads formatting from inline styles', () => {
    expect(
      roundTrip(
        '<p><span style="font-weight:bold">b</span><span style="font-style:italic">i</span><span style="text-decoration:underline">u</span><span style="text-decoration:line-through">s</span></p>',
      ),
    ).toBe('<p><strong>b</strong><em>i</em><u>u</u><s>s</s></p>');
    // Both decorations in one declaration.
    expect(roundTrip('<p><span style="text-decoration: underline line-through">x</span></p>')).toBe(
      '<p><u><s>x</s></u></p>',
    );
    expect(
      roundTrip('<p><span style="text-decoration-line: line-through underline">x</span></p>'),
    ).toBe('<p><u><s>x</s></u></p>');
  });

  it('keeps inline code text as written, and other marks around it', () => {
    expect(roundTrip('<p>a   b <code>c   d</code></p>')).toBe('<p>a b <code>c   d</code></p>');
    expect(roundTrip('<p><code>line\nbreak</code></p>')).toBe('<p><code>line break</code></p>');
    expect(roundTrip('<p><strong><code>x  y</code></strong></p>')).toBe(
      '<p><strong><code>x  y</code></strong></p>',
    );
    expect(roundTrip('<p><code></code>x</p>')).toBe('<p>x</p>');
  });

  it('ignores the Google Docs <b style="font-weight:normal"> wrapper', () => {
    expect(roundTrip('<b style="font-weight:normal"><p>plain</p></b>')).toBe('<p>plain</p>');
  });

  it('returns an empty string for an empty document', () => {
    expect(roundTrip('')).toBe('');
    expect(roundTrip('<p></p>')).toBe('');
  });
});

describe('HTML sanitising', () => {
  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java&#10;script:alert(1)',
    '&#106;avascript:alert(1)',
    'jav&#x09;ascript:alert(1)',
    'javascript&colon;alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'file:///etc/passwd',
  ])('strips unsafe link %s', (href) => {
    expect(roundTrip(`<p><a href="${href}">click</a></p>`)).toBe('<p>click</p>');
  });

  it('drops disallowed elements but keeps their text', () => {
    expect(roundTrip('<div><span class="x">text</span></div>')).toBe('<p>text</p>');
    expect(roundTrip('<p>a<font color="red">b</font>c</p>')).toBe('<p>abc</p>');
  });

  it('drops dangerous elements entirely', () => {
    const out = roundTrip(
      '<p>ok</p><script>alert(1)</script><style>p{}</style><iframe src="https://evil.test"></iframe><object data="x"></object><img src="javascript:alert(1)" onerror=alert(1)><svg onload=alert(1)></svg>',
    );
    expect(out).toBe('<p>ok</p>');
  });

  it('drops disallowed attributes', () => {
    expect(
      roundTrip(
        '<p class="c" style="color:red" onclick="alert(1)" id="x" data-foo="1">text</p><h1 onmouseover="x()">h</h1>',
      ),
    ).toBe('<p>text</p><h1>h</h1>');
    expect(
      roundTrip(
        '<p><a href="https://x.test" onclick="alert(1)" target="_top" title="t" ping="x">l</a></p>',
      ),
    ).toBe('<p><a href="https://x.test">l</a></p>');
  });

  it('only allows _blank as link target and always adds rel', () => {
    expect(roundTrip('<a href="https://x.test" target="_blank" rel="opener">l</a>')).toBe(
      '<p><a href="https://x.test" target="_blank" rel="noopener noreferrer">l</a></p>',
    );
  });

  it('sanitises the ordered list start attribute', () => {
    expect(roundTrip('<ol start="2&quot; onclick=&quot;x"><li><p>a</p></li></ol>')).toBe(
      '<ol><li><p>a</p></li></ol>',
    );
  });
});
