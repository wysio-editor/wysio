import { useRef, useState } from 'react';
import { WysioEditor, type WysioValue } from '@wysio/react';
import type { Editor } from 'wysio';
import 'wysio/markdown';

const SAMPLE = '<h2>Sample</h2><ul><li><p>Replaced from outside</p></li></ul>';
const NOTES_TOOLBAR = ['heading', '|', 'bold', 'italic', '|', 'bulletList', 'link'];

export function App() {
  const [body, setBody] = useState(
    '<h2>Hello from React</h2><p>This content is a <strong>controlled</strong> value.</p>',
  );
  const [notes, setNotes] = useState('# Notes\n\n- stored as *Markdown*');
  const [locale, setLocale] = useState<'en' | 'nl'>('en');
  const [editable, setEditable] = useState(true);
  const [words, setWords] = useState(0);
  const editor = useRef<Editor | null>(null);

  const countWords = (ed: Editor) => setWords(ed.getText().split(/\s+/).filter(Boolean).length);

  return (
    <>
      <header className="bar">
        <h1>
          Wysio Editor <small>React</small>
        </h1>
        <div className="controls">
          <label>
            Language{' '}
            <select value={locale} onChange={(e) => setLocale(e.target.value as 'en' | 'nl')}>
              <option value="en">English</option>
              <option value="nl">Nederlands</option>
            </select>
          </label>
          <label className="toggle">
            <input
              type="checkbox"
              checked={editable}
              onChange={(e) => setEditable(e.target.checked)}
            />{' '}
            Editable
          </label>
          <a href="./">Plain JS demo</a>
        </div>
      </header>
      <main>
        <section>
          <h2>&lt;WysioEditor value onChange /&gt;</h2>
          <WysioEditor
            ref={editor}
            value={body}
            onChange={(value: WysioValue, ed) => {
              setBody(value as string);
              countWords(ed);
            }}
            onReady={countWords}
            locale={locale}
            editable={editable}
            placeholder="Start writing…"
            options={{ sticky: true }}
          />
          <div className="form-actions">
            <button type="button" onClick={() => setBody(SAMPLE)}>
              Load sample
            </button>
            <span data-testid="word-count">{words} words</span>
          </div>
          <pre role="region" tabIndex={0} aria-label="Value" data-testid="react-value">
            {body}
          </pre>
        </section>
        <section>
          <h2>format="markdown"</h2>
          <label htmlFor="react-notes" className="field-label">
            Notes (Markdown)
          </label>
          <WysioEditor
            id="react-notes"
            value={notes}
            onChange={(value) => setNotes(value as string)}
            minHeight={120}
            format="markdown"
            plugins={['markdown']}
            toolbar={NOTES_TOOLBAR}
            locale={locale}
          />
          <pre role="region" tabIndex={0} aria-label="Markdown value" data-testid="react-markdown">
            {notes}
          </pre>
        </section>
      </main>
    </>
  );
}
