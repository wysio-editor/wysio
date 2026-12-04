import {
  formatHTML,
  autoInit,
  createEditor,
  defaultToolbar,
  image,
  defineWysioElement,
  version,
  type Content,
  type Editor,
  type UploadHandler,
} from 'wysio';
import { markdown } from 'wysio/markdown';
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
<blockquote><p>Quotes, too.</p></blockquote>
<p>Images: paste, drop or use the toolbar button (uploads are simulated in this demo).</p>`;

/** Demo upload adapter: no server, so it returns a data URL after a fake delay. */
const upload: UploadHandler = (file, { onProgress, signal }) =>
  new Promise((resolve, reject) => {
    let step = 0;
    const timer = setInterval(() => {
      onProgress(++step / 5);
      if (step < 5) return;
      clearInterval(timer);
      const reader = new FileReader();
      reader.onload = () =>
        resolve({ url: String(reader.result), alt: file.name.replace(/\.\w+$/, '') });
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }, 150);
    signal.addEventListener('abort', () => clearInterval(timer));
  });

const placeholders: Record<string, string> = { en: 'Start writing…', nl: 'Begin met schrijven…' };

let editor: Editor;

/** The UI language is fixed per editor, so switching recreates it with the same content. */
function mountEditor(locale: string, content: Content) {
  editor?.destroy();
  editor = createEditor($('#editor'), {
    content,
    locale,
    placeholder: placeholders[locale],
    upload,
    // The source view is opt-in: add it after the default items.
    toolbar: [...defaultToolbar, '|', 'source'],
    sticky: true,
    // The demo has no server, so uploads come back as data URLs.
    plugins: [image({ allowDataUrls: true }), markdown()],
    onChange: render,
  });
  // Exposed for debugging and e2e tests.
  Object.assign(window, { editor, formatHTML });
  render();
}

const localeSelect = $<HTMLSelectElement>('#locale');
localeSelect.addEventListener('change', () => mountEditor(localeSelect.value, editor.getJSON()));
mountEditor(localeSelect.value, initial);

function render() {
  $('#html-output').textContent = editor.getHTML();
  // getHTML() is sanitised by the schema, so it is safe to display.
  $('#prose-output').innerHTML = editor.getHTML();
  $('#markdown-output').textContent = editor.getMarkdown();
  $('#json-output').textContent = JSON.stringify(editor.getJSON(), null, 2);
}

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

// Server-rendered pages: every [data-wysio] element becomes an editor.
autoInit();
$<HTMLFormElement>('#plain-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.target as HTMLFormElement);
  $('#plain-output').textContent = JSON.stringify(Object.fromEntries(data.entries()), null, 2);
});
