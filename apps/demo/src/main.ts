import { createEditor, defineWysioElement, version } from 'wysio';
import 'wysio/style.css';
import './demo.css';

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};

$('#version').textContent = `v${version}`;

const initial = `<h2>Welcome to Wysio</h2>
<p>A <strong>ProseMirror</strong>-based editor with <em>clean</em>, <u>sanitised</u> output. Try <code>Ctrl+B</code>, or type <code># </code>, <code>- </code>, <code>1. </code> or <code>&gt; </code> at the start of a line.</p>
<ul><li><p>Lists</p></li><li><p>Links: <a href="https://www.wysio-editor.com">wysio-editor.com</a></p></li></ul>
<blockquote><p>Quotes, too.</p></blockquote>`;

const editor = createEditor($('#editor'), {
  content: initial,
  placeholder: 'Start writing…',
  onChange: render,
});

function render() {
  $('#html-output').textContent = editor.getHTML();
  $('#json-output').textContent = JSON.stringify(editor.getJSON(), null, 2);
}
render();

// Exposed for debugging and e2e tests.
Object.assign(window, { editor });

const dark = $<HTMLInputElement>('#dark-mode');
const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
const setTheme = (on: boolean) => (document.documentElement.dataset.theme = on ? 'dark' : 'light');
dark.checked = prefersDark;
setTheme(prefersDark);
dark.addEventListener('change', () => setTheme(dark.checked));

defineWysioElement();
$<HTMLFormElement>('#form').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.target as HTMLFormElement);
  $('#form-output').textContent = `body = ${String(data.get('body'))}`;
});
