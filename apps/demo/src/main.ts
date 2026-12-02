import { version } from 'wysio';
import 'wysio/style.css';
import './demo.css';

const $ = <T extends Element>(selector: string): T => {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
};

$('#version').textContent = `v${version}`;
$('#editor').textContent = 'Editor coming soon.';
