import {
  createEditor,
  defaultToolbar,
  image,
  defineWysioElement,
  version,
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

const editor = createEditor($('#editor'), {
  content: initial,
  placeholder: 'Start writing…',
  upload,
  // The source view is opt-in: add it after the default items.
  toolbar: [...defaultToolbar, '|', 'source'],
  // The demo has no server, so uploads come back as data URLs.
  plugins: [image({ allowDataUrls: true }), markdown()],
  onChange: render,
});

function render() {
  $('#html-output').textContent = editor.getHTML();
  $('#markdown-output').textContent = editor.getMarkdown();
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
