import type { LanguagePlugin } from '@manabi/core';
import { spanish as plugin } from './index';
import { spanishSayings } from './sayings';

/**
 * The plugin as the server registers it: with the practice modes whose lists are too long for the
 * browser's first load (NFR-04). Only the server starts practice sessions, so the browser never
 * needs them.
 */
export const spanish: LanguagePlugin = {
  ...plugin,
  practiceModes: [...(plugin.practiceModes ?? []), spanishSayings],
};
