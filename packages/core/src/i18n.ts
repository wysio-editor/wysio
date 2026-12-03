import { fr } from './locales/fr';
import { nl } from './locales/nl';
import { defaultMessages, type Messages } from './messages';

const locales = new Map<string, Messages>([
  ['en', defaultMessages],
  ['nl', nl],
  ['fr', fr],
]);

/** Makes a locale available by code (e.g. `de`, or `pt-br` for a regional variant). */
export function registerLocale(code: string, messages: Messages): void {
  locales.set(code.toLowerCase(), messages);
}

/** Built-in and registered locale codes. */
export function availableLocales(): string[] {
  return [...locales.keys()];
}

/**
 * Finds messages for a code: the exact code first (`nl-be`), then its language
 * (`nl`). Returns the code that matched, or `null` when nothing did.
 */
export function findLocale(code: string): { code: string; messages: Messages } | null {
  const normalized = code.toLowerCase().replace('_', '-');
  for (const candidate of [normalized, normalized.split('-')[0]!]) {
    const messages = locales.get(candidate);
    if (messages) return { code: candidate, messages };
  }
  return null;
}

/** Replaces `{name}` placeholders with values; unknown placeholders are left as-is. */
export function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
