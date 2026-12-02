import { Schema, type MarkSpec, type NodeSpec } from 'prosemirror-model';
import type { WysioPlugin } from './plugin';

/** Builds a schema from the nodes and marks of all plugins, in plugin order. */
export function buildSchema(plugins: readonly WysioPlugin[]): Schema {
  const nodes: Record<string, NodeSpec> = {};
  const marks: Record<string, MarkSpec> = {};
  for (const plugin of plugins) {
    for (const [name, spec] of Object.entries(plugin.schema?.nodes ?? {})) {
      if (name in nodes)
        throw new Error(`[wysio] Node "${name}" is defined twice (plugin "${plugin.name}").`);
      nodes[name] = spec;
    }
    for (const [name, spec] of Object.entries(plugin.schema?.marks ?? {})) {
      if (name in marks)
        throw new Error(`[wysio] Mark "${name}" is defined twice (plugin "${plugin.name}").`);
      marks[name] = spec;
    }
  }
  for (const plugin of plugins) {
    for (const [name, extend] of Object.entries(plugin.schema?.extendNodes ?? {})) {
      const spec = nodes[name];
      if (spec) nodes[name] = extend(spec);
    }
  }
  return new Schema({ nodes, marks });
}
