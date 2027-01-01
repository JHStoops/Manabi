import type { LanguagePlugin } from '@manabi/core';
import { russian as plugin } from './index';
import { russianSayings } from './sayings';
import { CURSIVE_STROKES } from './cursiveStrokes';
import { PRINT_STROKES } from './strokes';

/**
 * The plugin as the server registers it: with the practice modes whose lists are too long for the
 * browser's first load (NFR-04), and the letters' stroke paths (FR-273, print and cursive). Only the server starts
 * practice sessions and serves strokes, so the browser never needs them.
 */
export const russian: LanguagePlugin = {
  ...plugin,
  practiceModes: [...(plugin.practiceModes ?? []), russianSayings],
  strokes: { ...PRINT_STROKES, ...CURSIVE_STROKES },
};
