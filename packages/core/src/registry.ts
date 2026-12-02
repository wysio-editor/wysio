import type { WysioPlugin } from './plugin';

const factories = new Map<string, () => WysioPlugin>();

/**
 * Makes a plugin available by name, so it can be enabled from JSON configuration
 * (`data-wysio-options`, `<wysio-editor plugins="…">`) as `plugins: ['name']`.
 * `wysio/markdown` registers `markdown` when it is imported.
 */
export function registerPlugin(name: string, factory: () => WysioPlugin): void {
  factories.set(name, factory);
}

/** Turns plugin names into plugins; unknown names are skipped with a warning. */
export function resolvePluginNames(list: readonly (WysioPlugin | string)[]): WysioPlugin[] {
  return list.flatMap((entry) => {
    if (typeof entry !== 'string') return [entry];
    const factory = factories.get(entry);
    if (factory) return [factory()];
    console.warn(
      `[wysio] Unknown plugin "${entry}". Register it with registerPlugin() (wysio/markdown registers "markdown").`,
    );
    return [];
  });
}
