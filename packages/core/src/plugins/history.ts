import { history as historyPlugin, redo, undo } from 'prosemirror-history';
import { icons } from '../icons';
import { definePlugin } from '../plugin';

const isMac = () =>
  typeof navigator !== 'undefined' && /Mac|iP(hone|[oa]d)/.test(navigator.platform);

export const history = definePlugin({
  name: 'history',
  prosemirrorPlugins: () => [historyPlugin()],
  keymap: () => ({
    'Mod-z': undo,
    'Mod-Shift-z': redo,
    ...(isMac() ? {} : { 'Mod-y': redo }),
  }),
  toolbarItems: ({ editor }) => ({
    undo: { label: editor.t('undo'), icon: icons.undo, shortcut: 'Mod-z', command: undo },
    redo: { label: editor.t('redo'), icon: icons.redo, shortcut: 'Mod-Shift-z', command: redo },
  }),
});
